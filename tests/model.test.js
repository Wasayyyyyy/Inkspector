import '../scripts/load-receipts.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createModel } from '../src/sim/model.js';
import { SYSTEMS } from '../src/sim/baselines.js';
import { EXPERIMENTS, runExperiment, paramsFor, rowsToCsv } from '../src/sim/experiments.js';

const SMALL = { nDocuments: 60, validationDocs: 60 };

test('same seed ⇒ identical summary(); different seed ⇒ different', () => {
  const a = createModel({ ...SMALL, seed: 42 }).runBenchmark();
  const b = createModel({ ...SMALL, seed: 42 }).runBenchmark();
  const c = createModel({ ...SMALL, seed: 43 }).runBenchmark();
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('summary has the SPEC shape and sane values', () => {
  const model = createModel({ ...SMALL, seed: 5 });
  let calls = 0;
  const s = model.runBenchmark(undefined, () => calls++);
  assert.equal(calls, SMALL.nDocuments);
  assert.equal(model.history.length, SMALL.nDocuments);
  for (const sys of SYSTEMS) {
    for (const k of ['accuracy', 'precision', 'recall', 'f1', 'prAuc', 'rocAuc', 'ece', 'workload', 'wordPrecision', 'wordRecall', 'wordF1']) {
      assert.ok(Number.isFinite(s[sys][k]) && s[sys][k] >= 0 && s[sys][k] <= 1, `${sys}.${k}=${s[sys][k]}`);
    }
  }
  assert.ok(s.evidencePerDoc > 0);
  assert.ok(s.ticksPerDoc > 5);
  for (const row of Object.values(s.catchMatrix)) for (const sys of SYSTEMS) assert.ok(row[sys] >= 0 && row[sys] <= 1);
  assert.equal(model.params.tReview, model.thresholds.inkspection);
});

test('calibration does not touch history and uses a separate validation stream', () => {
  const m1 = createModel({ ...SMALL, seed: 9 });
  const m2 = createModel({ ...SMALL, seed: 9 });
  m1.calibrate();
  assert.equal(m1.history.length, 0);
  // Test documents are identical whether or not calibration ran first.
  const r1 = m1.runDocument();
  const r2 = m2.runDocument();
  assert.deepEqual(r1.scores, r2.scores);
  assert.deepEqual(r1.wordTruth, r2.wordTruth);
});

test('exportCsv has a header and one row per document', () => {
  const m = createModel({ ...SMALL, seed: 1 });
  m.runBenchmark(10);
  const lines = m.exportCsv().trim().split('\n');
  assert.equal(lines.length, 11);
  assert.ok(lines[0].startsWith('docId,forged,forgeryTypes'));
  assert.equal(lines[1].split(',').length, lines[0].split(',').length);
});

test('default benchmark of 200 docs runs well under 2 s', () => {
  const t0 = performance.now();
  createModel({}).runBenchmark(200);
  const ms = performance.now() - t0;
  assert.ok(ms < 2000, `${ms.toFixed(0)} ms`);
});

test('experiments: definitions, ablation overrides and runExperiment rows', async () => {
  assert.deepEqual(Object.keys(EXPERIMENTS), ['E1', 'E2', 'E3', 'E4', 'E5', 'E6']);
  assert.equal(EXPERIMENTS.E1.values.length, 11);
  assert.equal(EXPERIMENTS.E3.values.at(-1), 0.2);
  assert.equal(EXPERIMENTS.E6.values[1], 0.03);
  assert.equal(paramsFor('E5', 'no-sem').wSem, 0);
  assert.equal(paramsFor('E5', 'no-corroboration').corroborationBonus, 0);
  assert.equal(paramsFor('E1', 0.3).pixelTraceStrength, 0.3);

  let progress = 0;
  const rows = await runExperiment('E5', { reps: 2, nDocuments: 50, baseParams: { validationDocs: 50 }, onProgress: () => progress++ });
  assert.equal(progress, 10);
  assert.equal(rows.length, 5 * SYSTEMS.length * 5);
  for (const r of rows) {
    assert.ok(r.lo <= r.mean + 1e-12 && r.mean <= r.hi + 1e-12);
    assert.equal(r.experiment, 'E5');
  }
  // Ablation variants only change the inkspection system
  const f1 = (v, s) => rows.find((r) => r.value === v && r.system === s && r.metric === 'f1').mean;
  assert.equal(f1('full', 'rules-only'), f1('no-sem', 'rules-only'));
  assert.ok(rowsToCsv(rows).startsWith('experiment,param,value,system,metric,mean,lo,hi\n'));
});
