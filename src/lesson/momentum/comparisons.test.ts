import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparison } from './comparisons.ts';
import { bridgeReading, momentumLab, predictedGateSpeed, turnReading } from './trials.ts';

test('a forward rolling pair can have lost momentum to a leftward impulse', () => {
  const [next] = momentumLab('collisions', 'method')!;
  const { rig } = comparison(next, 'test');
  assert.ok(rig.kind === 'gates' && next.kind === 'gates');
  assert.notEqual(rig.a, next.a);
  assert.equal((rig.a * rig.u + rig.b * rig.w) / (rig.a + rig.b), .5);
  assert.equal(predictedGateSpeed(rig, 0), .5);
  assert.equal(rig.v, .25);
  assert.equal((rig.a + rig.b) * (rig.v - .5), -.5);
  assert.match(comparison(next, 'other').rule, /Δp.*−0\.50 kg m s⁻¹/);
});

test('moving only the 12 N pull reverses the turn without changing its size', () => {
  const [next] = momentumLab('moments', 'sense')!;
  const a = comparison(next, 'test'), b = comparison(next, 'other');
  assert.ok(a.rig.kind === 'turn' && b.rig.kind === 'turn');
  assert.deepEqual({ ...a.rig, d2: .3 }, b.rig);
  assert.equal(a.value, b.value);
  assert.equal(a.value, 12);
  assert.ok(Math.abs(turnReading(a.rig, a.value) - .6) < 1e-8);
  assert.ok(Math.abs(turnReading(b.rig, b.value) + .6) < 1e-8);
});

test('a one metre shift transfers 100 N to the other support with no extra weight', () => {
  const [next] = momentumLab('balance', 'two-rules')!;
  const a = comparison(next, 'predict'), b = comparison(next, 'test');
  assert.ok(a.rig.kind === 'bridge' && b.rig.kind === 'bridge');
  assert.deepEqual(a.rig, b.rig);
  assert.equal(b.value - a.value, 1);
  assert.deepEqual(bridgeReading(a.rig, a.value), [300, 300]);
  assert.deepEqual(bridgeReading(b.rig, b.value), [200, 400]);
});
