import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { questionIds } from '../../content/types.ts';
import { momentumLab, trialEvidence, trialReading, trialSetting } from './trials.ts';

const scenarios = [
  ['momentum', 'change', 'rebound', [-1, -0.5]],
  ['collisions', 'method', 'gates', [-0.3, 0.4]],
  ['moments', 'sense', 'turn', [22, 8]],
  ['balance', 'two-rules', 'bridge', [3, 1.5]],
] as const;
for (const [lesson, id, type, answers] of scenarios) {
  test(type + ': two new ungraded trials, each independently solvable on its own ruler', () => {
    const screen = lessons[lesson].story.find(s => s.id === id);
    assert.ok(screen && screen.kind === 'text');
    assert.deepEqual(questionIds(screen), []);
    const lab = momentumLab(lesson, id);
    assert.ok(lab && lab[0].kind === type && lab[1].kind === type);
    assert.notDeepEqual(lab[0], lab[1]);
    for (const [i, trial] of lab.entries()) {
      // Work only from the actual givens. No production model in this calculation.
      let answer: number;
      switch (trial.kind) {
        case 'rebound': answer = trial.u + trial.target / trial.mass; break;
        case 'gates': answer = (trial.a + trial.b) * trial.v - (trial.a * trial.u + trial.b * trial.w); break;
        case 'turn': answer = (trial.left * trial.d1 + trial.target) / trial.d2; break;
        case 'bridge': {
          const arm = (trial.limit - trial.plank / 2) * trial.length / trial.box;
          answer = trial.support === 'left' ? trial.length - arm : arm;
          break;
        }
      }
      assert.ok(Math.abs(answers[i] - answer) < 1e-8);
      assert.ok(Math.abs(trialSetting(trial) - answer) < 1e-8);
      assert.ok(trial.start !== answers[i]);
      const correct = [];
      for (let value = trial.min; value <= trial.max + 1e-7; value += trial.step) {
        const input = Number(value.toFixed(5));
        const result = trialReading(trial, input);
        if (result.matches) correct.push(input);
        else assert.ok(result.cue.trim());
      }
      assert.deepEqual(correct, [answers[i]]);
    }
  });
}

test('the lab registry recognises exact keys only and never intercepts Motion, Practice or a neighbouring note', () => {
  for (const lesson of Object.values(lessons)) {
    for (const s of [...lesson.story, ...lesson.skillCheck]) {
      const expected = scenarios.some(([id, step]) => id === lesson.id && step === s.id);
      assert.equal(!!momentumLab(lesson.id, s.id), expected, lesson.id + '/' + s.id);
      assert.equal(momentumLab(lesson.id, s.id + '|today'), undefined);
    }
  }
});

test('the confirmed setting includes both readings for each run, even after a reveal', () => {
  const values = [
    ['+1.20 → −0.60 kg m s⁻¹', '+0.60 → −0.20 kg m s⁻¹'],
    ['+0.60 → +0.30 kg m s⁻¹', '+0.20 → +0.60 kg m s⁻¹'],
    ['4.4 − 3.6 = 0.8 N m clockwise', '3.0 − 2.0 = 1.0 N m anticlockwise'],
    ['220 + 300 = 520 N', '250 + 170 = 420 N'],
  ];
  for (const [i, [lesson, id]] of scenarios.entries()) {
    const trials = momentumLab(lesson, id)!;
    trials.forEach((t, j) => assert.ok(trialEvidence(t).includes(values[i][j])));
  }
});

