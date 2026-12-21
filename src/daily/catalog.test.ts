import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { DAILY_LABS } from './catalog.ts';

const expected = {
  'sticky-or-springy': { answer: 'B: the one that rebounds', observed: [0.2 * 3, 0.2 * 6] },
  'deeper-dive': { answer: 'Same in both', observed: [1e3 * 0.1 ** 3 * 10, 1e3 * 0.1 ** 3 * 10] },
  'longer-lever': { answer: 'Same turning strength', observed: [6 * 0.2, 6 * 0.4 * Math.sin(Math.PI / 6)] },
  'crate-will-not-budge': { answer: 'A: 10 N; B: 20 N', observed: [Math.min(10, 30), Math.min(20, 30)] },
  'angled-tow': { answer: 'A: pull straight ahead', observed: [6 * 2, 6 * 2 * Math.cos(Math.PI / 3)] },
  'double-stretch': { answer: '4 times as much', observed: [0.5 * 100 * 0.1 ** 2, 0.5 * 100 * 0.2 ** 2] },
  'ledge-launch': { answer: 'Both land together', observed: [Math.sqrt(2 * 5 / 10), Math.sqrt(2 * 5 / 10)] },
  'thick-liquid': { answer: 'Half as fast', observed: [4, 4 / 2] },
} as const;

test('pilot authors eight distinct comparisons with three short choices and a cue for each', () => {
  assert.equal(DAILY_LABS.length, Object.keys(expected).length);
  assert.equal(new Set(DAILY_LABS.map(x => x.id)).size, DAILY_LABS.length);
  assert.ok(new Set(DAILY_LABS.map(x => x.topic)).size >= 6);
  assert.equal(new Set(DAILY_LABS.map(x => x.correct)).size, 3);
  for (const lab of DAILY_LABS) {
    assert.match(lab.id, /^[a-z-]+$/);
    assert.ok(lab.title.length > 0 && lab.title.length <= 31, lab.id);
    assert.ok(lab.setup.length > 25 && lab.setup.length <= 160, lab.id);
    assert.ok(lab.prompt.length > 10 && lab.prompt.length <= 95, lab.id);
    assert.equal(new Set(lab.options).size, 3, lab.id);
    assert.equal(new Set(lab.cues).size, 3, lab.id);
    assert.ok(lab.options.every(x => x.length <= 32), lab.id);
    assert.ok(lab.cues.every(x => x.length > 15 && x.length <= 115), lab.id);
    assert.ok(lab.evidence.length > 30 && lab.evidence.length <= 160, lab.id);
    assert.ok(lab.why.length > 30 && lab.why.length <= 160, lab.id);
    assert.notEqual(lab.evidence, lab.why, lab.id);
    assert.equal(lab.visual.kind, 'comparison');
    const [a, b] = lab.visual.lanes;
    assert.notEqual(a.label, b.label, lab.id);
    assert.notEqual(a.condition, b.condition, lab.id);
  }
});

test('options and reveal observations agree with independent mechanics calculations', () => {
  for (const lab of DAILY_LABS) {
    const verified = expected[lab.id as keyof typeof expected];
    assert.ok(verified, 'Missing independent solution for ' + lab.id);
    assert.equal(lab.options[lab.correct], verified.answer, lab.id);
    lab.visual.lanes.forEach((lane, i) => {
      assert.ok(Math.abs(lane.amount - verified.observed[i]) < 1e-10, lab.id);
      assert.equal(Number.parseFloat(lane.reading), lane.amount, lab.id);
      assert.ok(lane.amount > 0 && Number.isFinite(lane.amount), lab.id);
    });
  }
});
