import assert from 'node:assert/strict';
import test from 'node:test';
import { brakingGate, readBrakeDistance } from './partial-braking.ts';

test('a submitted gate shows the physical speed, not the desired final speed', () => {
  for (const [gate, speed, kind] of [
    [0, 3, 'short'], [2, Math.sqrt(7), 'linear'], [4, Math.sqrt(5), 'squareDrop'],
    [8, 1, 'correct'], [8.5, Math.sqrt(0.5), 'long'], [9, 0, 'fullStop'],
    [10, 0, 'beyondStop'],
  ] as const) {
    const run = brakingGate(gate);
    assert.equal(run.speed, speed);
    assert.equal(run.kind, kind);
    assert.equal(run.cart, Math.min(gate, 9));
  }
  assert.equal(brakingGate(8.0001).gate, 8.0001);
  assert.equal(brakingGate(8.0001).kind, 'correct');
  assert.equal(brakingGate(9.0001).kind, 'beyondStop');
  assert.equal(brakingGate(8.9999).kind, 'long');
});

test('accepts a multiple or an explicit d, without showing the experiment for invalid input', () => {
  for (const entry of ['8', '8 d', '8,0d', '8e0']) assert.deepEqual(readBrakeDistance(entry), { value:8 });
  assert.deepEqual(readBrakeDistance('2 m'), { error:'unit' });
  assert.deepEqual(readBrakeDistance('−2 d'), { error:'negative' });
  for (const entry of ['', 'NaN', '1e999']) assert.deepEqual(readBrakeDistance(entry), { error:'format' });
});
