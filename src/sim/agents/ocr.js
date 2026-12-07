// OCR & layout agents (phase 2b): one per receipt line. Reads the words (with misreads) and
// compares the typography of value words against the rest of the document.
import { isAmountKind, isValueKind, TYPO_FEATURES } from '../document.js';
import { studentTwoSidedP, normalTwoSidedZ } from '../stats.js';

const TYPO_SD_FLOOR = 1e-9;

/**
 * Typography check of one value word against the rest of the document.
 *
 * Reference = every *other* word on the receipt (leave-one-out; all words share the receipt
 * font). Deviation from ARCHITECTURE §5.4 (per-line comparison, degenerate with 1–2 words per
 * line) and, since the stage-3 review, from the earlier per-class median/MAD reference: with
 * only 8–13 words per class the MAD scale estimate has a CV of ≈ 37 % and is biased low, so
 * |z| > 2.5 fired on ≈ 5 % of clean features (nominal 1.2 %) and on ≈ 18 % of clean words
 * (max over 4 features; nominal 4.9 %).
 *
 * Under clean noise the leave-one-out statistic t = (x − mean) / (sd·√(1 + 1/n)) follows
 * Student's t with n − 1 df exactly; it is reported as the normal-equivalent |z| with the same
 * two-sided tail probability, so typoZThreshold keeps its meaning as a normal z regardless of
 * how many words the receipt has.
 */
export function typographyZ(doc, word) {
  const others = doc.words.filter((w) => w !== word);
  const n = others.length;
  let best = { z: 0, feature: null };
  if (n < 3) return best;
  for (const f of TYPO_FEATURES) {
    let sum = 0;
    for (const w of others) sum += w.typo[f];
    const mean = sum / n;
    let ss = 0;
    for (const w of others) ss += (w.typo[f] - mean) ** 2;
    const sd = Math.max(Math.sqrt(ss / (n - 1)), TYPO_SD_FLOOR);
    const t = (word.typo[f] - mean) / (sd * Math.sqrt(1 + 1 / n));
    const z = normalTwoSidedZ(studentTwoSidedP(t, n - 1));
    if (z > best.z) best = { z, feature: f };
  }
  return best;
}

/** Replaces one digit of a non-negative integer by a different digit. */
function misreadDigit(rng, cents) {
  const digits = String(cents).split('');
  const i = rng.int(0, digits.length - 1);
  let d;
  do d = String(rng.int(0, 9)); while (d === digits[i]);
  digits[i] = d;
  return parseInt(digits.join(''), 10);
}

/**
 * OCR read of one word. Only amounts are treated as numeric (date and vendor are read
 * correctly), so misreads affect the arithmetic rules R1–R3.
 */
function read(rng, params, word) {
  if (isAmountKind(word.kind) && rng.chance(params.ocrErrorRate)) {
    word.ocrValue = misreadDigit(rng, word.shownValue);
    word.ocrConf = 0.3 + rng.random() * 0.3;
  } else {
    word.ocrValue = word.shownValue;
    word.ocrConf = 0.8 + rng.random() * 0.2;
  }
}

export class OcrAgent {
  constructor({ id, lineId, x = 0, y = 0 }) {
    this.id = id;
    this.lineId = lineId;
    this.failed = false;
    this.x = x;
    this.y = y;
    this.done = false;
  }

  reset() {
    this.done = false;
  }

  /** Reads its line and emits typography evidence. Finishes in one tick. */
  step(ctx) {
    if (this.done) return true;
    this.done = true;
    if (this.failed) return true; // words keep ocrValue = null
    const { doc, params, rng, evidence } = ctx;
    const words = doc.words.filter((w) => w.lineId === this.lineId);
    for (const w of words) read(rng, params, w);
    for (const w of words) {
      if (!isValueKind(w.kind)) continue;
      const { z, feature } = typographyZ(doc, w);
      const t = params.typoZThreshold;
      if (z > t) {
        evidence.add({
          source: 'typography', modality: 'typography', wordId: w.id,
          score: Math.min(1, 0.5 + (z - t) / 4),
          reason: `font mismatch: ${feature} |z|=${z.toFixed(1)} vs. the rest of the receipt`,
        });
      }
    }
    return true;
  }
}
