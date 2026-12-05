import assert from 'node:assert/strict';
import test from 'node:test';
import { dive, checkPrediction, wrench } from './scene.mjs';

test('the return recording agrees with the dock diagram at the turn and finish', () => {
  assert.deepEqual([dive.turnTime, dive.endTime], [5, 10]);
  assert.deepEqual([dive.positionAt(5), dive.positionAt(10)], [5, -5]);
  assert.deepEqual([dive.velocityAt(5), dive.velocityAt(7.5), dive.velocityAt(10)], [0, -4, 0]);
  assert.ok(dive.positionAt(7) < 5 && dive.positionAt(7) > -5);
  assert.equal(dive.returnDistance, 10);
});

test('the first wrong prediction keeps the finish hidden and the next check resolves it', () => {
  assert.equal(checkPrediction('mark', 0), 'hint');
  assert.equal(checkPrediction('right', 1), 'reveal');
  assert.equal(checkPrediction('left', 0), 'correct');
});

test('force direction keeps the limb geometry and moment in agreement', () => {
  assert.equal(wrench(0).moment, 0);
  assert.equal(wrench(180).arm, 0);
  assert.equal(wrench(90).moment, -12);
  assert.equal(wrench(-90).moment, 12);
  const angled = wrench(30);
  assert.ok(Math.abs(angled.arm - 0.15) < 1e-10);
  assert.ok(Math.abs(angled.moment + 6) < 1e-10);
  assert.ok(Math.abs(angled.foot[0] * angled.vector[0] + angled.foot[1] * angled.vector[1]) < 1e-10);
});
