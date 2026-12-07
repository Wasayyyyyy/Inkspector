// Baseline detectors computed on the same document, OCR noise and evidence (SPEC §7).
import { robustStats, sigmoid } from './stats.js';
import { ruleScore } from './agents/logic.js';

export const SYSTEMS = Object.freeze(['classic-ela', 'vision-only', 'rules-only', 'naive-fusion', 'inkspection']);

const noisyOr = (scores) => 1 - scores.reduce((prod, s) => prod * (1 - s), 1);
const maxOf = (scores) => scores.reduce((m, s) => (s > m ? s : m), 0);

/** Classic ELA threshold tool: raw ela signal, independent of the agents (ignores failures). */
function classicEla(doc, params) {
  const ref = robustStats(doc.words.map((w) => w.pix.ela), 0.5);
  const wordScores = new Map();
  for (const w of doc.words) {
    wordScores.set(w.id, sigmoid((w.pix.ela - ref.median) / ref.sd - params.visionZThreshold));
  }
  return { docScore: maxOf([...wordScores.values()]), wordScores };
}

/** Per-word max over the evidence of one modality, with an optional score transform. */
function perWordMax(doc, evidence, modality, scoreOf = (e) => e.score) {
  const wordScores = new Map(doc.words.map((w) => [w.id, 0]));
  for (const e of evidence.byModality(modality)) {
    const s = scoreOf(e);
    if (s > wordScores.get(e.wordId)) wordScores.set(e.wordId, s);
  }
  return wordScores;
}

/**
 * Scores the document with every system.
 * @returns {Object<string, {docScore:number, wordScores: Map<number, number>}>}
 */
export function scoreAllSystems(doc, evidence, adjudication, params) {
  const vWords = perWordMax(doc, evidence, 'vision');
  const vision = { docScore: noisyOr([...vWords.values()]), wordScores: vWords };

  // Rules-only has no misread guard: it uses the raw rule score (0.8 / 0.6).
  const rWords = perWordMax(doc, evidence, 'semantic', (e) => ruleScore(e.source.slice('semantic-'.length)));
  const rules = { docScore: maxOf([...rWords.values()]), wordScores: rWords };

  // Naive fusion: no word alignment and no corroboration, just the average of the two systems.
  const nWords = new Map(doc.words.map((w) => [w.id, (vWords.get(w.id) + rWords.get(w.id)) / 2]));
  const naive = { docScore: (vision.docScore + rules.docScore) / 2, wordScores: nWords };

  const iWords = new Map([...adjudication.wordScores].map(([id, r]) => [id, r.p]));
  return {
    'classic-ela': classicEla(doc, params),
    'vision-only': vision,
    'rules-only': rules,
    'naive-fusion': naive,
    inkspection: { docScore: adjudication.docScore, wordScores: iWords },
  };
}
