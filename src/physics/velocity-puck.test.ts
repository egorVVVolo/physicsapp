import assert from 'node:assert/strict';
import test from 'node:test';
import { tripDisplacement, tripPosition, tripVelocity } from './kinematics.ts';
import { auditTrip, glideTrial, puckRun, shuttleTrace, signedPuckRun } from './velocity-puck.ts';

test('one and three seconds of the same glide map to 2 m and 6 m', () => {
  assert.deepEqual([0, 1, 3].map(time => tripPosition(time, glideTrial.trip)), [0, 2, 6]);
  assert.deepEqual([0, 1, 3].map(time => tripVelocity(time, glideTrial.trip)), [2, 2, 2]);
});

test('the puck is still travelling right while its velocity is falling', () => {
  assert.equal(tripVelocity(3, puckRun.trip), 2);
  assert.ok(tripPosition(4, puckRun.trip) > tripPosition(2, puckRun.trip));
  assert.equal(tripVelocity(4, puckRun.trip), 0);
  assert.equal(tripVelocity(6, puckRun.trip), -2);
});

test('the animation and the signed areas agree about the turn and the finish', () => {
  assert.deepEqual(signedPuckRun, { outward: 8, backward: -4, displacement: 4, distance: 12 });
  assert.equal(tripPosition(8, puckRun.trip), signedPuckRun.displacement);
});

test('the draft trace reverses at 2 s and stays level from 4 to 6 s', () => {
  assert.deepEqual([0, 2, 4, 6].map(time => tripVelocity(time, shuttleTrace.trip)), [-2, 0, 2, 2]);
});

test('a higher return speed can still give equal outward and return areas', () => {
  assert.equal(tripDisplacement(0, 4, auditTrip), 6);
  assert.equal(tripDisplacement(4, 8, auditTrip), -6);
  assert.equal(tripPosition(8, auditTrip), 0);
});
