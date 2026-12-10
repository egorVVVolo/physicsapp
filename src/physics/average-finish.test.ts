import test from 'node:test';
import assert from 'node:assert/strict';
import { averageSpeedChallenge as spec, finishClock } from './average-speed.ts';

test('a direct mean of two speeds misses the clock for equal-distance legs', () => {
  const shot = finishClock(4);
  assert.equal(shot.firstTime, 9); assert.equal(shot.targetTime, 12);
  assert.equal(shot.atDeadline, 30); assert.equal(shot.secondTime, 4.5); assert.equal(shot.finishTime, 13.5);
  assert.equal(finishClock(spec.requiredSpeed).atDeadline, 36);
  assert.equal(finishClock(spec.requiredSpeed).finishTime, 12);
});

test('early arrivals stop at the finish; a stationary cart stays at halfway', () => {
  assert.equal(finishClock(9).atDeadline, 36); assert.equal(finishClock(9).finishTime, 11);
  assert.equal(finishClock(0).atDeadline, 18); assert.equal(finishClock(0).finishTime, null);
  assert.equal(finishClock(3).finishTime, 15);
  for (const bad of [-1, NaN, Infinity]) assert.throws(() => finishClock(bad));
});
