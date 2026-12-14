import assert from 'node:assert/strict';
import test from 'node:test';
import type { EstimateScreen, OrderScreen } from '../content/types.ts';
import { lessons } from '../content/lessons.ts';
import { estimateOutcome, itemsOf, parseProgress, startState } from './logic.ts';
import { isCheckedEstimate, resumeEstimate } from './estimate-resume.ts';
import { resumeOrder } from './order.ts';

const lesson = lessons['f-ma'];
const order = lesson.story.find(s => s.id === 'slack') as OrderScreen;
const estimate = lesson.story.find(s => s.id === 'double') as EstimateScreen;
const right = order.steps.map(s => s.id);
const wrong = [right[0], right[2], right[1], right[3]];
const grade = (guess: number) => estimateOutcome(guess, estimate.answer, estimate.tolerance, 'story');

test('a checked Order restores the exact retry prefix and does not erase the first miss', () => {
  const resumed = resumeOrder(order, wrong, [right[2]], undefined, 2);
  assert.deepEqual(resumed, { rows: wrong, status: 'retry', misses: 1, wrongFrom: 1, pendingGrade: false });
  const legacy = resumeOrder(order, undefined, [right[2]], undefined, 2);
  assert.deepEqual(legacy, { rows: [null, null, null, null], status: 'retry', misses: 1, wrongFrom: -1, pendingGrade: false });
  assert.equal(resumeOrder(order, right, [right[2]], undefined, 2).wrongFrom, -1, 'a stale correct order is not restored as a miss');
});

test('repeated checked misses count, invalid IDs do not, and an exhausted history locks without adding a new attempt', () => {
  const repeated = [right[2], 'unrelated', right[2]];
  assert.deepEqual(resumeOrder(order, wrong, repeated, undefined, 2), {
    rows: wrong, status: 'revealed', misses: 2, wrongFrom: 1, pendingGrade: true,
  });
  assert.deepEqual(resumeOrder(order, undefined, [right[2]], undefined, 1), {
    rows: right, status: 'revealed', misses: 1, wrongFrom: 0, pendingGrade: true,
  });
  assert.deepEqual(resumeOrder(order, undefined, ['unrelated'], 'revealed', 1), {
    rows: right, status: 'revealed', misses: 0, wrongFrom: 0, pendingGrade: false,
  });
});

test('a saved correct Order stays locked even if a legacy save has no checked rows', () => {
  for (const outcome of ['assisted', 'independent'] as const) {
    const r = resumeOrder(order, undefined, [right[2]], outcome, 2);
    assert.equal(r.status, 'right');
    assert.deepEqual(r.rows, right);
    assert.equal(r.pendingGrade, false);
  }
});

test('checked estimates restore their real ruler position and never reuse a false legacy guess', () => {
  assert.deepEqual(resumeEstimate(estimate, 5, [], 'independent', grade), { result: 'independent', guess: 5, pendingGrade: false });
  assert.deepEqual(resumeEstimate(estimate, undefined, ['0'], 'independent', grade), { result: 'independent', guess: undefined, pendingGrade: false });
  assert.deepEqual(resumeEstimate(estimate, 8, [], 'independent', grade), { result: 'independent', guess: undefined, pendingGrade: false });
  assert.deepEqual(resumeEstimate(estimate, undefined, ['out of range', '5', '5.4', '0'], 'assisted', grade), { result: 'assisted', guess: 5.4, pendingGrade: false });
});

test('an interrupted legacy estimate resumes locked; a bare checked-looking value cannot silently submit', () => {
  assert.deepEqual(resumeEstimate(estimate, undefined, ['0', '8'], undefined, grade), { result: 'revealed', guess: 0, pendingGrade: true });
  assert.deepEqual(resumeEstimate(estimate, 5, [], undefined, grade), { result: undefined, guess: undefined, pendingGrade: false });
  assert.deepEqual(resumeEstimate(estimate, undefined, ['0', '5.4'], 'assisted', grade), { result: 'assisted', guess: undefined, pendingGrade: false });
});

test('checked estimate payloads use the actual slider grid and rounded keyboard endpoints', () => {
  for (const value of [0, 0.3, 5.4, 8]) assert.equal(isCheckedEstimate(estimate, value), true);
  for (const value of [-0.01, 5.025, 8.001, Infinity, NaN, '5.4']) assert.equal(isCheckedEstimate(estimate, value), false);
  const skew = { ...estimate, scale: { ...estimate.scale, min: 0.1000004, max: 1.8500004, step: 0.2 } };
  // Pointer rounds from zero; keyboard can also move along a grid from either clamped endpoint.
  for (const value of [0.1, 0.3, 0.4, 1.65, 1.85]) assert.equal(isCheckedEstimate(skew, value), true);
  for (const value of [0.09, 0.11, 0.31, 1.84, 1.86]) assert.equal(isCheckedEstimate(skew, value), false);
  assert.deepEqual(resumeEstimate(estimate, 5.025, [], 'independent', grade), { result: 'independent', guess: undefined, pendingGrade: false });
  assert.deepEqual(resumeEstimate(estimate, undefined, ['0.041'], undefined, grade), { result: undefined, guess: undefined, pendingGrade: false });
});

test('invalid checked payloads are stripped without resetting progress or scores', () => {
  const state = { ...startState, index: itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === estimate.id),
    outcomes: { slack: 'assisted', double: 'independent' }, wrong: { slack: [right[2]] },
    orderChecks: { slack: right, double: wrong, legacy: right }, estimateChecks: { double: 5, slack: 999 }, };
  const reload = (raw: object) => parseProgress(JSON.stringify({ v: 2, lessonId: 'f-ma', revision: lesson.progressRevision, state: raw }), lesson)?.state;
  const resumed = reload(state)!;
  assert.deepEqual(resumed.orderChecks, { slack: right });
  assert.deepEqual(resumed.estimateChecks, { double: 5 });
  const damaged = reload({ ...state, orderChecks: { slack: [right[0], right[0], right[2], right[3]] }, estimateChecks: { double: 5.025 } })!;
  assert.equal(damaged.orderChecks, undefined);
  assert.equal(damaged.estimateChecks, undefined);
  assert.deepEqual(damaged.outcomes, state.outcomes);
  assert.equal(damaged.index, state.index);
});
