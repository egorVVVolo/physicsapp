import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  adaptiveVelocityOptions, hintAdaptiveVelocity, restoreAdaptiveVelocity,
  startAdaptiveVelocity, submitAdaptiveVelocity, type VelocityAreaCase,
} from './adaptive-velocity-policy.ts';

const entry = { id: 'entry-rail', expected: { positive: 4, negative: -8, net: -4 } } as const;
const correct = { positive: '+4', negative: '−8', net: '−4' } as const;
const retry = { id: 'retry-shuttle', expected: { positive: 5, negative: -4, net: 1 } } as const;
const roundTrip = (raw: unknown) => JSON.parse(JSON.stringify(raw)) as unknown;

test('a fresh checkpoint can offer an optional harder task only after all three signed values are correct unaided', () => {
  const beginning = Object.freeze(startAdaptiveVelocity(entry));
  assert.deepEqual(adaptiveVelocityOptions(beginning), ['full-lesson']);
  const result = submitAdaptiveVelocity(beginning, entry, correct);

  assert.deepEqual(result, {
    values: { positive: 4, negative: -8, net: -4 },
    state: { v: 1, caseId: entry.id, hintUsed: false, checkpoint: 'ready' },
  });
  assert.deepEqual(adaptiveVelocityOptions(result.state), ['full-lesson', 'harder']);
  // Nothing here can update unrelated progress, marks, elapsed time or review history.
  assert.deepEqual(beginning, { v: 1, caseId: entry.id, hintUsed: false, checkpoint: 'pending' });
});

test('a lucky correct net does not compensate for a wrong sign on either region', () => {
  const state = startAdaptiveVelocity(entry);
  const twoMistakes = submitAdaptiveVelocity(state, entry, { positive: '−4', negative: '+8', net: '−4' });
  assert.equal(twoMistakes.state.reason, 'positive');
  assert.equal(twoMistakes.state.checkpoint, 'support');
  const negative = submitAdaptiveVelocity(state, entry, { ...correct, negative: '8' });
  assert.equal(negative.state.reason, 'negative');
  assert.equal(negative.state.checkpoint, 'support');
  assert.deepEqual(adaptiveVelocityOptions(negative.state), ['full-lesson', 'support']);
});

test('partial reasoning gets specific support rather than credit for an independent checkpoint', () => {
  const state = startAdaptiveVelocity(entry);
  const net = submitAdaptiveVelocity(state, entry, { ...correct, net: '+12' });
  assert.equal(net.state.reason, 'net');
  assert.equal(net.state.checkpoint, 'support');
  assert.equal(submitAdaptiveVelocity(state, entry, { ...correct, negative: '0' }).state.reason, 'negative');
});

test('missing or malformed entries do not spend the attempt, but filled zero is valid evidence', () => {
  const state = startAdaptiveVelocity(entry);
  for (const bad of ['', ' ', '−', '+.', '0x4', 'NaN', 'Infinity', '-4 m', '-4.2.0', '8,0,0']) {
    assert.deepEqual(submitAdaptiveVelocity(state, entry, { ...correct, net: bad }), { state, error: 'net' }, bad);
  }
  assert.deepEqual(submitAdaptiveVelocity(state, entry, { positive: '0', negative: ' ', net: '0' }), { state, error: 'negative' });
  assert.equal(submitAdaptiveVelocity(state, entry, { ...correct, net: '0' }).state.reason, 'net');
  assert.equal(submitAdaptiveVelocity(state, entry, correct).state.checkpoint, 'ready');
});

test('zero net displacement is distinct from a missing attempt; signed decimals are accepted', () => {
  const balanced = { id: 'balanced', expected: { positive: .6, negative: -.6, net: 0 } };
  const entry = { positive: '+0,6', negative: ' −.6 ', net: '0.' };
  const result = submitAdaptiveVelocity(startAdaptiveVelocity(balanced), balanced, entry);
  assert.deepEqual(result.values, balanced.expected);
  assert.equal(result.state.checkpoint, 'ready');
});

