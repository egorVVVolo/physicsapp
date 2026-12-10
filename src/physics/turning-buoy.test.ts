import test from 'node:test';
import assert from 'node:assert/strict';
import { buoyTrial } from './turning-buoy.ts';

test('the trip log always stops after 14 m, not when the boat passes the recorded finish', () => {
  for (const [turn, east, west, finish, stage, match] of [
    [4, 4, 10, -6, 'returned', false],
    [6, 6, 8, -2, 'returned', false],
    [7, 7, 7, 0, 'returned', false],
    [8, 8, 6, 2, 'returned', false],
    [10, 10, 4, 6, 'returned', true],
    [12, 12, 2, 10, 'returned', false],
    [14, 14, 0, 14, 'at-buoy', false],
    [20, 14, 0, 14, 'outbound', false],
    [Number.MAX_VALUE, 14, 0, 14, 'outbound', false],
  ] as const) {
    const run = buoyTrial(turn);
    assert.deepEqual([run.out, run.back, run.end, run.stage, run.match], [east, west, finish, stage, match]);
    assert.equal(run.out + run.back, 14);
  }
});

test('the old 0.001 m answer tolerance is preserved without snapping the observed position', () => {
  assert.ok(buoyTrial(10.0009).match);
  assert.notEqual(buoyTrial(10.0009).end, 6);
  assert.ok(!buoyTrial(10.0011).match);
  for (const impossible of [-3, 0, NaN, Infinity]) assert.throws(() => buoyTrial(impossible), RangeError);
});
