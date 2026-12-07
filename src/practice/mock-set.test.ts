import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { bankOf } from './bank.ts';
import { emptyMemory, pickWeighted } from './memory.ts';
import { mockSetPlan, mockSetRow, practiceLessonIds } from './mock-set.ts';

const today = '2026-12-07';

test('a fresh mock advertises its selected questions and one whole exam card, while keeping all restore candidates', () => {
  const done = practiceLessonIds(new Set(['work', 'f-ma', 'velocity-graph', 'retired-lesson']));
  assert.deepEqual(done, ['velocity-graph', 'f-ma', 'work']);
  const bank = bankOf(done);
  const plan = mockSetPlan(done, bank.length);
  assert.deepEqual(mockSetRow(done.length, plan), { open: true, text: '10 questions + 1 exam card' });
  assert.equal(plan.availableCards.length, 3);
  assert.equal(plan.cards, 1);
  assert.deepEqual(pickWeighted(emptyMemory(), bank, today, plan.questions), pickWeighted(emptyMemory(), bank, today, 10));
});

test('three course lessons with no exam card give a question-only mock', () => {
  const done = practiceLessonIds(new Set(['average-speed', 'distance-direction', 'position-graph']));
  const plan = mockSetPlan(done, bankOf(done).length);
  assert.deepEqual(plan, { questions: 10, cards: 0, availableCards: [] });
  assert.deepEqual(mockSetRow(done.length, plan), { open: true, text: '10 questions' });
});

test('a short bank reports its real size without changing the existing three-lesson row gate', () => {
  const done = ['velocity-graph'];
  const plan = mockSetPlan(done, bankOf(done).length);
  assert.equal(plan.questions, 3);
  assert.deepEqual(mockSetRow(1, plan), { open: false, text: 'Opens after 3 lessons (1 of 3)' });
  assert.deepEqual(mockSetRow(3, plan), { open: true, text: '3 questions + 1 exam card' });
  assert.deepEqual(mockSetRow(3, { questions: 1, cards: 0 }), { open: true, text: '1 question' });
  assert.deepEqual(mockSetRow(3, { questions: 0, cards: 1 }), { open: true, text: '1 exam card' });
  assert.deepEqual(mockSetRow(3, mockSetPlan([], 0)), { open: false, text: 'No mock questions available yet' });
});
