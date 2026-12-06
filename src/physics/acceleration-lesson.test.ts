import assert from 'node:assert/strict';
import test from 'node:test';
import { accelerationAreas, accelerationSample, tugExample } from './acceleration-lesson.ts';

test('the tug braking trace ends at 2 m/s and 15 m', () => {
  assert.deepEqual(tugExample, { initialVelocity: 8, acceleration: -2, duration: 3 });
  assert.deepEqual(accelerationSample(3), { time: 3, velocity: 2, displacement: 15 });
  assert.deepEqual(accelerationAreas(3), {
    time: 3, velocity: 2, displacement: 15,
    initialRectangle: 24, signedTriangle: -9,
    finalRectangle: 6, differenceTriangle: 9,
  });
});

test('the scene and its graph use the same clamped clock', () => {
  assert.deepEqual(accelerationSample(-1), { time: 0, velocity: 8, displacement: 0 });
  assert.deepEqual(accelerationSample(12), accelerationSample(3));
  assert.deepEqual(accelerationAreas(1.5), {
    time: 1.5, velocity: 5, displacement: 9.75,
    initialRectangle: 12, signedTriangle: -2.25,
    finalRectangle: 7.5, differenceTriangle: 2.25,
  });
  assert.deepEqual(accelerationAreas(-1), {
    time: 0, velocity: 8, displacement: 0,
    initialRectangle: 0, signedTriangle: 0,
    finalRectangle: 0, differenceTriangle: 0,
  });
});

test('uniform westbound motion keeps the rectangle negative and needs no triangle', () => {
  const steady = { initialVelocity: -3, acceleration: 0, duration: 4 };
  assert.deepEqual(accelerationAreas(2, steady), {
    time: 2, velocity: -3, displacement: -6,
    initialRectangle: -6, signedTriangle: 0,
    finalRectangle: -6, differenceTriangle: 0,
  });
  assert.deepEqual(accelerationSample(0, steady), { time: 0, velocity: -3, displacement: 0 });
});

test('a change of direction preserves signed displacement, not distance travelled', () => {
  const reverse = { initialVelocity: 2, acceleration: -3, duration: 2 };
  assert.deepEqual(accelerationAreas(2, reverse), {
    time: 2, velocity: -4, displacement: -2,
    initialRectangle: 4, signedTriangle: -6,
    finalRectangle: -8, differenceTriangle: 6,
  });
  const symmetric = { initialVelocity: -3, acceleration: 3, duration: 2 };
  assert.deepEqual(accelerationAreas(2, symmetric), {
    time: 2, velocity: 3, displacement: 0,
    initialRectangle: -6, signedTriangle: 6,
    finalRectangle: 6, differenceTriangle: -6,
  });
});
