import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALIGN_EXTENSION_CM, springContact, PRESS_LIMIT_MM, fitReading,
  releaseTrial, compareSpringStops,
} from './material-depth.ts';

test('a contact mark registers the correct settled load, not a transient swing through it', () => {
  assert.equal(ALIGN_EXTENSION_CM, 8);
  assert.equal(springContact(0.08, 0.08), true); // 4 N / (50 N/m) = 0.080 m
  assert.equal(springContact(0.07, 0.08), false);
  assert.equal(springContact(0.09, 0.08), false);
  assert.equal(springContact(0.08, 0.081), false);
});

test('the smallest in-limit block is 75 mm²; a wider 100 mm² block is not the least material', () => {
  const values = [25, 50, 75, 100].map(area=>fitReading(area));
  assert.equal(PRESS_LIMIT_MM, 0.030);
  assert.deepEqual(values.map(r => r.fits), [false, false, true, true]);
  assert.ok(Math.abs(values[2].shortening - 1000 * (150 * 0.020) / (75e-6 * 1.5e9)) < 1e-10);
  assert.ok(Math.abs(values[2].stress - 2) < 1e-10);
});

test('a fresh midpoint strip tightens the recovery bound without claiming an exact threshold', () => {
  assert.deepEqual([3,3.5,4].map(f=>releaseTrial(f).after), [0,0,.2]);
  assert.equal(releaseTrial(3.5).peak,.9);
  assert.equal(releaseTrial(3.25).load,3.5); // snap to a real observation
  assert.notEqual(releaseTrial(3.25).load,3.25);
});

test('the work winner swaps when B’s stop moves from equal final force to equal compression', () => {
  const force = compareSpringStops(400,800,0.03,0);
  const stroke = compareSpringStops(400,800,0.03,1);
  assert.equal(force.a.force,12);
  assert.equal(force.b.force,12);
  assert.equal(force.b.x,.015);
  assert.equal(force.winner,'A');
  assert.equal(stroke.a.x,stroke.b.x);
  assert.equal(stroke.b.force,24);
  assert.equal(stroke.winner,'B');
  assert.ok(Math.abs(force.a.work-.18) < 1e-10 && Math.abs(force.b.work-.09) < 1e-10);
  assert.ok(Math.abs(stroke.a.work-.18) < 1e-10 && Math.abs(stroke.b.work-.36) < 1e-10);
  const middle = compareSpringStops(400,800,.03,.5);
  assert.ok(Math.abs(middle.b.x-.0225) < 1e-10);
});
