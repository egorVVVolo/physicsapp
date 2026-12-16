import test from 'node:test';
import assert from 'node:assert/strict';
import { anotherSeat } from '../../content/motion/modelling.ts';
import { motionResponseDisplay } from '../../content/motion/response-display.ts';
import { checkedOvertakeEvidence, restoredOvertakeEvidence } from './overtake-review.ts';

const raw = anotherSeat.skillCheck.find(screen => screen.id === 'overtake');
assert.ok(raw?.kind === 'response');
const screen = motionResponseDisplay(anotherSeat.id, raw);

test('the display trait belongs only to the same numerical pass, including its salted Practice copy', () => {
  const snapshot = JSON.stringify(raw);
  assert.deepEqual(screen, { ...raw, workedExperiment: 'overtake' });
  assert.equal(screen.answer, raw.answer);
  const salted = { ...raw, id: 'overtake|2026-12-16' };
  assert.deepEqual(motionResponseDisplay(anotherSeat.id, salted), { ...screen, id: salted.id });
  assert.equal(motionResponseDisplay('constant-acceleration', raw), raw);
  const otherId = { ...raw, id: 'overtake-new' };
  assert.equal(motionResponseDisplay(anotherSeat.id, otherId), otherId);
  const written = { ...raw, answer: { criterion: 'A written criterion.' } };
  assert.equal(motionResponseDisplay(anotherSeat.id, written), written);
  const differentPass = { ...raw, answer: { unit: 's', value: 4, tolerance: 0.001 } };
  assert.equal(motionResponseDisplay(anotherSeat.id, differentPass), differentPass);
  assert.equal(JSON.stringify(raw), snapshot);
});

test('accept a real authored correct time as the aligned scene, not a fictional miss', () => {
  for (const entry of ['6 s', '6.0005 s', '5,9995 s', '6e0 s']) {
    assert.deepEqual(checkedOvertakeEvidence(screen, 'independent', entry), {});
    assert.deepEqual(checkedOvertakeEvidence(screen, 'assisted', entry), {});
    assert.equal(checkedOvertakeEvidence(screen, 'revealed', entry), undefined);
  }
  assert.equal(checkedOvertakeEvidence(screen, 'independent', '4 s'), undefined);
  assert.equal(checkedOvertakeEvidence(screen, undefined, '6 s'), undefined);
  assert.equal(checkedOvertakeEvidence(raw, 'revealed', '4 s'), undefined);
});

test('only bounded checked seconds may place the learner’s own snapshot', () => {
  for (const [entry, submittedSeconds] of [['0 s', 0], ['3 s', 3], ['4 s', 4], ['4,25 s', 4.25],
    [' 10 s ', 10], ['12 s', 12], ['5.998 s', 5.998], ['6.002 s', 6.002]] as const) {
    assert.deepEqual(checkedOvertakeEvidence(screen, 'revealed', entry), { submittedSeconds });
  }
  for (const bad of [undefined, '', '4', '4 s²', '4 ms', '4 kg', '−1 s', '12.01 s',
    '1e309 s', '1e100 s', 'NaN s', '4 2 s', '4 seconds']) {
    assert.equal(checkedOvertakeEvidence(screen, 'revealed', bad), undefined, bad);
  }
});

test('restored misses use the logged checked value, never a conflicting or absent draft', () => {
  assert.deepEqual(restoredOvertakeEvidence(screen, 'revealed', '10 s', '4,25 s'), { submittedSeconds: 4.25 });
  assert.deepEqual(restoredOvertakeEvidence(screen, 'revealed', '', '0 s'), { submittedSeconds: 0 });
  assert.equal(restoredOvertakeEvidence(screen, 'revealed', '4 s'), undefined);
  assert.equal(restoredOvertakeEvidence(screen, 'revealed', '4 s', '4 kg'), undefined);
  assert.equal(restoredOvertakeEvidence(screen, 'revealed', '4 s', '6 s'), undefined);
  assert.equal(restoredOvertakeEvidence(screen, undefined, '4 s', '10 s'), undefined);
  assert.deepEqual(restoredOvertakeEvidence(screen, 'independent', '6 s', '4 s'), {});
  assert.equal(restoredOvertakeEvidence(screen, 'independent', '4 s', '6 s'), undefined);
  assert.equal(restoredOvertakeEvidence(screen, 'independent', '', '6 s'), undefined);
});
