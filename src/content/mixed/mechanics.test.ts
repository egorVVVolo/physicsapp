import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mechanicsCases } from './mechanics.ts';

// Recalculate from the numbers a learner sees, not the physics helpers that built the labels.
type Key = [principle: string, solve: (givens: number[]) => string];
const keys: Record<string, Key> = {
  'free-body': ['Floor friction on the bag', ([mass, a]) => `${mass * a} N left`], // force on the floor
  'f-ma': ['Both sleds together', ([front, rear, pull]) => `${rear * pull / (front + rear)} N`],
  'normal-reaction': ['Scale and string together', ([weight, pull]) => `${weight - pull} N`],
  'terminal-velocity': ['Drag equals weight', ([factor, start]) => `${start / Math.sqrt(factor)} m/s`],
  momentum: ['Mass × change in velocity', ([m, u, v]) => `${m * (v - u)} kg m/s`],
  collisions: ['Total momentum', ([rear, front, v]) => `${(rear + front) * v / front} m/s`],
  moments: ['Both turn it clockwise', ([r, force]) => `${force * (2 * r)} N m`], // one force × separation
  balance: ['At the plank’s midpoint', ([pivot, length, weight]) => `${weight * (length / 2 - pivot) / pivot} N`],
  work: ['East leg only', ([push, east]) => `${-push * east} J`], // perpendicular on north leg
  'ke-gpe': ['Half as fast', ([red, blue, energy]) => `${energy * red / blue} J`], // KE = p²/(2m)
  conservation: ['Climbing and heating', ([m, u, rise, heat]) => `${Math.sqrt(u ** 2 - 2 * (rise + heat) / m)} m/s`],
  power: ['Leaves it unchanged', ([work, lift, hold]) => `${work / (lift + hold)} W`],
};

test('Mixed mechanics: exactly one case for every Forces, Momentum and Energy lesson', () => {
  assert.deepEqual(mechanicsCases.map(c => c.lessonId).sort(), Object.keys(keys).sort());
});

for (const c of mechanicsCases) {
  test(`Mixed mechanics: ${c.lessonId} method, independent result and retry cues`, () => {
    const [method, solve] = keys[c.lessonId];
    const given = [c.scene, ...(c.readings ?? [])].join(' ').replaceAll('−', '-');
    const values = given.match(/[+-]?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
    const answer = solve(values).replace('-', '−');
    assert.equal(c.method.options[c.method.correct].label, method);
    assert.equal(c.solve.options[c.solve.correct].label, answer);
    assert.ok(!c.method.why.includes(answer), c.method.why);
    for (const step of [c.method, c.solve]) {
      for (const [i, option] of step.options.entries()) {
        if (i !== step.correct) assert.ok(option.cue && !option.cue.includes(answer), option.cue);
      }
    }
  });
}
