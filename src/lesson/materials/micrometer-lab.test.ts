import assert from 'node:assert/strict';
import test from 'node:test';
import { gaugeCorrection, gaugeStep, labQuestion, labVerdict, startGauge, type GaugeState } from './micrometer-lab.ts';

const answer = (s: GaugeState, i: number) => gaugeStep(gaugeStep(s, i), 'check');

test('a single reading on B is not a set of repeats; the estimate follows stress, not a change to the wire', () => {
  const b = gaugeStep(startGauge('B'), 'close');
  const cue = labVerdict(answer(b, 1))!.text!;
  assert.doesNotMatch(cue, /repeat|0\.40/);
  assert.match(cue, /empty|closed/i);
  for (const id of ['A', 'B'] as const) {
    const reading = gaugeStep(startGauge(id), 'close');
    const estimate = gaugeStep(answer(reading, labQuestion(reading).correct), 'next');
    const why = labVerdict(answer(estimate, labQuestion(estimate).correct))!.why!;
    assert.match(why, /stress/);
    assert.match(why, /strain/i);
    assert.match(why, /wire is unchanged/i);
  }
});

test('close the empty jaws before choosing; skip, stale and incomplete events do nothing', () => {
  assert.equal(gaugeCorrection('A'), '(0.62 − 0.02) mm = 0.60 mm');
  assert.equal(gaugeCorrection('B'), '(0.38 − (−0.02)) mm = 0.40 mm');
  const opening = startGauge();
  for (const invalid of [0, 'next', 'check', 'replay'] as const) assert.equal(gaugeStep(opening, invalid), opening);
  const closed = gaugeStep(opening, 'close');
  assert.equal(closed.stage, 'diameter');
  assert.equal(labVerdict(closed), null);
  for (const invalid of [-1, 0.1, 3, 'close', 'next', 'check', 'replay'] as const) {
    assert.equal(gaugeStep(closed, invalid), closed);
  }
  const picked = gaugeStep(closed, 1);
  assert.equal(labVerdict(picked), null);
  const miss = gaugeStep(picked, 'check');
  assert.equal(miss.mode, 'miss');
  assert.match(labVerdict(miss)!.text!, /repeat/i);
  assert.ok(!labVerdict(miss)?.why);
  for (const invalid of [0, 2, 'close', 'check', 'replay'] as const) {
    assert.equal(gaugeStep(miss, invalid), miss);
  }
  const retry = gaugeStep(miss, 'next');
  assert.equal(retry.choice, null);
  assert.equal(gaugeStep(retry, 1), retry);
  assert.equal(gaugeStep(retry, 'check'), retry);
  const solved = answer(retry, 0);
  assert.equal(labVerdict(solved)?.title, 'Correct on retry');
  assert.equal(gaugeStep(solved, 1), solved);
  assert.equal(gaugeStep(solved, 'check'), solved);
  const estimate = gaugeStep(solved, 'next');
  assert.equal(estimate.stage, 'modulus');
  assert.equal(estimate.choice, null);
  assert.equal(estimate.firstMiss, null);
  assert.equal(labVerdict(estimate), null);
});

test('both gauges reverse the correction and the estimate; all distractors teach a different error', () => {
  for (const [id, diameter, shift, old, updated] of [
    ['A', '0.60', 'Higher', '187', '200'], ['B', '0.40', 'Lower', '77', '69'],
  ] as const) {
    let step = gaugeStep(startGauge(id), 'close');
    for (const correct of [diameter, shift]) {
      const q = labQuestion(step);
      const cues = new Set<string>();
      const keys = q.options.map((_, i) => i);
      const index = q.options.indexOf(correct);
      assert.notEqual(index, -1);
      const wrong = keys.filter(i => i !== index);
      for (const i of wrong) {
        const missed = answer(step, i);
        const first = labVerdict(missed)!;
        assert.equal(first.tone, 'bad');
        assert.ok(!first.why && !first.text!.includes(correct));
        cues.add(first.text!);
        const revealed = answer(gaugeStep(missed, 'next'), wrong.find(n => n !== i)!);
        assert.equal(revealed.mode, 'shown');
        assert.equal(labVerdict(revealed)?.title, 'Answer shown');
        assert.ok(labVerdict(revealed)?.why);
        assert.notEqual(revealed.choice, index);
        assert.equal(gaugeStep(revealed, 'check'), revealed);
      }
      assert.equal(cues.size, 2);
      const checked = answer(step, index);
      assert.equal(labVerdict(checked)?.title, 'Correct');
      const why = labVerdict(checked)?.why!;
      if (step.stage === 'modulus') assert.ok(why.includes(old) && why.includes(updated));
      if (step.stage === 'diameter') assert.ok(why.includes(diameter));
      step = gaugeStep(checked, 'next');
    }
    if (id === 'A') assert.deepEqual(step, startGauge('B'));
    else {
      assert.equal(step.stage, 'finish');
      assert.deepEqual(gaugeStep(step, 'replay'), startGauge());
    }
  }
});
