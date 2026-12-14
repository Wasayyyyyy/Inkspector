// Stage-4 (Tester) verification checks: gaps left by the earlier test files
// (ARCHITECTURE §13 and SPEC: reproducibility of whole experiments, partial agent failure,
// document-level effect of the misread guard).
import '../scripts/load-receipts.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/sim/rng.js';
import { DEFAULT_PARAMS } from '../src/sim/params.js';
import { generateDocument, generateSignals, formatAmount } from '../src/sim/document.js';
import { createModel, DocRun } from '../src/sim/model.js';
import { createAgents } from '../src/sim/agents/orchestrator.js';
import { runExperiment } from '../src/sim/experiments.js';
import { SYSTEMS } from '../src/sim/baselines.js';

const CLEAN = { ...DEFAULT_PARAMS, forgeryRate: 0, artifactRate: 0, ocrErrorRate: 0 };

function cleanDoc(seed, params = CLEAN) {
  const rng = createRng(seed);
  const doc = generateDocument(rng.fork('content'), params, 0);
  generateSignals(rng.fork('signals'), params, doc);
  return doc;
}

test('reproducibility: the same experiment run twice gives identical rows', async () => {
  const a = await runExperiment('E1', { reps: 2, nDocuments: 40, baseParams: { ...DEFAULT_PARAMS, validationDocs: 50 } });
  const b = await runExperiment('E1', { reps: 2, nDocuments: 40, baseParams: { ...DEFAULT_PARAMS, validationDocs: 50 } });
  assert.deepEqual(a, b);
  const c = await runExperiment('E1', { reps: 2, nDocuments: 40, baseParams: { ...DEFAULT_PARAMS, validationDocs: 50, seed: 1000 } });
  assert.notDeepEqual(a, c);
});

test('reproducibility: per-document CSV export is byte-identical for the same seed', () => {
  const run = () => createModel({ seed: 99, nDocuments: 60, validationDocs: 50 });
  const m1 = run(); m1.runBenchmark(60);
  const m2 = run(); m2.runBenchmark(60);
  assert.equal(m1.exportCsv(), m2.exportCsv());
});

test('a single clean document (n-documents = 1, default noise) is Clear', () => {
  const m = createModel({ ...CLEAN, seed: 42, nDocuments: 1 });
  m.runDocument();
  assert.equal(m.adjudication.tier, 'Clear');
});

test('one failed OCR agent: rules touching its line are skipped, the pipeline still finishes', () => {
  const doc = cleanDoc(21);
  const total = doc.words.find((w) => w.kind === 'total');
  total.shownValue -= 250;
  total.text = formatAmount(total.shownValue);
  const agents = createAgents(CLEAN);
  const run = new DocRun(CLEAN, createRng(21), 0, agents, doc);
  run.step(); // phase 1 (prepareDoc creates OCR agents, none failed at rate 0)
  agents.ocr.find((a) => a.lineId === total.lineId).failed = true;
  run.runToEnd();
  assert.equal(run.phase, 5);
  assert.equal(total.ocrValue, null);
  const sources = new Set(run.ctx.evidence.byModality('semantic').map((e) => e.source));
  assert.ok(!sources.has('semantic-R2') && !sources.has('semantic-R3'), 'R2/R3 need the unread total');
  assert.equal(agents.logic.find((a) => a.rule === 'R2').result, 'skipped');
  assert.equal(agents.logic.find((a) => a.rule === 'R3').result, 'skipped');
  assert.ok(Number.isFinite(run.adjudication.docScore));
  assert.ok(['Clear', 'Review', 'High risk'].includes(run.adjudication.tier));
});

test('one failed vision agent: its check produces no evidence, the others still run', () => {
  const params = { ...DEFAULT_PARAMS, forgeryRate: 1, pixelTraceStrength: 1 };
  const m = createModel({ ...params, seed: 5 });
  // On each of 20 documents: run phase 1, disable the ELA agent, finish the document. A single
  // document can miss by chance (a trace drawn just under the z threshold), so count documents.
  let seen = 0;
  for (let i = 0; i < 20; i++) {
    m.step();
    m.agents.vision.find((a) => a.check === 'ela').failed = true;
    do m.step(); while (m.phase !== 5);
    const vis = m.evidence.byModality('vision');
    assert.ok(vis.every((e) => e.source !== 'vision-ela'));
    if (vis.length > 0) seen++;
  }
  assert.ok(seen >= 18, `the other four checks still see the strong trace (${seen}/20 documents)`);
});

test('random agent failures (rate 0.3) never crash and keep all scores finite in [0, 1]', () => {
  const m = createModel({ ...DEFAULT_PARAMS, agentFailureRate: 0.3, seed: 8, validationDocs: 60 });
  const s = m.runBenchmark(150);
  for (const rec of m.history) {
    for (const sys of SYSTEMS) {
      const v = rec.scores[sys];
      assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, `${sys} score ${v}`);
    }
  }
  for (const sys of SYSTEMS) for (const k of ['f1', 'prAuc', 'workload']) assert.ok(Number.isFinite(s[sys][k]));
});

test('misread guard lowers the semantic contribution at document level', () => {
  // Clean receipts with heavy OCR noise: every rule failure is a false alarm caused by a misread.
  // With the guard (misreadWeight 0.3) the inkspection score must be lower than without it (1.0).
  const base = { ...CLEAN, ocrErrorRate: 0.2, seed: 17 };
  const meanScore = (p) => {
    const m = createModel(p);
    let s = 0;
    for (let i = 0; i < 200; i++) s += m.runDocument().scores.inkspection;
    return s / 200;
  };
  const guarded = meanScore({ ...base, misreadWeight: 0.3 });
  const unguarded = meanScore({ ...base, misreadWeight: 1 });
  assert.ok(guarded < unguarded, `guarded ${guarded} vs unguarded ${unguarded}`);
  // Rules-only ignores the guard by design, so it is identical in both runs.
  const rules = (p) => { const m = createModel(p); let s = 0; for (let i = 0; i < 50; i++) s += m.runDocument().scores['rules-only']; return s; };
  assert.equal(rules({ ...base, misreadWeight: 0.3 }), rules({ ...base, misreadWeight: 1 }));
});
