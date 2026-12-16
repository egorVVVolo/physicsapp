import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cartDistance, sampleRace, sampleRaceAnswer } from './tour-race.ts';

test('both carts roll at 4 m/s, but Cart B waits halfway and reaches the finish two seconds later', () => {
  const { drive, wait, pauseAt, metres } = sampleRace;
  for (const at of [0, 0.5, 1, 2, pauseAt]) assert.equal(cartDistance(at, 'a'), cartDistance(at, 'b'));
  for (const at of [pauseAt, pauseAt + 0.25, pauseAt + 1, pauseAt + wait]) assert.equal(cartDistance(at, 'b'), metres / 2);
  assert.equal(cartDistance(drive, 'a'), metres);
  assert.equal(cartDistance(drive, 'b'), 16);
  assert.equal(cartDistance(drive + wait - .25, 'b'), 23);
  assert.equal(cartDistance(drive + wait, 'b'), metres);
  for (const cart of ['a','b'] as const) {
    assert.equal(cartDistance(-100, cart), 0);
    assert.equal(cartDistance(100, cart), metres);
  }
  assert.equal(sampleRaceAnswer('a'), true);
  assert.equal(sampleRaceAnswer('b'), false);
  assert.equal(sampleRaceAnswer('equal'), false);
});
