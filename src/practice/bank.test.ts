import assert from 'node:assert/strict';
import test from 'node:test';
import { lessons } from '../content/lessons.ts';
import { runOf, startState, type LessonState, type Outcome } from '../session/logic.ts';
import { bankOf, runReviewAnswers } from './bank.ts';
import { dueItems, emptyMemory, mistakeItems, recordAnswers, slipsOfRun } from './memory.ts';

const lesson = lessons['measuring-g'];
const fit = 'measuring-g/fit';
const today = '2026-12-17';

test('finishing a sparse checkpoint cannot turn an unseen question into a review or a lapse', () => {
  const state: LessonState = {
    ...startState, finished: true,
    outcomes: { downward: 'independent', systematic: 'revealed' },
    marks: { fit: [1, 1], downward: [1, 1], systematic: [0, 1] },
  };
  const expected = [
    { key: 'measuring-g/downward', outcome: 'independent' },
    { key: 'measuring-g/systematic', outcome: 'revealed' },
  ];
  for (const marks of [state.marks, undefined]) {
    const saved = { ...state, marks };
    const receipt = structuredClone(runOf(lesson, saved, 123));
    const answers = runReviewAnswers(lesson, saved);
    assert.deepEqual(answers, expected);
    const fresh = recordAnswers(emptyMemory(), answers, [], today);
    const bank = bankOf([lesson.id]);
    assert.deepEqual(mistakeItems(fresh, bank).map(i => i.key), ['measuring-g/systematic']);
    assert.deepEqual(dueItems(fresh, bank, '2026-12-18').map(i => i.key), ['measuring-g/systematic']);

    const prior = recordAnswers(emptyMemory(), [{ key: fit, outcome: 'independent' }], [], '2026-12-16');
    const before = structuredClone(prior.cards[fit]);
    assert.deepEqual(recordAnswers(prior, answers, [], today).cards[fit], before);
    assert.deepEqual(runOf(lesson, saved, 123), receipt);
  }
});

test('wrong picks alone are not answer reveals; partial credit keeps its recorded assistance', () => {
  const state: LessonState = {
    ...startState, finished: true, wrong: { 'stop-at-seven': ['miss'] },
    outcomes: { 'sled-tangent': 'assisted' }, marks: { 'sled-tangent': [1, 2] },
  };
  assert.deepEqual(runReviewAnswers(lessons['position-graph'], state),
    [{ key: 'position-graph/sled-tangent', outcome: 'assisted' }]);
});

test('every bank item needs an actual outcome, with all three recorded outcomes preserved', () => {
  for (const item of bankOf(Object.keys(lessons))) {
    const current = lessons[item.lessonId];
    for (const outcome of ['independent', 'assisted', 'revealed'] as Outcome[]) {
      const state = { ...startState, finished: true, outcomes: { [item.screen.id]: outcome } };
      assert.deepEqual(runReviewAnswers(current, state), [{ key: item.key, outcome }], item.key);
    }
    assert.deepEqual(runReviewAnswers(current, { ...startState, finished: true }), [], item.key);
  }
});

test('an exam-only finish keeps real slips without scheduling unseen questions', () => {
  const lift = lessons['normal-reaction'];
  const state: LessonState = {
    ...startState, finished: true,
    outcomes: { 'passenger.a': 'revealed', 'passenger.b': 'assisted' },
    marks: { 'passenger.a': [0, 1], 'passenger.b': [1, 2] },
    wrong: { 'passenger.a': ['up'], 'passenger.b': ['up'] },
  };
  const answers = runReviewAnswers(lift, state);
  assert.deepEqual(answers, []);
  const before = emptyMemory();
  const after = recordAnswers(before, answers, slipsOfRun(lift, state.wrong, today), today);
  assert.deepEqual(after.cards, {});
  assert.deepEqual(after.slips, [
    { key: 'normal-reaction/passenger.a', mistake: 'K-ACC-DIR', day: today },
    { key: 'normal-reaction/passenger.b', mistake: 'K-SIGN-CONV', day: today },
  ]);
  assert.equal(recordAnswers(after, [], [], today), after, 'nothing observed means no storage write');
});
