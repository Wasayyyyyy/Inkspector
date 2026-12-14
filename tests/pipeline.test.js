// Verification checks from ARCHITECTURE §13 plus agent-level behaviour.
import '../scripts/load-receipts.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/sim/rng.js';
import { DEFAULT_PARAMS } from '../src/sim/params.js';
import { generateDocument, generateSignals, injectForgery, formatAmount } from '../src/sim/document.js';
import { createModel, runPipeline } from '../src/sim/model.js';
import { EvidenceStore } from '../src/sim/agents/orchestrator.js';
import { fuseWord, adjudicate } from '../src/sim/agents/adjudicator.js';
import { SYSTEMS } from '../src/sim/baselines.js';

const CLEAN = { ...DEFAULT_PARAMS, forgeryRate: 0, artifactRate: 0, ocrErrorRate: 0 };

/** A clean document with signals, ready for the pipeline. */
function cleanDoc(seed, params = CLEAN) {
  const rng = createRng(seed);
  const doc = generateDocument(rng.fork('content'), params, 0);
  generateSignals(rng.fork('signals'), params, doc);
  return doc;
}

function setAmount(doc, word, cents) {
  word.shownValue = cents;
  word.text = formatAmount(cents);
}

const sources = (run) => new Set(run.ctx.evidence.all().map((e) => e.source));

test('clean documents adjudicate to Clear with no semantic evidence', () => {
  // ARCHITECTURE §13 single-document check: the first clean document of the default seed.
  const model = createModel({ ...CLEAN, seed: 42 });
  model.runDocument();
  assert.equal(model.adjudication.tier, 'Clear');
  assert.equal(model.evidence.byModality('semantic').length, 0);
  // Over many clean documents no rule may ever fail. Pixel and typography noise can still
  // coincide on one word (a corroborated false alarm), so only the large majority is Clear at
  // the uncalibrated tReview = 0.5 (measured ≈ 90 %), and none reaches High risk.
  let clear = 0;
  for (let i = 0; i < 200; i++) {
    model.runDocument();
    assert.equal(model.doc.forged, false);
    assert.equal(model.evidence.byModality('semantic').length, 0, 'no rule may fail on a clean doc');
    assert.notEqual(model.adjudication.tier, 'High risk');
    if (model.adjudication.tier === 'Clear') clear++;
  }
  assert.ok(clear / 200 >= 0.85, `Clear rate ${clear / 200}`);
});

test('a planted item-price error triggers R1 on exactly that rule', () => {
  const doc = cleanDoc(1);
  const item = doc.words.find((w) => w.kind === 'item-price');
  setAmount(doc, item, item.shownValue + 137);
  const run = runPipeline(doc, CLEAN);
  const sem = run.ctx.evidence.byModality('semantic');
  assert.ok(sem.length > 0);
  assert.deepEqual(new Set(sem.map((e) => e.source)), new Set(['semantic-R1']));
  const onItem = run.ctx.evidence.forWord(item.id).filter((e) => e.modality === 'semantic');
  assert.equal(onItem.length, 1);
  assert.equal(onItem[0].score, 0.8);
  assert.equal(onItem[0].likelyMisread, false);
  assert.match(onItem[0].reason, /subtotal/);
});

test('a planted total error triggers R2 and R3', () => {
  const doc = cleanDoc(2);
  const total = doc.words.find((w) => w.kind === 'total');
  setAmount(doc, total, total.shownValue - 250);
  const run = runPipeline(doc, CLEAN);
  const s = sources(run);
  assert.ok(s.has('semantic-R2'));
  assert.ok(s.has('semantic-R3'));
  assert.ok(!s.has('semantic-R1'));
  const onTotal = run.ctx.evidence.forWord(total.id).map((e) => e.source);
  assert.ok(onTotal.includes('semantic-R2') && onTotal.includes('semantic-R3'));
});

test('an invalid date triggers R4 and an odd format triggers R5', () => {
  const doc = cleanDoc(3);
  const date = doc.words.find((w) => w.kind === 'date');
  date.shownValue = { d: 31, m: 2, y: 2024 };
  const tax = doc.words.find((w) => w.kind === 'tax');
  tax.format = '0';
  const run = runPipeline(doc, CLEAN);
  const s = sources(run);
  assert.ok(s.has('semantic-R4'));
  assert.ok(s.has('semantic-R5'));
  const r5 = run.ctx.evidence.all().filter((e) => e.source === 'semantic-R5');
  assert.deepEqual(r5.map((e) => e.wordId), [tax.id]);
  assert.equal(r5[0].score, 0.6);
});

