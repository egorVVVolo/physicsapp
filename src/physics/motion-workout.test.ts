import test from 'node:test';
import assert from 'node:assert/strict';
import { recordedCartFrame, workoutCarts, workoutCartSample, workoutCartSamples, workoutDrop } from './motion-workout.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);

test('same-start carts match speed before they meet again', () => {
  assert.equal(workoutCartSample(0).a.position, workoutCartSample(0).b.position);
  assert.equal(workoutCarts.equalSpeedTime, 3);
  assert.equal(workoutCarts.catchTime, 6);
  assert.equal(workoutCarts.catchPosition, 24);
  const equalSpeed = workoutCartSample(workoutCarts.equalSpeedTime);
  assert.equal(equalSpeed.a.velocity, equalSpeed.b.velocity);
  assert.notEqual(equalSpeed.a.position, equalSpeed.b.position);
  const catchUp = workoutCartSample(workoutCarts.catchTime);
  assert.equal(catchUp.a.position, catchUp.b.position);
  assert.notEqual(catchUp.a.velocity, catchUp.b.velocity);
});

test('the 0–7 s figure samples share one bounded clock', () => {
  assert.deepEqual(workoutCartSamples.map(sample => sample.time), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual(workoutCartSample(-5), workoutCartSamples[0]);
  assert.deepEqual(workoutCartSample(100), workoutCartSamples.at(-1));
  assert.deepEqual(workoutCartSample(7), { time: 7, a: { position: 28, velocity: 4 }, b: { position: 31.5, velocity: 8 } });
});

test('fresh drop data derives t² and yields a valid gradient by either stated method', () => {
  assert.deepEqual(workoutDrop.readings, [
    { time: 0.25, timeSquared: 0.0625, height: 0.31 },
    { time: 0.35, timeSquared: 0.1225, height: 0.60 },
    { time: 0.45, timeSquared: 0.2025, height: 0.99 },
    { time: 0.55, timeSquared: 0.3025, height: 1.48 },
  ]);
  near(workoutDrop.endpointGradient, (1.48 - 0.31) / (0.3025 - 0.0625));
  near(workoutDrop.endpointG, 9.75);
  near(workoutDrop.originG, 9.78768367178471);
  near(workoutDrop.originG, 2 * workoutDrop.originGradient);
});

test('learner-selected cart frames use the submitted clock, not the closest event or film boundary', () => {
  assert.deepEqual(recordedCartFrame(3), { time: 3, a: { position: 12, velocity: 4 }, b: { position: 7.5, velocity: 4 } });
  assert.deepEqual(recordedCartFrame(6), { time: 6, a: { position: 24, velocity: 4 }, b: { position: 24, velocity: 7 } });
  assert.equal(recordedCartFrame(0)?.b.position, 0);
  assert.equal(recordedCartFrame(7)?.b.position, 31.5);
  assert.equal(recordedCartFrame(3.1)?.b.velocity, 4.1);
  assert.ok(Math.abs(recordedCartFrame(5.9)!.b.position - 23.305) < 1e-10);
  for (const outside of [-1, 7.001, 999999, Infinity, NaN]) assert.equal(recordedCartFrame(outside), undefined);
});
