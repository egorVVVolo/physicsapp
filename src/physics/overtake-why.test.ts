import assert from 'node:assert/strict';
import test from 'node:test';
import { passingFrame, trainPass } from './relative-motion.ts';
import { overtakeReading, overtakeSnapshot, overtakeWindow } from './overtake-why.ts';

test('a learner time displays its own rear position, not the rear-level answer', () => {
  assert.deepEqual(overtakeSnapshot(4), { elapsed: 4, rear: -20, front: 40, cyclist: 0, position: 'behind' });
  assert.deepEqual(overtakeSnapshot(3), { elapsed: 3, rear: -30, front: 30, cyclist: 0, position: 'behind' });
  assert.deepEqual(overtakeSnapshot(6), { elapsed: 6, rear: 0, front: 60, cyclist: 0, position: 'level' });
  assert.deepEqual(overtakeSnapshot(10), { elapsed: 10, rear: 40, front: 100, cyclist: 0, position: 'ahead' });
});

test('both train ends preserve the train length and the velocity relative to the rider', () => {
  for (let seconds = 0; seconds <= 12; seconds += .125) {
    const shot = overtakeSnapshot(seconds)!;
    const ground = passingFrame(seconds);
    assert.equal(shot.rear, ground.rear - ground.cyclist);
    assert.equal(shot.front - shot.rear, trainPass.length);
    assert.equal(shot.front, (15 - 5) * seconds);
    assert.ok(shot.rear >= overtakeWindow.left && shot.front <= overtakeWindow.right);
  }
  assert.equal(overtakeSnapshot(0)!.front, 0);
  assert.equal(overtakeSnapshot(12)!.front, 120);
});

test('invalid times do not fabricate snapshots; exact values stay exact in the readout', () => {
  for (const t of [-1, -0.001, 12.001, 200, NaN, Infinity, -Infinity]) {
    assert.equal(overtakeSnapshot(t), undefined);
  }
  assert.equal(overtakeReading(4, 3), '4');
  assert.equal(overtakeReading(4.5, 3), '4.5');
  assert.equal(overtakeReading(-20, 2, true), '−20');
  assert.equal(overtakeReading(40, 2, true), '+40');
  assert.equal(overtakeReading(0, 2, true), '0');
  assert.equal(overtakeReading(5.9981, 3), '≈5.998');
  assert.equal(overtakeReading(-0.019, 2, true), '≈−0.02');
});