test('the tolerance never lets an opposite-signed or zero region through', () => {
  const small = { id: 'small', expected: { positive: .01, negative: -.03, net: -.02 }, tolerance: .05 };
  const state = startAdaptiveVelocity(small);
  assert.equal(submitAdaptiveVelocity(state, small, { positive: '0', negative: '-.03', net: '-.02' }).state.reason, 'positive');
  assert.equal(submitAdaptiveVelocity(state, small, { positive: '.01', negative: '+.01', net: '-.02' }).state.reason, 'negative');
  assert.equal(submitAdaptiveVelocity(state, small, { positive: '.01', negative: '-.03', net: '0' }).state.reason, 'net');
  assert.equal(submitAdaptiveVelocity(state, small, { positive: '.02', negative: '-.04', net: '-.01' }).state.checkpoint, 'ready');
});

test('using a hint preserves the full lesson and routes even a correct attempt to support after reload', () => {
  const hinted = hintAdaptiveVelocity(startAdaptiveVelocity(entry));
  const restored = restoreAdaptiveVelocity(roundTrip(hinted), entry);
  assert.deepEqual(restored, hinted);
  assert.deepEqual(adaptiveVelocityOptions(restored), ['full-lesson']);
  const result = submitAdaptiveVelocity(restored, entry, correct);
  assert.equal(result.state.reason, 'hint');
  assert.deepEqual(adaptiveVelocityOptions(result.state), ['full-lesson', 'support']);
});

test('reload and another submission cannot replace wrong or hinted evidence on the same checkpoint', () => {
  const initial = startAdaptiveVelocity(entry);
  for (const locked of [
    submitAdaptiveVelocity(initial, entry, { ...correct, negative: '8' }).state,
    submitAdaptiveVelocity(hintAdaptiveVelocity(initial), entry, correct).state,
  ]) {
    const restored = restoreAdaptiveVelocity(roundTrip(locked), entry);
    assert.deepEqual(restored, locked);
    assert.strictEqual(submitAdaptiveVelocity(restored, entry, correct).state, restored);
    assert.strictEqual(hintAdaptiveVelocity(restored), restored);
  }
  const ready = submitAdaptiveVelocity(initial, entry, correct).state;
  assert.deepEqual(restoreAdaptiveVelocity(roundTrip(ready), entry), ready);
  assert.strictEqual(submitAdaptiveVelocity(ready, entry, { ...correct, net: '0' }).state, ready);
});

test('support practice is a genuinely separate case; it cannot change the baseline checkpoint', () => {
  const failed = submitAdaptiveVelocity(startAdaptiveVelocity(entry), entry, { ...correct, positive: '3' }).state;
  const inputs = { positive: '5', negative: '−4', net: '+1' };
  const crossCase = submitAdaptiveVelocity(failed, retry, inputs);
  assert.equal(crossCase.error, 'case');
  assert.strictEqual(crossCase.state, failed);
  const separate = submitAdaptiveVelocity(startAdaptiveVelocity(retry), retry, inputs);
  assert.equal(separate.state.checkpoint, 'ready');
  assert.equal(failed.checkpoint, 'support');
  assert.equal(failed.caseId, entry.id);
  assert.deepEqual(restoreAdaptiveVelocity(roundTrip(failed), retry), startAdaptiveVelocity(retry));
});

test('more challenging coordinates can use three distinct fields without an implicit sum rule', () => {
  const application: VelocityAreaCase = { id: 'transfer-two-robots', expected: { positive: 3, negative: -4, net: 7 } };
  const state = startAdaptiveVelocity(application);
  const answer = { positive: '3', negative: '−4', net: '7' };
  assert.equal(submitAdaptiveVelocity(state, application, answer).state.checkpoint, 'ready');
  assert.equal(submitAdaptiveVelocity(state, application, { ...answer, net: '-1' }).state.reason, 'net');
});

test('missing or contradictory saved records do not silently confer a shortcut', () => {
  for (const saved of [null, '{}', {}, { v: 1, caseId: entry.id, checkpoint: 'ready' }]) {
    const restored = restoreAdaptiveVelocity(saved, entry);
    assert.deepEqual(adaptiveVelocityOptions(restored), ['full-lesson']);
  }
  const conflicted = restoreAdaptiveVelocity({ v: 1, caseId: entry.id, checkpoint: 'ready', hintUsed: true }, entry);
  assert.equal(conflicted.checkpoint, 'support');
  assert.deepEqual(adaptiveVelocityOptions(conflicted), ['full-lesson', 'support']);
});
