import assert from 'node:assert/strict';
import test from 'node:test';
import { energyGoalCopy, energyGoalEvidenceCopy } from './goal-status-copy.ts';
import type { EnergyGoal } from './goal.ts';

const slide = (status: Extract<EnergyGoal, { kind: 'slide' }>['status'], reading: number): EnergyGoal => ({
  kind: 'slide', fits: status === 'In range', status, reading, min: 2, max: 3,
  evidence: { kind: 'slide', mass: 25, initialEnergy: 613.125, exitSpeed: reading },
});
const gate = (status: Extract<EnergyGoal, { kind: 'gate' }>['status'], reading: number): EnergyGoal => ({
  kind: 'gate', fits: status === 'At gate', status, reading, distance: 8, seconds: 1,
  evidence: { kind: 'gate', distance: 8, seconds: 1, drag: 16 },
});

test('the slide directs the next adjustment and prints the ready reading, not the next answer', () => {
  assert.deepEqual(energyGoalCopy(slide('Too fast', 3.92)), {
    visible: 'Too fast. Lengthen.', spoken: 'Too fast. Lengthen the slide.', ready: false,
  });
  assert.deepEqual(energyGoalCopy(slide('Too slow', 1.67)), {
    visible: 'Too slow. Shorten.', spoken: 'Too slow. Shorten the slide.', ready: false,
  });
  assert.deepEqual(energyGoalCopy(slide('In range', 2.984)), {
    visible: 'In range · 2.98 m/s', spoken: 'In range. Exit speed 2.98 metres per second.', ready: true,
  });
});
test('a set speed is not an observed gate arrival', () => {
  for (const g of [gate('Short', 6), gate('At gate', 8), gate('Past gate', 10)]) {
    assert.deepEqual(energyGoalCopy(g, true), {
      visible: 'Watch the 1 s run.', spoken: 'One-second run not complete.', ready: false,
    });
  }
});
test('a finished gate run gives direction or the measured one-second distance', () => {
  assert.equal(energyGoalCopy(gate('Short', 6)).visible, 'Short. Speed up.');
  assert.equal(energyGoalCopy(gate('Past gate', 10)).visible, 'Too far. Slow down.');
  assert.deepEqual(energyGoalCopy(gate('At gate', 8)), {
    visible: 'At gate · 8 m in 1 s', spoken: 'At the gate. 8 metres in one second.', ready: true,
  });
});

test('recorded evidence carries only givens and uses the instrument\'s rounding', () => {
  assert.equal(energyGoalEvidenceCopy({ kind: 'slide', mass: 25, initialEnergy: 613.125, exitSpeed: 2.98 }).visible,
    '25 kg · GPE drop 613 J');
  assert.equal(energyGoalEvidenceCopy({ kind: 'gate', distance: 8, seconds: 1, drag: 16 }).visible,
    '8 m in 1 s · 16 N drag');
});
