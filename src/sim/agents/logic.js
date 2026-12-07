// Semantic logic agents (phase 3): one per rule, working only on what OCR read (ocrValue).
import { formatAmount, formatDate, isAmountKind, isValidDate } from '../document.js';

export const RULES = Object.freeze(['R1', 'R2', 'R3', 'R4', 'R5']);
export const RULE_TEXT = Object.freeze({
  R1: 'line items sum to subtotal',
  R2: 'subtotal + tax = total',
  R3: 'cash − total = change',
  R4: 'date is valid',
  R5: 'number formats consistent',
});

const kinds = (doc, kind) => doc.words.filter((w) => w.kind === kind);
const money = (c) => formatAmount(c);

/**
 * Evaluates one rule on OCR output.
 * @returns {{status:'pass'|'fail'|'skipped', involved: object[], reason: string}}
 */
export function evaluateRule(rule, doc) {
  let involved;
  if (rule === 'R5') {
    // Only words OCR actually read can show a format; involved = the odd-format words.
    involved = doc.words.filter((w) => isAmountKind(w.kind) && w.ocrValue !== null && w.format !== '0.00');
    if (involved.length === 0) return { status: 'pass', involved, reason: '' };
    return { status: 'fail', involved, reason: `R5 ${RULE_TEXT.R5}: amount printed as '${involved.map((w) => w.text).join("', '")}' instead of 0.00 format` };
  }
  if (rule === 'R1') involved = [...kinds(doc, 'item-price'), ...kinds(doc, 'subtotal')];
  else if (rule === 'R2') involved = [...kinds(doc, 'subtotal'), ...kinds(doc, 'tax'), ...kinds(doc, 'total')];
  else if (rule === 'R3') involved = [...kinds(doc, 'cash'), ...kinds(doc, 'total'), ...kinds(doc, 'change')];
  else involved = kinds(doc, 'date');

  if (involved.some((w) => w.ocrValue === null)) return { status: 'skipped', involved, reason: '' };
  const v = (kind) => involved.find((w) => w.kind === kind).ocrValue;
  let ok;
  let reason;
  if (rule === 'R1') {
    const sum = involved.filter((w) => w.kind === 'item-price').reduce((s, w) => s + w.ocrValue, 0);
    ok = sum === v('subtotal');
    reason = `items sum to ${money(sum)} but subtotal reads ${money(v('subtotal'))}`;
  } else if (rule === 'R2') {
    const expected = v('subtotal') + v('tax');
    ok = expected === v('total');
    reason = `subtotal + tax = ${money(expected)} but total reads ${money(v('total'))}`;
  } else if (rule === 'R3') {
    const expected = v('cash') - v('total');
    ok = expected === v('change');
    reason = `cash − total = ${money(expected)} but change reads ${money(v('change'))}`;
  } else {
    ok = isValidDate(v('date'));
    reason = `date ${formatDate(v('date'))} does not exist`;
  }
  return { status: ok ? 'pass' : 'fail', involved, reason: ok ? '' : `${rule} ${RULE_TEXT[rule]} failed: ${reason}` };
}

/** Raw (un-guarded) score of a failed rule: R5 is a weaker cue than broken arithmetic. */
export function ruleScore(rule) {
  return rule === 'R5' ? 0.6 : 0.8;
}

export class LogicAgent {
  constructor({ id, rule, slot = 0 }) {
    this.id = id;
    this.rule = rule;
    this.failed = false;
    this.x = 4 + slot * 7;
    this.y = 1;
    this.done = false;
    this.result = null;
  }

  reset() {
    this.done = false;
    this.result = null;
  }

  /** Checks its rule once; on failure links evidence to every involved word. */
  step(ctx) {
    if (this.done) return true;
    this.done = true;
    if (this.failed) return true;
    const { doc, params, evidence } = ctx;
    const res = evaluateRule(this.rule, doc);
    this.result = res.status;
    if (res.status !== 'fail') return true;
    // Misread guard: a rule failure that rests on a low-confidence read is probably OCR's fault.
    const misread = res.involved.some((w) => w.ocrConf < params.ocrConfMin);
    const base = ruleScore(this.rule);
    const score = misread ? base * params.misreadWeight : base;
    const reason = misread ? `${res.reason} (likely OCR misread)` : res.reason;
    for (const w of res.involved) {
      evidence.add({ source: `semantic-${this.rule}`, modality: 'semantic', wordId: w.id, score, reason, likelyMisread: misread });
    }
    return true;
  }
}

