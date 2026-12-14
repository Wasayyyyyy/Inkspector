import '../scripts/load-receipts.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { confusion, prf, prAuc, rocAuc, ece, thresholdForRecall, meanCI } from '../src/sim/metrics.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} ≉ ${b}`);

test('confusion and prf on a toy example', () => {
  const c = confusion([0.9, 0.8, 0.3, 0.1], [1, 0, 1, 0], 0.5);
  assert.deepEqual(c, { tp: 1, fp: 1, tn: 1, fn: 1 });
  assert.deepEqual(prf(c), { accuracy: 0.5, precision: 0.5, recall: 0.5, f1: 0.5 });
  // threshold is inclusive (score ≥ t is flagged)
  assert.deepEqual(confusion([0.5], [true], 0.5), { tp: 1, fp: 0, tn: 0, fn: 0 });
  // undefined ratios are 0
  assert.deepEqual(prf({ tp: 0, fp: 0, tn: 3, fn: 0 }), { accuracy: 1, precision: 0, recall: 0, f1: 0 });
});

test('prAuc (average precision)', () => {
  // ranks: + - + -  → AP = 0.5·1 + 0.5·(2/3)
  close(prAuc([0.9, 0.8, 0.7, 0.6], [1, 0, 1, 0]), 0.5 + 1 / 3);
  close(prAuc([0.9, 0.8, 0.1], [1, 1, 0]), 1);
  // all tied: one threshold, precision = base rate
  close(prAuc([0.5, 0.5, 0.5, 0.5], [1, 0, 0, 0]), 0.25);
  assert.equal(prAuc([0.3, 0.2], [0, 0]), 0);
});

test('rocAuc with and without ties', () => {
  close(rocAuc([0.9, 0.8, 0.7, 0.6], [1, 0, 1, 0]), 0.75);
  close(rocAuc([0.9, 0.1], [1, 0]), 1);
  close(rocAuc([0.1, 0.9], [1, 0]), 0);
  close(rocAuc([0.5, 0.5], [1, 0]), 0.5);
  close(rocAuc([0.8, 0.5, 0.5, 0.2], [1, 1, 0, 0]), (1 + 1 + 1 + 0.5) / 4);
  assert.equal(rocAuc([0.4], [1]), 0.5);
});

test('ece', () => {
  close(ece([0.1, 0.9], [0, 1]), 0.1);
  close(ece([0.8, 0.8, 0.8, 0.8, 0.8], [1, 1, 1, 1, 1]), 0.2);
  close(ece([1, 0], [1, 0]), 0); // p = 1 falls in the last bin
  assert.equal(ece([], []), 0);
});

test('thresholdForRecall returns the highest threshold meeting the target', () => {
  const scores = [0.9, 0.8, 0.7, 0.6, 0.2];
  const labels = [1, 1, 0, 1, 1];
  assert.equal(thresholdForRecall(scores, labels, 0.75), 0.6);
  assert.equal(thresholdForRecall(scores, labels, 0.5), 0.8);
  assert.equal(thresholdForRecall(scores, labels, 1), 0.2);
  assert.equal(thresholdForRecall([0.3], [0], 0.9), 0.5); // no positives → default
  const t = thresholdForRecall(scores, labels, 0.75);
  assert.ok(prf(confusion(scores, labels, t)).recall >= 0.75);
});

test('meanCI', () => {
  const r = meanCI([1, 2, 3]);
  close(r.mean, 2);
  close(r.hi - r.mean, 1.96 / Math.sqrt(3));
  close(r.mean - r.lo, 1.96 / Math.sqrt(3));
  assert.deepEqual(meanCI([4]), { mean: 4, lo: 4, hi: 4 });
});

test('studentTwoSidedP and normalTwoSidedZ', async () => {
  const { studentTwoSidedP, normalTwoSidedZ } = await import('../src/sim/stats.js');
  assert.ok(Math.abs(studentTwoSidedP(2.306, 8) - 0.05) < 1e-3); // t_{0.975, 8} = 2.306
  assert.ok(Math.abs(studentTwoSidedP(1.96, 1e6) - 0.05) < 1e-3);
  assert.ok(Math.abs(normalTwoSidedZ(0.05) - 1.95996) < 1e-4);
  assert.ok(Math.abs(normalTwoSidedZ(0.0124193) - 2.5) < 1e-3);
  assert.equal(normalTwoSidedZ(0), 40);
});
