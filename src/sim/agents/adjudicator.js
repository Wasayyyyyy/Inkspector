// Adjudicator agent (phase 4): word-level cross-modal fusion, document score, tier, audit report
// (ARCHITECTURE §5.7 with the SPEC §6 fix: a word with no modality above signalThreshold,
// nSig = 0, gets p = 0; this includes words with no evidence at all).
import { WORLD } from '../document.js';
import { sigmoid } from '../stats.js';

function maxScore(evList, modality) {
  let m = 0;
  for (const e of evList) if (e.modality === modality && e.score > m) m = e.score;
  return m;
}

/**
 * Fuses the evidence on one word.
 * @param {object[]} evList evidence items for the word
 * @returns {{sPix:number, sTypo:number, sSem:number, nSig:number, raw:number, p:number}}
 */
export function fuseWord(evList, params) {
  const sPix = maxScore(evList, 'vision');
  const sTypo = maxScore(evList, 'typography');
  const sSem = maxScore(evList, 'semantic'); // already down-weighted when likely misread
  // A modality with weight 0 is switched off (E5 ablation): it must not earn corroboration.
  const nSig = [[sPix, params.wPix], [sTypo, params.wTypo], [sSem, params.wSem]]
    .filter(([s, w]) => w > 0 && s > params.signalThreshold).length;
  let raw = params.wPix * sPix + params.wTypo * sTypo + params.wSem * sSem;
  if (nSig >= 2) raw += params.corroborationBonus * (nSig - 1);
  else if (nSig === 1) raw -= params.isolationPenalty;
  // Orchestrator ruling (stage 3): evidence below signalThreshold does not count, so a word
  // with no counted signal gets p = 0 (otherwise the logistic floor σ(−bias) ≈ 0.08 per word
  // accumulates in the noisy-OR, and misread-guarded rule failures still raise the doc score).
  const p = nSig === 0 ? 0 : sigmoid(raw - params.bias);
  return { sPix, sTypo, sSem, nSig, raw, p };
}

/** Maps a document score to a tier using tHigh and the calibrated tReview. */
export function tierFor(docScore, params) {
  if (docScore >= params.tHigh) return 'High risk';
  if (docScore >= (params.tReview ?? 0.5)) return 'Review';
  return 'Clear';
}

/**
 * Adjudicates a document.
 * @returns {{wordScores: Map<number, object>, docScore: number, tier: string, report: string[]}}
 */
export function adjudicate(doc, evidence, params) {
  const byWord = new Map();
  for (const e of evidence.all()) {
    if (!byWord.has(e.wordId)) byWord.set(e.wordId, []);
    byWord.get(e.wordId).push(e);
  }
  const wordScores = new Map();
  let clean = 1;
  for (const w of doc.words) {
    const r = fuseWord(byWord.get(w.id) ?? [], params);
    wordScores.set(w.id, r);
    clean *= 1 - r.p;
  }
  const docScore = 1 - clean; // noisy-OR over words
  const report = [];
  for (const w of doc.words) {
    const r = wordScores.get(w.id);
    const evs = byWord.get(w.id);
    // Every claim must cite evidence ids; words without counted evidence have p = 0 anyway.
    if (r.p < 0.5 || !evs) continue;
    const ids = evs.map((e) => e.id).join(', ');
    const reasons = [...new Set(evs.map((e) => e.reason))].join('; ');
    report.push(`#${w.id} '${w.text}' p=${r.p.toFixed(2)} — [ev ${ids}] ${reasons}`);
  }
  return { wordScores, docScore, tier: tierFor(docScore, params), report };
}

export class AdjudicatorAgent {
  constructor({ id = 'adjudicator' } = {}) {
    this.id = id;
    this.failed = false;
    this.x = Math.floor(WORLD.width / 2);
    this.y = 3;
    this.result = null;
  }

  reset() {
    this.result = null;
  }

  /** Fuses all evidence for the document; sets ctx.adjudication. One tick. */
  step(ctx) {
    this.result = adjudicate(ctx.doc, ctx.evidence, ctx.params);
    ctx.adjudication = this.result;
    return true;
  }
}
