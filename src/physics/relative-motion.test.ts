import assert from 'node:assert/strict';
import test from 'node:test';
import { frameInterval, frameSample, observerTransfer, passingFrame, trainExample, trainPass } from './relative-motion.ts';

test('the same two-second observation has frame-specific positions and signed velocities', () => {
  assert.deepEqual(frameSample(2, 'platform'), {
    train: { position: 8, velocity: 4 },
    passenger: { position: 8, velocity: 3 },
    lamp: { position: 8, velocity: 0 },
  });
  assert.deepEqual(frameSample(2, 'carriage'), {
    train: { position: 0, velocity: 0 },
    passenger: { position: 0, velocity: -1 },
    lamp: { position: 0, velocity: -4 },
  });
});

test('changing cameras keeps separation and elapsed time, not absolute position', () => {
  for (const time of [0, 0.5, 1, 1.5, 2]) {
    const platform = frameSample(time, 'platform');
    const carriage = frameSample(time, 'carriage');
    assert.equal(platform.lamp.position - platform.passenger.position,
      carriage.lamp.position - carriage.passenger.position);
    assert.equal(platform.passenger.position - carriage.passenger.position, platform.train.position);
    assert.equal(platform.lamp.position - carriage.lamp.position, platform.train.position);
  }
});

test('position differences match the indicated velocities, including a westbound observer', () => {
  const westbound = { ...trainExample, trainVelocity: -4, passengerRelativeVelocity: 1 };
  for (const frame of ['platform', 'carriage'] as const) {
    const first = frameSample(0.25, frame, westbound);
    const second = frameSample(1.25, frame, westbound);
    for (const subject of ['train', 'passenger', 'lamp'] as const) {
      assert.equal(second[subject].position - first[subject].position, first[subject].velocity);
    }
  }
});

test('motion to the east relative to a westbound cart can still be west in the platform frame', () => {
  assert.deepEqual(observerTransfer, {
    observerVelocity: -5,
    bodyRelativeVelocity: 2,
    bodyPlatformVelocity: -3,
    lampRelativeVelocity: 5,
  });
});

test('the same one-second comparison gives signed start-to-end displacements in both cameras', () => {
  const view = (frame: 'platform' | 'carriage') => frameInterval(frame, 1);
  assert.deepEqual(view('platform').passenger, { start: 2, end: 5, change: 3 });
  assert.deepEqual(view('carriage').passenger, { start: 2, end: 1, change: -1 });
  assert.deepEqual(view('platform').lamp, { start: 8, end: 8, change: 0 });
  assert.deepEqual(view('carriage').lamp, { start: 8, end: 4, change: -4 });
  const held = { ...trainExample, lampStart: trainExample.passengerStart, passengerRelativeVelocity: -4 };
  assert.deepEqual(frameInterval('platform', 1, held).passenger, { start: 2, end: 2, change: 0 });
});

test('the pass begins beside the front and ends at the rear while both move east', () => {
  const start = passingFrame(0);
  const end = passingFrame(trainPass.duration);
  assert.deepEqual(start, { rear: -60, front: 0, cyclist: 0 });
  assert.deepEqual(end, { rear: 30, front: 90, cyclist: 30 });
  assert.equal(trainPass.duration, 6);
  assert.equal(end.front - end.rear, trainPass.length);
  assert.equal(end.front - end.cyclist, trainPass.length);
  assert.ok(passingFrame(4).rear < passingFrame(4).cyclist, 'a moving cyclist is not a fixed post');
});
