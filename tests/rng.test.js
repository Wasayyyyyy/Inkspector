import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/sim/rng.js';

test('same seed gives the same stream, different seeds differ', () => {
  const a = createRng(42);
  const b = createRng(42);
  const c = createRng(43);
  const sa = Array.from({ length: 20 }, () => a.random());
  const sb = Array.from({ length: 20 }, () => b.random());
  const sc = Array.from({ length: 20 }, () => c.random());
  assert.deepEqual(sa, sb);
  assert.notDeepEqual(sa, sc);
  for (const x of sa) assert.ok(x >= 0 && x < 1);
});

test('int is inclusive and in range; normal has ~N(0,1) moments', () => {
  const r = createRng(1);
  const seen = new Set();
  for (let i = 0; i < 2000; i++) {
    const v = r.int(3, 8);
    assert.ok(Number.isInteger(v) && v >= 3 && v <= 8);
    seen.add(v);
  }
  assert.equal(seen.size, 6);
  const xs = Array.from({ length: 20000 }, () => r.normal(5, 2));
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length);
  assert.ok(Math.abs(mean - 5) < 0.06, `mean ${mean}`);
  assert.ok(Math.abs(sd - 2) < 0.06, `sd ${sd}`);
});

test('fork is deterministic, label-dependent and does not consume the parent', () => {
  const r = createRng(7);
  const before = createRng(7).random();
  const f1 = r.fork('validation').random();
  const f2 = r.fork('validation').random();
  const f3 = r.fork('test').random();
  assert.equal(f1, f2);
  assert.notEqual(f1, f3);
  assert.equal(r.random(), before);
});

test('chance, pick, shuffle', () => {
  const r = createRng(3);
  assert.equal(r.chance(0), false);
  assert.equal(r.chance(1), true);
  const arr = [1, 2, 3, 4, 5];
  assert.ok(arr.includes(r.pick(arr)));
  const sh = r.shuffle([...arr]);
  assert.deepEqual([...sh].sort(), arr);
});