test('a miss diagnoses the actual submission, not the winning setting', () => {
  const [bounce, softer] = momentumLab('momentum', 'change')!;
  assert.match(trialReading(bounce, 0).cue, /stop.*−1\.20/i);
  assert.match(trialReading(bounce, -1.5).cue, /−2\.10.*fast/);
  assert.equal(softer.min, -1.5, 'a passive wall cannot give more speed than the trolley had');
  const [gates, other] = momentumLab('collisions', 'method')!;
  assert.match(trialReading(gates, 0).cue, /\+0\.40 m\/s.*\+0\.20 m\/s/);
  assert.match(trialReading(other, -.5).cue, /−0\.20 m\/s.*\+0\.40 m\/s/);
  const [turn, quarter] = momentumLab('moments', 'sense')!;
  assert.match(trialReading(turn, 18).cue, /cancel/);
  assert.match(trialReading(quarter, 7).cue, /1\.25 N m anticlockwise/);
  assert.match(trialReading(quarter, 9).cue, /0\.75 N m anticlockwise/);
  const [right, left] = momentumLab('balance', 'two-rules')!;
  assert.match(trialReading(right, 3.1).cue, /8 N over.*left/);
  assert.match(trialReading(left, 1.6).cue, /8 N to spare.*left/);
});

test('success connects each reading to a physical consequence', () => {
  const notes = scenarios.map(([id, step, , answers]) =>
    momentumLab(id, step)!.map((trial, i) => trialReading(trial, answers[i]).insight));
  assert.match(notes[0][0], /−1\.20.*−0\.60/);
  assert.match(notes[0][1], /−0\.60.*−0\.20/);
  assert.match(notes[1][0], /−0\.3.*left/);
  assert.match(notes[1][1], /\+0\.4.*right/);
  assert.match(notes[2][0], /18 N.*4 N more/);
  assert.match(notes[2][1], /12 N.*4 N less/);
  assert.match(notes[3][0], /3\.0 m.*10 cm.*308 N/);
  assert.match(notes[3][1], /1\.5 m.*10 cm.*258 N/);
});

test('the first miss keeps the hidden target or submission, not the winning answer', () => {
  const anchors = [
    ['Target: Δp = −1.80 kg m s⁻¹', 'Target: Δp = −0.80 kg m s⁻¹'],
    ['Your Δp: 0.0 kg m s⁻¹', 'Your Δp: 0.0 kg m s⁻¹'],
    ['Target: 0.8 N m clockwise', 'Target: 1.0 N m anticlockwise'],
    ['1.0 m from left. Right limit: 300 N.', '1.0 m from left. Left limit: 250 N.'],
  ];
  for (const [i, [lesson, id]] of scenarios.entries()) {
    const trials = momentumLab(lesson, id)!;
    trials.forEach((t, j) => assert.equal(trialReading(t, t.start).reference, anchors[i][j]));
  }
  const [gates] = momentumLab('collisions', 'method')!;
  assert.equal(trialReading(gates, -0.5).reference, 'Your Δp: −0.5 kg m s⁻¹');
  const [, bridge] = momentumLab('balance', 'two-rules')!;
  assert.equal(trialReading(bridge, 0.7).reference, '0.7 m from left. Left limit: 250 N.');
});

test('Why works from the measured data to the actual dial setting, even after a reveal', () => {
  const calculations = [
    [/1\.20 − 1\.80 = −0\.60.*−0\.60 ÷ 0\.60 = −1\.0 m\/s/, /0\.60 − 0\.80 = −0\.20.*−0\.20 ÷ 0\.40 = −0\.5 m\/s/],
    [/0\.30 − 0\.60 = −0\.3 kg m s⁻¹/, /0\.60 − 0\.20 = \+0\.4 kg m s⁻¹/],
    [/12 × 0\.30.*\(3\.6 \+ 0\.8\) ÷ 0\.20 = 22 N/, /15 × 0\.20.*\(3\.0 − 1\.0\) ÷ 0\.25 = 8 N/],
    [/300 − 60 = 240 N.*240 × 5 ÷ 400 = 3\.0 m from the left/, /250 − 50 = 200 N.*200 × 4 ÷ 320 = 2\.5 m from the right.*4 − 2\.5 = 1\.5 m/],
  ];
  for (const [i, [lesson, id, , answers]] of scenarios.entries()) {
    momentumLab(lesson, id)!.forEach((t, j) => {
      const reveal = trialReading(t, t.start).why;
      assert.match(reveal, calculations[i][j]);
      assert.equal(reveal, trialReading(t, answers[j]).why);
    });
  }
});
