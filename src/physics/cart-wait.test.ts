import assert from 'node:assert/strict';
import test from 'node:test';
import { equalTimeRun, pacePosition } from './average-speed.ts';
import { cartWait, cartWaitCue, sampleCartWait } from './cart-wait.ts';

test('the waiting experiment is the authored Cart A trip with one extra stopped phase', () => {
  assert.equal(cartWait.original, equalTimeRun);
  assert.deepEqual([cartWait.original.slow, cartWait.original.fast, cartWait.original.change, cartWait.original.length], [3, 6, 12, 36]);
  assert.deepEqual([cartWait.original.first, cartWait.wait, cartWait.gateOpens, cartWait.original.total, cartWait.finish], [4, 4, 8, 8, 12]);
  assert.deepEqual([cartWait.original.mean, cartWait.mean], [4.5, 3]);
});

test('one clock advances through a real stop while the original keeps going', () => {
  for (let time = 0; time <= 14; time += 0.125) {
    const { t, original, delayed, atGate } = sampleCartWait(time);
    assert.equal(t, Math.min(time, cartWait.finish));
    assert.equal(original, pacePosition(equalTimeRun, time));
    if (time >= 4 && time <= 8) assert.equal(delayed, 12);
    if (time >= 8) assert.equal(original, 36);
    assert.equal(atGate, time >= 4 && time < 8);
  }
  assert.deepEqual([0, 2, 4, 6, 8, 10, 12].map(t => {
    const s = sampleCartWait(t);
    return [s.original, s.delayed];
  }), [[0, 0], [6, 6], [12, 12], [24, 12], [36, 12], [36, 24], [36, 36]]);
});

test('position is continuous at both gate edges and finishes, even on replay or stale clocks', () => {
  const edge = 1e-6;
  for (const t of [4, 8, 12]) {
    const { original, delayed } = sampleCartWait(t);
    for (const neighbour of [t - edge, t + edge]) {
      const n = sampleCartWait(neighbour);
      assert.ok(Math.abs(n.original - original) <= 7 * edge);
      assert.ok(Math.abs(n.delayed - delayed) <= 7 * edge);
    }
  }
  assert.deepEqual(sampleCartWait(-20), sampleCartWait(0));
  assert.deepEqual(sampleCartWait(50), sampleCartWait(12));
  assert.deepEqual(sampleCartWait(NaN), sampleCartWait(0));
});

test('the gate cues follow observed positions, including a rewind and exact reduced-motion snapshots', () => {
  for (const [t, cue] of [[0, /Watch/], [3.999, /Watch/], [4, /stops at 12/], [7.999, /stops at 12/],
    [8, /moving again/], [11.999, /moving again/], [12, /Both carts/], [4, /stops at 12/], [0, /Watch/]] as const) {
    assert.match(cartWaitCue(t), cue);
    assert.doesNotMatch(cartWaitCue(t), /average|m\/s|lower speed/);
  }
});
