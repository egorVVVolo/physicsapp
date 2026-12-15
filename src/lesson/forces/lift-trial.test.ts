import test from 'node:test';
import assert from 'node:assert/strict';
import { liftTrial, liftTrialAt, liftNeedle } from './lift-trial.ts';

const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`);

test('one second of upward acceleration connects continuously to steady ascent', () => {
  const m = (s: number) => liftTrialAt(s, 1.5);
  assert.deepEqual(m(-1), { phase: 'rest', speed: 0, distance: 0 });
  near(m(0.86).distance, 0.1875);
  near(m(0.86).speed, 0.75);
  assert.equal(m(0.86).phase,'pickup');
  const transition = liftTrial.wait + liftTrial.pickup;
  near(m(transition).distance, 0.75);
  near(m(transition).speed, 1.5);
  assert.equal(m(transition).phase,'steady');
  near(m(liftTrial.end).distance, 2.16);
  near(m(liftTrial.end).speed, 1.5);
  assert.deepEqual(m(3), m(liftTrial.end));
  assert.ok(m(1.9).distance > m(1.62).distance);
  near(m(1.9).speed, m(1.62).speed);
});

test('scale comparison rises only on pickup and settles back to the marked reference', () => {
  assert.equal(liftNeedle(0.1),0);
  assert.equal(liftNeedle(0.86),1);
  assert.equal(liftNeedle(1.58),0);
  assert.equal(liftNeedle(liftTrial.end),0);
});
