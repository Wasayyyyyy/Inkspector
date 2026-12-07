// Experiments E1–E6 (ARCHITECTURE §10, SPEC §10): parameter sweeps with repetitions.
// Replaces NetLogo BehaviorSpace; runs unchanged in the browser and in Node.
import { DEFAULT_PARAMS } from './params.js';
import { createModel } from './model.js';
import { SYSTEMS } from './baselines.js';
import { meanCI } from './metrics.js';

/** 0, step, 2·step, … max with float noise removed. */
function range(max, step) {
  const n = Math.round(max / step);
  return Array.from({ length: n + 1 }, (_, i) => +(i * step).toFixed(10));
}

export const METRICS = Object.freeze(['f1', 'prAuc', 'workload', 'recall', 'precision']);

export const EXPERIMENTS = Object.freeze({
  E1: { name: 'Weak pixel traces', param: 'pixelTraceStrength', values: range(1, 0.1) },
  E2: { name: 'Consistent forger', param: 'consistentEditRate', values: range(1, 0.1) },
  E3: { name: 'OCR noise', param: 'ocrErrorRate', values: range(0.2, 0.02) },
  E4: { name: 'Harmless artifacts', param: 'artifactRate', values: range(0.3, 0.03) },
  E5: {
    name: 'Ablation',
    param: 'ablation',
    values: ['full', 'no-pix', 'no-typo', 'no-sem', 'no-corroboration'],
    // As SPEC §10: each variant zeroes one weight / the bonus (the isolation penalty stays).
    overrides: {
      full: {},
      'no-pix': { wPix: 0 },
      'no-typo': { wTypo: 0 },
      'no-sem': { wSem: 0 },
      'no-corroboration': { corroborationBonus: 0 },
    },
  },
  E6: { name: 'Agent failure', param: 'agentFailureRate', values: range(0.3, 0.03) },
});

/** Parameters for one sweep point (before the per-rep seed is applied). */
export function paramsFor(key, value, baseParams = DEFAULT_PARAMS) {
  const exp = EXPERIMENTS[key];
  if (!exp) throw new Error(`Unknown experiment ${key}`);
  const p = { ...DEFAULT_PARAMS, ...baseParams };
  if (exp.overrides) return { ...p, ...exp.overrides[value] };
  return { ...p, [exp.param]: value };
}

/**
 * Runs one experiment: for every swept value, `reps` independent benchmark runs (rep r uses
 * seed = baseParams.seed + r; each run calibrates on its own validation batch).
 * onProgress({ done, total, value, rep }) is awaited if it returns a promise, so a browser UI
 * can yield to rendering there (the core itself uses no timers).
 * @returns {Promise<Array<{experiment, param, value, system, metric, mean, lo, hi}>>}
 */
export async function runExperiment(key, { reps = 10, baseParams = DEFAULT_PARAMS, nDocuments = 200, onProgress } = {}) {
  const exp = EXPERIMENTS[key];
  if (!exp) throw new Error(`Unknown experiment ${key}`);
  const base = { ...DEFAULT_PARAMS, ...baseParams };
  const rows = [];
  const total = exp.values.length * reps;
  let done = 0;
  for (const value of exp.values) {
    const samples = Object.fromEntries(SYSTEMS.map((s) => [s, Object.fromEntries(METRICS.map((m) => [m, []]))]));
    for (let r = 0; r < reps; r++) {
      const params = { ...paramsFor(key, value, base), seed: base.seed + r, nDocuments };
      const summary = createModel(params).runBenchmark(nDocuments);
      for (const s of SYSTEMS) for (const m of METRICS) samples[s][m].push(summary[s][m]);
      done++;
      await onProgress?.({ done, total, value, rep: r });
      await Promise.resolve(); // yield between reps
    }
    for (const s of SYSTEMS) {
      for (const m of METRICS) {
        const { mean, lo, hi } = meanCI(samples[s][m]);
        rows.push({ experiment: key, param: exp.param, value, system: s, metric: m, mean, lo, hi });
      }
    }
  }
  return rows;
}

/** Rows → CSV text (header experiment,param,value,system,metric,mean,lo,hi). */
export function rowsToCsv(rows) {
  const head = 'experiment,param,value,system,metric,mean,lo,hi';
  const lines = rows.map((r) => [r.experiment, r.param, r.value, r.system, r.metric, r.mean.toFixed(6), r.lo.toFixed(6), r.hi.toFixed(6)].join(','));
  return [head, ...lines].join('\n') + '\n';
}
