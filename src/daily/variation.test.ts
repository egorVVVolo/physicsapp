import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DAILY_LABS } from './catalog.ts';
import { extensionsCm, rebound, reboundSpeeds, stretch, variationFor } from './variation.ts';

test('only two checked lab scenarios have original variations', () => {
  assert.deepEqual(DAILY_LABS.map(lab => variationFor(lab.id)).filter(Boolean), ['rebound','stretch']);
  assert.equal(variationFor(), undefined);
});
test('positive rebound speed is outgoing speed, opposite the initial motion; zero stops', () => {
  assert.deepEqual(reboundSpeeds.map(s => rebound(s).finalVelocity), [0, -1.5, -3]);
  assert.deepEqual(reboundSpeeds.map(s => rebound(s).magnitude.toFixed(2)), ['0.60','0.90','1.20']);
});
test('on a linear spring the changing energy is the area of its force-extension triangle', () => {
  assert.deepEqual(extensionsCm.map(x => stretch(x).force), [5,10,20]);
  assert.deepEqual(extensionsCm.map(x => +stretch(x).energy.toFixed(3)), [0.125,0.5,2]);
});
