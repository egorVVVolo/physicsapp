import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trialComparison } from './compare-trials.ts';

test('a stationary four-second wait changes the clock, not the 36 m course', () => {
  const race = trialComparison('speed');
  assert.deepEqual(race.base.values, [36, 8, 4.5]);
  assert.deepEqual(race.changed.values, [36, 12, 3]);
  assert.equal(race.answer, 'lower');
});

test('the shortcut changes distance but not the endpoints or signed displacement', () => {
  const route = trialComparison('route');
  assert.deepEqual(route.base.values, [20, 12]);
  assert.deepEqual(route.changed.values, [16, 12]);
  assert.equal(route.answer, 'distance');
});

test('stretching time flattens the position gradient without moving either endpoint', () => {
  const slope = trialComparison('slope');
  assert.deepEqual(slope.base.values, [8, 4, 2]);
  assert.deepEqual(slope.changed.values, [8, 8, 1]);
  assert.equal(slope.answer, 'half');
});

test('matching positive and negative areas returns to the start, not to zero distance', () => {
  const areas = trialComparison('areas');
  assert.deepEqual(areas.base.values, [8, -4, 4, 12]);
  assert.deepEqual(areas.changed.values, [8, -8, 0, 16]);
  assert.equal(areas.answer, 'start');
});
