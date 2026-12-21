import test from 'node:test';
import assert from 'node:assert/strict';
import { CLINIC, INITIAL_CLINIC, clinicReducer, impulseOf } from './step-clinic.ts';

test('authored net force pulses integrate to the stated impulses', () => {
  assert.equal(impulseOf(CLINIC.diagnose.pulses[0].points), 2);
  for (const pulse of CLINIC.transfer.pulses) assert.ok(Math.abs(impulseOf(pulse.points) - 1.2) < 1e-12);
  assert.equal(impulseOf([[0, -4], [1, -4]]), -4);
});

test('each wrong selection has its own corrective explanation', () => {
  for (const step of Object.values(CLINIC)) {
    assert.equal(step.options.filter(o => o.correct).length, 1);
    assert.ok(step.options.every(o => o.reason.trim()));
    assert.equal(new Set(step.options.map(o => o.reason)).size, step.options.length);
  }
  assert.equal(CLINIC.diagnose.options.findIndex(o => o.correct), 1);
});

test('a learner must check and repair before trying the second case', () => {
  const update = (kind: 'submit' | 'next' | 'back' | 'reset', state = INITIAL_CLINIC) => clinicReducer(state, { kind });
  const a = update('submit');
  assert.equal(a, INITIAL_CLINIC);
  const wrong = update('submit', clinicReducer(a, {kind: 'choose', index: 0}));
  assert.deepEqual(wrong, {page: 'diagnose', choice: 0, checked: true});
  assert.equal(clinicReducer(wrong, {kind: 'choose', index: 1}), wrong);
  const retry = update('next', wrong);
  assert.equal(retry.page, 'diagnose');
  assert.equal(retry.checked, false);
  assert.equal(retry.choice, 0);
  const diagnosed = update('submit', clinicReducer(retry, {kind: 'choose', index: 1}));
  const repair = update('next', diagnosed);
  assert.deepEqual(repair, {page: 'repair', choice: null, checked: false});
  assert.equal(update('next', repair), repair);
  assert.equal(update('back', repair), INITIAL_CLINIC);
  const fixed = update('submit', clinicReducer(repair, {kind: 'choose', index: 2}));
  const transfer = update('next', fixed);
  assert.deepEqual(transfer, {page: 'transfer', choice: null, checked: false});
  const done = update('next', update('submit', clinicReducer(transfer, {kind: 'choose', index: 1})));
  assert.equal(done.page, 'done');
  assert.equal(update('reset', done), INITIAL_CLINIC);
  assert.equal(update('back', done).page, 'transfer');
});
