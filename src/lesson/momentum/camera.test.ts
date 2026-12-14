import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filmFrame } from './observations.ts';
import { closeTrolley, REVERSAL_CAMERA, movementCue } from './camera.ts';

test('close-up shows more of the trolley than track without moving the fixed wall', () => {
  const c = REVERSAL_CAMERA;
  assert.ok(c.scale * 90 / 340 >= .43);
  const approach = closeTrolley(filmFrame(0), c);
  const freeze = closeTrolley(filmFrame(1), c);
  const retreat = closeTrolley(filmFrame(2), c);
  assert.ok(approach.rear >= 12);
  assert.ok(freeze.rear > approach.rear && freeze.rear > retreat.rear);
  assert.ok(freeze.squeezed > 0);
  assert.ok(Math.abs(freeze.rear + c.scale * (105 - freeze.squeezed) - c.wall) < 1e-8);
  assert.equal(retreat.squeezed, 0);
});

test('direction marks do not look like a moving arrow when the display has reached zero', () => {
  assert.deepEqual([.2, -.2, 0, -.01].map(movementCue), ['right', 'left', 'still', 'still']);
});
