import test from 'node:test';
import assert from 'node:assert/strict';
import { courierFilm, observerTransfer } from './relative-motion.ts';
import { courierPrediction } from '../session/courier-prediction.ts';

test('the same two exposures keep east positive and preserve separations when the camera moves', () => {
  const shore = courierFilm('platform');
  const cart = courierFilm('cart');
  assert.equal(shore.elapsed, 2);
  assert.equal(cart.elapsed, shore.elapsed);
  assert.deepEqual(shore.end, { lamp:0, cart:-10, courier:-6 });
  assert.deepEqual(cart.end, { lamp:10, cart:0, courier:4 });
  for (const id of ['lamp','cart','courier'] as const) {
    assert.equal(shore.start[id], 0);
    assert.equal(cart.start[id], 0);
    assert.equal(cart.end[id] - shore.end[id], 10);
  }
  assert.equal(shore.end.courier / shore.elapsed, observerTransfer.bodyPlatformVelocity);
});

test('wrong signed predictions distinguish a camera reading, mixed directions, and a sign error', () => {
  for (const [entry, expected] of [['−3', 'correct'], ['-3 m s⁻¹', 'correct'], ['-3,0','correct'],
    ['+2 m/s','cart-reading'], ['+3','sign'], ['+7','sum-speeds'], ['-7','sum-speeds'],
    ['0','other'], ['-3 s','unit'], ['west','format'], ['', 'format']]) {
    assert.equal(courierPrediction(entry), expected, entry);
  }
});