test('pixelTraceStrength 0 with artifactRate 0: no vision evidence beyond clean noise on tampered words', () => {
  const params = { ...DEFAULT_PARAMS, forgeryRate: 1, pixelTraceStrength: 0, artifactRate: 0, seed: 7 };
  const model = createModel(params);
  let tamperedWords = 0;
  let tamperedHits = 0;
  let cleanWords = 0;
  let cleanHits = 0;
  // 1000 documents: real receipts are short (mean 2.2 items), so 300 forged documents hold only
  // ≈ 470 tampered words, too few to pin a 5 % rate below 6 %.
  for (let i = 0; i < 1000; i++) {
    model.runDocument();
    const vision = model.evidence.byModality('vision');
    assert.ok(vision.every((e) => e.source !== 'vision-copy-move' && e.source !== 'vision-whiteout'));
    const hit = new Set(vision.map((e) => e.wordId));
    for (const w of model.doc.words) {
      if (w.tampered) { tamperedWords++; if (hit.has(w.id)) tamperedHits++; }
      else { cleanWords++; if (hit.has(w.id)) cleanHits++; }
    }
  }
  const tRate = tamperedHits / tamperedWords;
  const cRate = cleanHits / cleanWords;
  // Without a trace a tampered word is pixel-wise just another clean word.
  assert.ok(tRate < 0.06,`tampered vision rate ${tRate}`);
  assert.ok(Math.abs(tRate - cRate) < 0.03, `tampered ${tRate} vs clean ${cRate}`);

  // And with a strong trace, the vision agents do see tampered words.
  const strong = createModel({ ...params, pixelTraceStrength: 1 });
  let hits = 0;
  let total = 0;
  for (let i = 0; i < 100; i++) {
    strong.runDocument();
    const hit = new Set(strong.evidence.byModality('vision').map((e) => e.wordId));
    for (const w of strong.doc.words) if (w.tampered) { total++; if (hit.has(w.id)) hits++; }
  }
  assert.ok(hits / total > 0.8, `strong-trace vision rate ${hits / total}`);
});

test('misread guard: OCR misreads are labelled and down-weighted; rules-only ignores the guard', () => {
  const params = { ...CLEAN, ocrErrorRate: 1 };
  const run = runPipeline(cleanDoc(4), params, createRng(4));
  const sem = run.ctx.evidence.byModality('semantic');
  assert.ok(sem.length > 0, 'every amount misread → arithmetic rules fail');
  for (const e of sem) {
    assert.equal(e.likelyMisread, true);
    assert.match(e.reason, /likely OCR misread/);
    assert.ok(Math.abs(e.score - (e.source === 'semantic-R5' ? 0.6 : 0.8) * params.misreadWeight) < 1e-12);
  }
  assert.ok(run.systemScores['rules-only'].docScore >= 0.6);
});

test('agent failures degrade gracefully', () => {
  const run = runPipeline(cleanDoc(5), { ...CLEAN, agentFailureRate: 1 }, createRng(5));
  assert.equal(run.ctx.evidence.all().length, 0);
  assert.ok(run.doc.words.every((w) => w.ocrValue === null));
  assert.equal(run.adjudication.docScore, 0);
  assert.equal(run.adjudication.tier, 'Clear');
  // the classic ELA tool is independent of the agents
  assert.ok(run.systemScores['classic-ela'].docScore > 0);
});

test('fuseWord: no evidence → p = 0; corroboration beats isolation', () => {
  const P = DEFAULT_PARAMS;
  assert.equal(fuseWord([], P).p, 0);
  const iso = fuseWord([{ modality: 'vision', score: 0.9 }], P);
  const cor = fuseWord([{ modality: 'vision', score: 0.9 }, { modality: 'typography', score: 0.7 }, { modality: 'semantic', score: 0.8 }], P);
  assert.equal(iso.nSig, 1);
  assert.ok(Math.abs(iso.raw - 0.4) < 1e-12);
  assert.equal(cor.nSig, 3);
  assert.ok(Math.abs(cor.raw - (0.9 + 0.7 + 0.8 + 2)) < 1e-12);
  assert.ok(cor.p > 0.8 && iso.p < 0.15);
});

