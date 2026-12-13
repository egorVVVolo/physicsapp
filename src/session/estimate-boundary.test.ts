import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { estimateOutcome } from './logic.ts';
import { resumeEstimate } from './estimate-resume.ts';

const question = lessons.balance.story.find(s => s.id === 'seesaw');
assert(question?.kind === 'estimate');
const seesaw = question;
const judge = (x: number) => estimateOutcome(x, seesaw.answer, seesaw.tolerance, 'story');

test('decimal slider steps are symmetric at one and exactly two tolerances', () => {
  // 300 × 1.6 ÷ 400 can be represented as 1.2000000000000002 in the model.
  assert.equal(judge(1.1), 'independent');
  assert.equal(judge(1.3), 'independent');
  assert.equal(judge(1.0), 'revealed');
  assert.equal(judge(1.4), 'revealed');
  assert.equal(judge(1.399999), 'assisted');
  assert.equal(judge(1.000001), 'assisted');
  assert.equal(estimateOutcome(1.399999, seesaw.answer, seesaw.tolerance, 'check'), 'revealed');
});

test('previously recorded near misses retain their historical position and grade', () => {
  const prior = { result: 'assisted', guess: 1.4, pendingGrade: false };
  assert.deepEqual(resumeEstimate(seesaw, 1.4, [], 'assisted', judge), prior);
  assert.deepEqual(resumeEstimate(seesaw, undefined, ['1.4'], 'assisted', judge), prior);
  assert.deepEqual(resumeEstimate(seesaw, 1.4, [], 'revealed', judge), { ...prior, result: 'revealed' });
  assert.equal(resumeEstimate(seesaw, 1.5, [], 'assisted', judge).guess, undefined);
  assert.equal(resumeEstimate(seesaw, 1.0, [], 'assisted', judge).guess, undefined);
  assert.equal(resumeEstimate(seesaw, 1.4, [], 'independent', judge).guess, undefined);
});
