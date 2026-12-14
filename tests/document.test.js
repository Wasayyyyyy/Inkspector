import '../scripts/load-receipts.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/sim/rng.js';
import { DEFAULT_PARAMS } from '../src/sim/params.js';
import {
  WORLD, generateDocument, injectForgery, generateSignals, formatAmount, isValidDate, valueText,
} from '../src/sim/document.js';

const P = { ...DEFAULT_PARAMS };
const val = (doc, kind) => doc.words.find((w) => w.kind === kind).shownValue;

function checkInvariants(doc) {
  const items = doc.words.filter((w) => w.kind === 'item-price');
  // Real templates (data/receipts.json) hold 1–10 items; tax is the receipt's own (6 % GST or 0).
  assert.ok(items.length >= 1 && items.length <= 10);
  assert.equal(items.reduce((s, w) => s + w.shownValue, 0), val(doc, 'subtotal'));
  assert.equal(val(doc, 'tax'), Math.round(val(doc, 'subtotal') * doc.taxRate));
  assert.equal(val(doc, 'subtotal') + val(doc, 'tax'), val(doc, 'total'));
  assert.equal(val(doc, 'cash') - val(doc, 'total'), val(doc, 'change'));
  assert.ok(val(doc, 'change') >= 0);
  assert.ok(isValidDate(val(doc, 'date')));
}

test('receipt invariants hold for 500 generated clean documents (both template pools)', () => {
  const rng = createRng(123);
  for (let i = 0; i < 500; i++) {
    const doc = generateDocument(rng, P, i, i % 2 ? 'test' : 'calibration');
    checkInvariants(doc);
    assert.equal(doc.forged, false);
    const ids = new Set();
    for (const w of doc.words) {
      assert.ok(Number.isInteger(w.shownValue) || typeof w.shownValue !== 'number', 'amounts are integer cents');
      assert.equal(w.tampered, false);
      assert.equal(w.text, valueText(w.kind, w.shownValue, w.format));
      assert.ok(w.x >= 0 && w.x + w.w <= WORLD.width, `word fits: ${w.text}`);
      assert.ok(w.y >= 0 && w.y < WORLD.height);
      ids.add(w.id);
    }
    assert.equal(ids.size, doc.words.length);
    // line 0 (vendor) is at the top, i.e. the highest row
    assert.equal(doc.words[0].kind, 'vendor');
    assert.ok(doc.words[0].y > doc.words.at(-1).y);
  }
});

test('formatAmount', () => {
  assert.equal(formatAmount(1234), '12.34');
  assert.equal(formatAmount(1230, '0.0'), '12.3');
  assert.equal(formatAmount(1200, '0'), '12');
  assert.equal(formatAmount(5), '0.05');
});

test('forgery marks tampered words and changes shown values', () => {
  const rng = createRng(9);
  const seenTypes = new Set();
  for (let i = 0; i < 300; i++) {
    const doc = generateDocument(rng, P, i);
    injectForgery(rng, { ...P, nEdits: 2 }, doc);
    assert.ok(doc.forged);
    assert.ok(doc.forgeryTypes.length >= 1);
    doc.forgeryTypes.forEach((t) => seenTypes.add(t));
    const tampered = doc.words.filter((w) => w.tampered);
    assert.ok(tampered.length >= 1);
    for (const w of tampered) {
      assert.notEqual(w.forgeryType, 'none');
      assert.equal(w.text, valueText(w.kind, w.shownValue, w.format));
    }
    for (const w of doc.words.filter((x) => !x.tampered)) assert.deepEqual(w.shownValue, w.trueValue);
  }
  assert.deepEqual([...seenTypes].sort(), ['amount-edit', 'consistent-edit', 'date-edit', 'vendor-edit']);
});

test('consistent edits keep the arithmetic valid', () => {
  const rng = createRng(5);
  for (let i = 0; i < 200; i++) {
    const doc = generateDocument(rng, P, i);
    injectForgery(rng, { ...P, consistentEditRate: 1, nEdits: 1 }, doc);
    if (!doc.forgeryTypes.includes('consistent-edit')) continue;
    const items = doc.words.filter((w) => w.kind === 'item-price');
    assert.equal(items.reduce((s, w) => s + w.shownValue, 0), val(doc, 'subtotal'));
    assert.equal(val(doc, 'subtotal') + val(doc, 'tax'), val(doc, 'total'));
    assert.equal(val(doc, 'cash') - val(doc, 'total'), val(doc, 'change'));
    assert.ok(val(doc, 'change') >= 0);
  }
});

test('signals: patches filled, pixelTraceStrength 0 leaves no copy-move/whiteout', () => {
  const rng = createRng(11);
  const doc = generateDocument(rng, P, 0);
  injectForgery(rng, P, doc);
  generateSignals(rng, { ...P, pixelTraceStrength: 0 }, doc);
  const n = WORLD.width * WORLD.height;
  assert.equal(doc.patches.ela.length, n);
  assert.equal(doc.patches.whiteout.length, n);
  for (const w of doc.words) {
    assert.equal(w.pix.copymove, false);
    assert.equal(w.pix.whiteout, false);
    assert.ok(Number.isFinite(w.typo.charHeight));
  }
});

test('calibration and test receipts come from disjoint real templates (train+val vs test split)', () => {
  const rng = createRng(77);
  const ids = { calibration: new Set(), test: new Set() };
  for (let i = 0; i < 400; i++) {
    for (const pool of ['calibration', 'test']) ids[pool].add(generateDocument(rng, P, i, pool).templateId);
  }
  assert.ok(ids.calibration.size > 50 && ids.test.size > 30);
  for (const id of ids.test) assert.ok(!ids.calibration.has(id), `template ${id} in both pools`);
});
