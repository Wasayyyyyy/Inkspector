// Supplementary diagnostics for docs/RESULTS.md (Tester stage). Does not change any model
// parameter used by E1–E6; it only re-runs sweeps/benchmarks with one switch changed to
// explain a mechanism.  node scripts/run-diagnostics.mjs  → results/diagnostics.json,
// results/E3-noguard.csv
import './load-receipts.mjs'; // receipt templates for the simulation core
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { runExperiment, rowsToCsv } from '../src/sim/experiments.js';
import { createModel } from '../src/sim/model.js';
import { DEFAULT_PARAMS } from '../src/sim/params.js';
import { SYSTEMS } from '../src/sim/baselines.js';
import { meanCI } from '../src/sim/metrics.js';

const out = fileURLToPath(new URL('../results/', import.meta.url));
const REPS = 10, DOCS = 200;
const diag = {};

// 1. E3 with the misread guard switched off (misreadWeight = 1): how much of Inkspection's
//    robustness to OCR noise is the guard, and how much is corroboration/isolation?
const noGuard = await runExperiment('E3', { reps: REPS, nDocuments: DOCS, baseParams: { ...DEFAULT_PARAMS, misreadWeight: 1 } });
await writeFile(join(out, 'E3-noguard.csv'), rowsToCsv(noGuard));
diag.e3NoGuard = noGuard.filter((r) => r.system === 'inkspection' && ['f1', 'prAuc', 'workload'].includes(r.metric) && [0, 0.1, 0.2].includes(r.value));

// 2. Workload and F1 at several recall targets (default params), all systems.
diag.recallTargets = {};
for (const tr of [0.8, 0.9, 0.95]) {
  const acc = Object.fromEntries(SYSTEMS.map((s) => [s, { f1: [], workload: [], recall: [] }]));
  for (let r = 0; r < REPS; r++) {
    const s = createModel({ ...DEFAULT_PARAMS, targetRecall: tr, seed: DEFAULT_PARAMS.seed + r }).runBenchmark(DOCS);
    for (const sys of SYSTEMS) for (const k of ['f1', 'workload', 'recall']) acc[sys][k].push(s[sys][k]);
  }
  diag.recallTargets[tr] = Object.fromEntries(SYSTEMS.map((sys) => [sys, Object.fromEntries(['f1', 'workload', 'recall'].map((k) => [k, meanCI(acc[sys][k])]))]));
}

// 3. Score distributions at defaults: clean vs forged median score per system, share of clean
//    docs with a harmless artifact, share of forged docs with no corroborated word.
{
  const clean = Object.fromEntries(SYSTEMS.map((s) => [s, []]));
  const forged = Object.fromEntries(SYSTEMS.map((s) => [s, []]));
  let cleanDocs = 0, cleanWithArtifact = 0, forgedDocs = 0, forgedNoCorr = 0;
  const byType = {};
  for (let r = 0; r < REPS; r++) {
    const m = createModel({ ...DEFAULT_PARAMS, seed: DEFAULT_PARAMS.seed + r });
    for (let i = 0; i < DOCS; i++) {
      const rec = m.runDocument();
      const doc = m.doc;
      const tgt = doc.forged ? forged : clean;
      for (const s of SYSTEMS) tgt[s].push(rec.scores[s]);
      if (!doc.forged) { cleanDocs++; if (doc.words.some((w) => w.artifact)) cleanWithArtifact++; }
      else {
        forgedDocs++;
        const maxN = Math.max(0, ...[...m.adjudication.wordScores.values()].map((w) => w.nSig));
        if (maxN < 2) forgedNoCorr++;
        for (const t of new Set(doc.forgeryTypes)) { byType[t] ??= { n: 0, noCorr: 0 }; byType[t].n++; if (maxN < 2) byType[t].noCorr++; }
      }
    }
  }
  const q = (v, p) => { const a = [...v].sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))]; };
  diag.scoreDistributions = Object.fromEntries(SYSTEMS.map((s) => [s, { cleanMedian: q(clean[s], 0.5), forgedMedian: q(forged[s], 0.5), forgedP05: q(forged[s], 0.05) }]));
  diag.cleanDocsWithArtifact = cleanWithArtifact / cleanDocs;
  diag.forgedWithoutCorroboratedWord = forgedNoCorr / forgedDocs;
  diag.noCorroborationByType = Object.fromEntries(Object.entries(byType).map(([t, v]) => [t, v.noCorr / v.n]));
}

// 4. E4 with the corroboration logic switched off (bonus 0, and bonus 0 + isolation penalty 0):
//    how much of the robustness to artifacts comes from corroboration?
diag.e4Corroboration = {};
for (const [label, extra] of [['full', {}], ['noBonus', { corroborationBonus: 0 }], ['noBonusNoPenalty', { corroborationBonus: 0, isolationPenalty: 0 }]]) {
  const rows = await runExperiment('E4', { reps: REPS, nDocuments: DOCS, baseParams: { ...DEFAULT_PARAMS, ...extra } });
  diag.e4Corroboration[label] = rows
    .filter((r) => r.system === 'inkspection' && ['f1', 'prAuc', 'workload'].includes(r.metric) && [0, 0.15, 0.3].includes(r.value))
    .map(({ value, metric, mean, lo, hi }) => ({ value, metric, mean, lo, hi }));
}

await writeFile(join(out, 'diagnostics.json'), JSON.stringify(diag, null, 2));
console.log(JSON.stringify(diag, (k, v) => (typeof v === 'number' ? +v.toFixed(3) : v), 1));
