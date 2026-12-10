import assert from 'node:assert/strict';
import test from 'node:test';
import { sweepResultant, verdictForLength } from './resultant-sweep.ts';

test('rotating a fixed second leg changes only its direction and the resultant', () => {
  for (const degrees of [0, 30, 45, 60, 90, 120, 180]) {
    const { east, north, length } = sweepResultant(degrees);
    assert.ok(Math.abs(Math.hypot(east - 5, north) - 3) < 1e-8);
    assert.ok(length >= 2 && length <= 8);
  }
  assert.equal(sweepResultant(0).length, 8);
  assert.equal(sweepResultant(90).length, Math.hypot(5, 3));
  assert.equal(sweepResultant(180).length, 2);
});

test('wrong magnitudes map to a configuration that actually produces them', () => {
  assert.deepEqual(verdictForLength(8), { kind: 'sum', angle: 0 });
  assert.deepEqual(verdictForLength(5.83), { kind: 'rightAngle', angle: 90 });
  assert.deepEqual(verdictForLength(0), { kind: 'tooShort', angle: 90 });
  assert.deepEqual(verdictForLength(2), { kind: 'correct', angle: 180 });
});
