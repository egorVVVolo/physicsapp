import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropClockWindow, lightGateWindow } from './drop-clock-window.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-10, a + ' vs ' + b);
const run = { height: 1.8, gravity: 10 };

test('both timers stop at the same gate; only the late-start interval loses time', () => {
  const clean = dropClockWindow(run, 0), late = dropClockWindow(run, 0.2);
  near(clean.elapsed, 0.6); near(late.elapsed, 0.4);
  near(clean.heightForEstimate, late.heightForEstimate);
  near(clean.fullHeightEstimate, 10); near(late.fullHeightEstimate, 22.5);
});

test('moving the ruler zero to the delayed trigger fixes the interval but not the initial velocity', () => {
  const t = dropClockWindow(run, 0.2);
  near(t.missedDistance, 0.2); near(t.timedDistance, 1.6); near(t.initialSpeed, 2);
  near(t.initialSpeed * t.elapsed + 0.5 * run.gravity * t.elapsed ** 2, t.timedDistance);
  near(t.timedHeightEstimate, 20);
  assert.notEqual(t.timedHeightEstimate, run.gravity);
});

test('the same model explains a release trigger and rejects an interval that misses the fall', () => {
  const t = dropClockWindow(run, 0);
  near(t.initialSpeed, 0); near(t.timedDistance, run.height); near(t.timedHeightEstimate, run.gravity);
  for (const delay of [-0.1, 0.6, 0.61, NaN]) assert.throws(() => dropClockWindow(run, delay), RangeError);
});

test('a card moves its own length, not its release height, while the beam is broken', () => {
  const gate = lightGateWindow(run, 0.122);
  near(gate.entrySpeed,6);
  near(gate.exitSpeed,6.2);
  near(gate.blocked,0.020);
  near(gate.meanSpeed,6.1);
  near(gate.meanSpeed * gate.blocked,0.122);
  const shorter = lightGateWindow(run,0.061);
  near(shorter.entrySpeed,gate.entrySpeed);
  assert.ok(shorter.blocked < gate.blocked && shorter.meanSpeed < gate.meanSpeed);
  for (const length of [-.01,0,Infinity,NaN]) assert.throws(() => lightGateWindow(run,length),RangeError);
});