test('audit report cites evidence ids for every flagged word', () => {
  const doc = cleanDoc(6);
  const ev = new EvidenceStore();
  const target = doc.words.find((w) => w.kind === 'total');
  ev.add({ source: 'vision-ela', modality: 'vision', wordId: target.id, score: 0.9, reason: 'ela' });
  ev.add({ source: 'typography', modality: 'typography', wordId: target.id, score: 0.7, reason: 'font' });
  ev.add({ source: 'semantic-R2', modality: 'semantic', wordId: target.id, score: 0.8, reason: 'R2' });
  const adj = adjudicate(doc, ev, DEFAULT_PARAMS);
  assert.equal(adj.report.length, 1);
  assert.match(adj.report[0], new RegExp(`^#${target.id} '${target.text}' p=0\\.\\d\\d — \\[ev 1, 2, 3\\]`));
  assert.equal(adj.tier, 'High risk');
});

test('model steps through phases 1 → 2… → 3 → 4 → 5 and records the document', () => {
  const model = createModel({ seed: 3 });
  assert.equal(model.phase, 0);
  const phases = [];
  do phases.push(model.step()); while (model.phase !== 5);
  assert.equal(phases[0], 1);
  const n2 = phases.filter((p) => p === 2).length;
  assert.equal(n2, model.doc.lines, 'one vision tick per receipt line');
  assert.deepEqual(phases.slice(-3), [3, 4, 5]);
  assert.equal(model.tick, phases.length);
  assert.equal(model.history.length, 1);
  const rec = model.history[0];
  assert.equal(rec.ticks, phases.length);
  for (const s of SYSTEMS) {
    assert.equal(typeof rec.scores[s], 'number');
    assert.equal(typeof rec.flagged[s], 'boolean');
    assert.ok(Array.isArray(rec.wordFlags[s]));
  }
  model.step();
  assert.equal(model.phase, 1);
  assert.equal(model.adjudication, null);
});

test('fuseWord: no modality above signalThreshold (nSig = 0) → p = 0 (stage-3 ruling)', () => {
  const P = DEFAULT_PARAMS;
  // A misread-guarded rule failure: 0.8 × misreadWeight 0.3 = 0.24 < signalThreshold 0.5.
  const guarded = fuseWord([{ modality: 'semantic', score: 0.8 * P.misreadWeight }], P);
  assert.equal(guarded.nSig, 0);
  assert.equal(guarded.p, 0);
  // Several sub-threshold modalities together still do not count.
  const weak = fuseWord([{ modality: 'vision', score: 0.45 }, { modality: 'typography', score: 0.5 }], P);
  assert.equal(weak.nSig, 0);
  assert.equal(weak.p, 0);
  // One counted signal still gives p > 0.
  assert.ok(fuseWord([{ modality: 'semantic', score: 0.8 }], P).p > 0);
  // A zero-weight (ablated) modality earns no corroboration.
  const ev = [{ modality: 'vision', score: 0.9 }, { modality: 'semantic', score: 0.8 }];
  assert.equal(fuseWord(ev, { ...P, wSem: 0 }).nSig, 1);
});

test('misread-guarded failures on an otherwise clean document leave the inkspection score at 0', () => {
  const params = { ...CLEAN, ocrErrorRate: 1, visionZThreshold: 99, typoZThreshold: 99 };
  const run = runPipeline(cleanDoc(4), params, createRng(4));
  assert.ok(run.ctx.evidence.byModality('semantic').every((e) => e.likelyMisread));
  assert.equal(run.adjudication.docScore, 0);
});

test('typography false-positive rate on clean value words matches the nominal max-of-4 rate', () => {
  // Nominal: 1 − (1 − P(|Z| > 2.5))^4 ≈ 4.9 %. The old per-class MAD reference gave ≈ 18 %.
  const params = { ...CLEAN, forgeryRate: 0 };
  const model = createModel({ ...params, seed: 11 });
  let words = 0;
  let hits = 0;
  for (let i = 0; i < 400; i++) {
    model.runDocument();
    const hit = new Set(model.evidence.byModality('typography').map((e) => e.wordId));
    for (const w of model.doc.words) {
      if (['item-label', 'label'].includes(w.kind)) continue;
      words++;
      if (hit.has(w.id)) hits++;
    }
  }
  const rate = hits / words;
  assert.ok(rate > 0.02 && rate < 0.08, `clean typography rate ${rate}`);
});
