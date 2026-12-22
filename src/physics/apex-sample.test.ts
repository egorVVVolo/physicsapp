import test from 'node:test';
import assert from 'node:assert/strict';
import { apexSample, approachTime, sampleTimes } from './apex-sample.ts';

test('apex film has symmetric heights in metres, reversed velocity and constant downward acceleration', () => {
  const [before, top, after] = sampleTimes.map(apexSample);
  assert.deepEqual(top, { height: 0, velocity: 0, acceleration: -9.81 });
  assert.equal(before.velocity, 2.4525);
  assert.equal(before.height, -0.3065625);
  assert.equal(after.velocity, -before.velocity);
  assert.equal(after.height, before.height);
  for (const t of [-.25, -.1, 0, .1, .25]) assert.equal(apexSample(t).acceleration, -9.81);
});

test('the film can reverse mid-flight and stops exactly at the chosen exposure', () => {
  assert.equal(approachTime(-.25, .25, .25), 0);
  assert.equal(approachTime(.25, -.25, .125), .125);
  assert.equal(approachTime(.125, .25, .2), .25);
  assert.equal(approachTime(.01, 0, .04), 0);
  assert.equal(approachTime(.01, -.25, -.04), .01);
});
