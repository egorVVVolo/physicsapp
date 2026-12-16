import test from 'node:test';
import assert from 'node:assert/strict';
import { brakeTraceDisplacement, brakeTraceGeometry, brakeTraceVelocity, curvedBrake } from './curved-trace.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, `${a} vs ${b}`);

test('same endpoints and time do not fix displacement', () => {
  for (const trace of ['observed', 'straight'] as const) {
    assert.equal(brakeTraceVelocity(trace, 0), 6);
    assert.equal(brakeTraceVelocity(trace, 3), 0);
    assert.equal(brakeTraceVelocity(trace, -1), 6);
    assert.equal(brakeTraceVelocity(trace, 4), 0);
  }
  for (let t = 0.125; t < curvedBrake.duration; t += 0.125) {
    const actual = brakeTraceVelocity('observed', t);
    assert.ok(actual > 0 && actual < brakeTraceVelocity('straight', t));
  }
  const dropFirst = brakeTraceVelocity('observed', 0) - brakeTraceVelocity('observed', 1);
  const dropLast = brakeTraceVelocity('observed', 2) - brakeTraceVelocity('observed', 3);
  assert.ok(dropFirst > dropLast);
  near(brakeTraceVelocity('observed', 1), 8 / 3);
  near(brakeTraceVelocity('observed', 2), 2 / 3);
});

test('the actual area is 6 m and the same-ended straight estimate is 9 m', () => {
  // Simpson's rule is exact for each model here. Check independently from its samples.
  function measuredArea(trace: 'observed' | 'straight') {
    const t = curvedBrake.duration;
    return t / 6 * (brakeTraceVelocity(trace, 0) + 4 * brakeTraceVelocity(trace, t / 2) + brakeTraceVelocity(trace, t));
  }
  assert.equal(measuredArea('observed'), 6);
  assert.equal(measuredArea('straight'), 9);
  assert.equal(brakeTraceDisplacement('observed'), measuredArea('observed'));
  assert.equal(brakeTraceDisplacement('straight'), measuredArea('straight'));
  assert.equal(brakeTraceDisplacement('straight') - brakeTraceDisplacement('observed'), 3);
});

test('plotted quadratic geometry matches the recorded shape on a linear time axis', () => {
  const { start, control, end } = brakeTraceGeometry();
  for (let u = 0; u <= 1; u += 1 / 32) {
    const along = (i: keyof typeof start) => (1 - u) ** 2 * start[i] + 2 * u * (1 - u) * control[i] + u ** 2 * end[i];
    near(along('time'), u * curvedBrake.duration);
    near(along('velocity'), brakeTraceVelocity('observed', along('time')));
  }
});
