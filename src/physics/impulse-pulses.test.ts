import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comparisonPulses, pulseImpulse } from './impulse-pulses.ts';

// The idealised graphs share both axes. Taller is not larger when the duration halves.
test('the two push plots have different peaks and durations but equal signed areas', () => {
  const [a, b] = comparisonPulses;
  assert.equal(a.force, 2 * b.force);
  assert.equal(b.duration, 2 * a.duration);
  assert.equal(pulseImpulse(a), 0.8);
  assert.equal(pulseImpulse(b), 0.8);
  assert.equal(pulseImpulse({ ...a, force: -a.force }), -0.8);
});
