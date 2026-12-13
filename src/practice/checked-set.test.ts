import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { bankOf, examCardsOf } from './bank.ts';
import { checkedSet, practiceReviewLine, type PracticeResult } from './checked-set.ts';
import { emptyMemory, recordAnswers } from './memory.ts';

const [a, b] = bankOf(['position-graph']);
const exam = examCardsOf(['young'])[0];
const none = (): PracticeResult => ({ outcomes: {}, marks: {}, wrong: {} });

test('opening a set or making unchecked picks produces no evidence and no completion', () => {
  const result = none(); result.wrong[a.key] = ['wrong'];
  const set = checkedSet([a,b], result);
  assert.deepEqual(set.outcomes, []); assert.deepEqual(set.graded, []);
  assert.equal(set.unchecked, 2); assert.equal(set.complete, false); assert.equal(set.marks, null);
  assert.equal(checkedSet([], result).complete, false);
});
test('ending early never promotes an assisted answer or creates a mark for an untouched question', () => {
  const result = none(); result.outcomes[a.key] = 'assisted'; result.marks[a.key] = [1,2]; result.marks[b.key] = [0,2];
  result.outcomes['old/key'] = 'independent';
  const set = checkedSet([a,b], result);
  assert.deepEqual(set.outcomes,['assisted']); assert.deepEqual(set.graded,[a]); assert.deepEqual(set.marks,[1,2]); assert.equal(set.unchecked,1); assert.equal(set.complete,false);
});
test('exam parts count separately; unattempted parts do not add marks, misses, or memory cards', () => {
  const result=none(); const [first,second]=exam.screen.parts;
  result.outcomes[`${exam.key}.${first.id}`]='revealed'; result.marks[`${exam.key}.${first.id}`]=[0,first.marks];
  result.marks[`${exam.key}.${second.id}`]=[0,second.marks];
  const set=checkedSet([exam,b],result);
  assert.deepEqual(set.outcomes,['revealed']); assert.deepEqual(set.graded,[]); assert.deepEqual(set.marks,[0,first.marks]); assert.equal(set.unchecked,exam.screen.parts.length);
});
test('full sets preserve bank order and regular day-credit eligibility', () => {
  const result=none(); result.outcomes[b.key]='revealed'; result.outcomes[a.key]='independent';
  const set=checkedSet([a,b],result);
  assert.deepEqual(set.outcomes,['independent','revealed']); assert.deepEqual(set.graded,[a,b]); assert.equal(set.unchecked,0); assert.equal(set.complete,true);
});
test('a summary distinguishes number of checked questions, exam parts and marked items', () => {
  const result = none();
  const [first, second] = exam.screen.parts;
  result.outcomes[a.key] = 'independent';
  result.outcomes[b.key] = 'revealed';
  result.marks[b.key] = [0, 2];
  result.outcomes[`${exam.key}.${first.id}`] = 'independent';
  result.marks[`${exam.key}.${first.id}`] = [first.marks, first.marks];
  // Even a malformed held draft with a mark for an unanswered part is not evidence.
  result.marks[`${exam.key}.${second.id}`] = [second.marks, second.marks];
  const set = checkedSet([a, b, exam], result);
  assert.equal(set.outcomes.length, 3);
  assert.equal(set.examParts, 1);
  assert.equal(set.marked, 2);
  assert.deepEqual(set.marks, [first.marks, first.marks + 2]);
});
test('next review refers to overdue cards before future cards and never invents a due question', () => {
  const day='2026-12-07'; const older=recordAnswers(emptyMemory(),[{key:a.key,outcome:'revealed'}],[],'2026-11-01');
  const both=recordAnswers(older,[{key:b.key,outcome:'revealed'}],[],day);
  assert.equal(practiceReviewLine(both,[a,b],day), '1 question still due today.');
  assert.equal(practiceReviewLine(both,[b],day), 'Next review: tomorrow');
  assert.equal(practiceReviewLine(emptyMemory(),[a,b],day), 'Nothing else due.');
});
