import test from 'node:test';
import assert from 'node:assert/strict';
import { loads, pairs, solveLoad, solvePair } from './energy-ledger.ts';

test('only the cargo counts, even when the carrier stores energy too', () => {
  assert.deepEqual(loads.lift, { inputJ: 2400, supportJ: 360, dissipatedJ: 240 });
  assert.deepEqual(loads.carrier, { inputJ: 1500, supportJ: 270, dissipatedJ: 180 });
  for (const [run, useful, percent, both] of [
    [loads.lift, 1800, 75, 90], [loads.carrier, 1050, 70, 88],
  ] as const) {
    const result = solveLoad(run);
    assert.equal(result.usefulJ, useful);
    assert.equal(result.percent, percent);
    assert.equal(result.includingSupport, both);
    assert.equal(run.inputJ - run.dissipatedJ, result.usefulJ + run.supportJ);
  }
});

test('match whole intervals: in each case the faster output is the less efficient one', () => {
  for (const [run, faster, better, aj, bj, aPercent, bPercent] of [
    [pairs.drives, 'A', 'B', 2400, 3200, 60, 80],
    [pairs.pumps, 'B', 'A', 3600, 3200, 72, 64],
  ] as const) {
    const result = solvePair(run);
    assert.equal(result.faster, faster);
    assert.equal(result.moreEfficient, better);
    assert.deepEqual([result.a.usefulJ, result.b.usefulJ], [aj, bj]);
    assert.deepEqual([result.a.percent, result.b.percent], [aPercent, bPercent]);
    for (const key of ['a','b'] as const) {
      assert.equal(result[key].inputW, run.inputJ / run[key].seconds);
      assert.ok(Math.abs(100 * run[key].usefulW / result[key].inputW - result[key].percent) < 1e-10);
    }
  }
});

test('a longer run may tie or lose; compare energy, not run duration or the letter', () => {
  const { drives } = pairs;
  const shorter = (seconds: number) => solvePair({ ...drives, b: { ...drives.b, seconds } });
  assert.equal(shorter(7.5).moreEfficient, 'tie');
  assert.equal(shorter(7).moreEfficient, 'A');
  assert.equal(shorter(7).b.percent, 56);
  assert.equal(shorter(12.5).b.percent, 100);
  assert.equal(solvePair({ ...drives, b: { ...drives.a } }).faster, 'tie');
});

test('a passive complete run must be finite and cannot invent energy', () => {
  for (const value of [0, -1, Infinity, NaN]) {
    assert.throws(() => solveLoad({ ...loads.lift, inputJ: value }), RangeError);
    assert.throws(() => solvePair({ ...pairs.drives, a: { usefulW: 200, seconds: value } }), RangeError);
  }
  assert.throws(() => solveLoad({ ...loads.lift, supportJ: 2200 }), RangeError);
  assert.throws(() => solvePair({ ...pairs.drives, a: { usefulW: 900, seconds: 5 } }), RangeError);
  assert.throws(() => solvePair({ ...pairs.drives, a: { usefulW: 1, seconds: Number.MIN_VALUE } }), RangeError);
  const huge = solveLoad({ inputJ: 1e307, supportJ: 5e306, dissipatedJ: 0 });
  assert.equal(huge.percent, 50);
  assert.equal(huge.includingSupport, 100);
});
