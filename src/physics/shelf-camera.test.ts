import assert from 'node:assert/strict';
import test from 'node:test';
import { sampleShelf, shelfExperiment } from './projectile-lesson.ts';
import { cameraFrame, heightReading, shelfCamera } from './shelf-camera.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} != ${b}`);

test('three reversible shutter choices bracket one crossing before the balls land', () => {
  assert.equal(shelfCamera.mark, 1.6);
  const frames = shelfCamera.times.map(cameraFrame);
  assert.deepEqual(frames.map(f => f.alignment), ['early', 'on', 'late']);
  for (const [i, frame] of frames.entries()) {
    assert.ok(frame.time > 0 && frame.time < shelfExperiment.landingTime);
    near(frame.time, [0.30, 0.40, 0.55][i]);
    near(frame.across, [1.20, 1.60, 2.20][i]);
    near(frame.offset, [-0.40, 0, 0.60][i]);
    near(frame.offset + shelfCamera.mark, frame.across);
  }
});

test('one clock gives the measured fall and the remaining height, without rounding a late frame', () => {
  for (const time of shelfCamera.times) {
    const frame = cameraFrame(time);
    near(frame.across, 4 * time);
    near(frame.fall, 5 * time * time);
    near(frame.height, 1.8 - 5 * time * time);
    near(frame.height + frame.fall, shelfExperiment.height);
  }
  near(cameraFrame(0.55).height, 0.2875);
});

test('the height question distinguishes falling 0.80 m from starting at 1.80 m', () => {
  const frame = cameraFrame(0.40);
  near(frame.fall, 0.80);
  near(frame.height, 1.00);
  assert.equal(heightReading(0.80), 'fall');
  assert.equal(heightReading(1.80), 'start');
  assert.deepEqual(shelfCamera.heights.filter(h => heightReading(h) === 'correct'), [1]);
});

test('a retry reads the original arc and does not move release or the final landing', () => {
  const frame = cameraFrame(0.40);
  for (const time of [0.55, 0.30, 0.40] as const) cameraFrame(time);
  assert.deepEqual(cameraFrame(0.40), frame);
  const start = sampleShelf(0), end = sampleShelf(shelfExperiment.landingTime);
  near(start.launched.x, 0);
  near(start.launched.y, 0);
  near(shelfExperiment.landingTime, 0.60);
  near(end.launched.x, 2.40);
  near(end.dropped.x, 0);
  near(end.launched.y, -1.80);
  near(end.dropped.y, end.launched.y);
  assert.ok(end.dropped.landed && end.launched.landed);
});
