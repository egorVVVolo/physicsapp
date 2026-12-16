import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { FreshItem } from './fresh-bank.ts';
import { freshEntryError, gradeFresh, parseFreshLink, practiceScore, submittedNumber } from './fresh-player.ts';

const question = { screen: { kind: 'response', answer: { value: -2, unit: 'm/s²', tolerance: 0.001 } } } as FreshItem;
const choice = { screen: { kind: 'choice', options: [{ id: 'a', label: 'Slow' }, { id: 'b', label: 'Fast', correct: true }] } } as FreshItem;

test('fresh inputs: invalid format, absent or different units never consume a check', () => {
  for (const value of ['', '2', '2 ', '-', '2..5 m/s²', '2.5 seconds', '4e m/s²', '1e500 m/s²', 'm/s²', '2 × 3 m/s²']) {
    assert.equal(gradeFresh(question, { value }), null, value);
  }
  assert.equal(gradeFresh(question, { value: '−2,001 m/s²' }), true);
  assert.equal(gradeFresh(question, { value: '-1.999 m s⁻²' }), true);
  assert.equal(gradeFresh(question, { value: '2m/s^2' }), false);
  assert.equal(gradeFresh(question, { value: '-20e-1 m/s²' }), true);
  assert.equal(submittedNumber('−2,00 m/s²'), -2);
  assert.equal(gradeFresh(choice, { choice: 'answer' }), null);
  assert.equal(gradeFresh(choice, { choice: 'a' }), false);
  assert.equal(gradeFresh(choice, { choice: 'b' }), true);
});

test('format cues explain the input, not whether the learner has the correct number', () => {
  assert.equal(freshEntryError('−2,001 m/s²', 'm/s²'), undefined);
  assert.equal(freshEntryError('400 m s⁻²', 'm/s²'), undefined);
  assert.equal(freshEntryError('-2', 'm/s²'), 'Add the unit m/s².');
  assert.equal(freshEntryError('4e2', 'm/s²'), 'Add the unit m/s².');
  assert.equal(freshEntryError('4 m', 'm/s²'), 'Use m/s² as the unit.');
  assert.equal(freshEntryError('1e500 m/s²', 'm/s²'), 'Enter one number followed by m/s².');
  assert.equal(freshEntryError('hi', 'm/s²'), 'Enter one number followed by m/s².');
});

test('fresh links never turn a stale result or malformed session into a new start', () => {
  const valid = { courseId: 'mechanics-materials', skillId: 'signed-area', lessonId: 'velocity-graph', from: 'me', count: '2' };
  const id = 'f-7e38-wz3';
  assert.equal(parseFreshLink(valid)?.kind, 'start');
  assert.equal(parseFreshLink({ ...valid, sessionId: id })?.kind, 'resume');
  assert.equal(parseFreshLink({ sessionId: id })?.kind, 'resume');
  assert.equal(parseFreshLink({ resultId: id })?.kind, 'result');
  for (const bad of [{}, { ...valid, count: '1.0' }, { ...valid, from: 'me2' }, { ...valid, skillId: 'bad' },
    { ...valid, skillId: ['signed-area', 'braking-signs'] }, { ...valid, lessonId: 'random' }, { ...valid, courseId: 'bad' },
    { ...valid, sessionId: '' }, { resultId: '../f-id' }, { resultId: id, sessionId: id }, { ...valid, resultId: id }]) {
    assert.equal(parseFreshLink(bad), null);
  }
});

test('Home Fresh links can only reopen one exact session, not a result or new issue', () => {
  const id = 'f-7e38-wz3';
  assert.deepEqual(parseFreshLink({ from: 'home', sessionId: id }), { kind: 'resume', from: 'home', sessionId: id });
  for (const extra of [{ resultId: id }, { count: '1' }, { skillId: 'signed-area' }, { lessonId: 'velocity-graph' },
    { courseId: 'mechanics-materials' }, { sessionId: [id, id] }, { sessionId: '../f-id' }, { from: ['home', 'practice'] }]) {
    assert.equal(parseFreshLink({ from: 'home', sessionId: id, ...extra }), null);
  }
  assert.equal(parseFreshLink({ from: 'home', resultId: id }), null);
  assert.equal(parseFreshLink({ from: 'home', skillId: 'signed-area', courseId: 'mechanics-materials' }), null);
});

test('receipt keeps first-try success distinct and never calls unseen items wrong', () => {
  assert.equal(practiceScore(['independent', 'corrected', 'revealed'], 3), '1 of 3 on your own');
  assert.equal(practiceScore(['assisted', 'incorrect'], 2), '0 of 2 on your own');
  assert.equal(practiceScore(['independent'], 3), '1 of 3 checked');
  assert.equal(practiceScore([], 3), '0 of 3 checked');
});

test('fresh links accept registered skills and their exact source lessons, not another completed topic', () => {
  const valid = { courseId: 'mechanics-materials', from: 'me', count: '3' };
  const pairs = [
    ['average-speed', 'average-speed'], ['average-speed', 'motion-workout'],
    ['braking-signs', 'constant-acceleration'], ['braking-signs', 'velocity-graph'],
    ['signed-area', 'motion-workout'], ['signed-area', 'velocity-graph'],
    ['displacement', 'distance-direction'], ['position-slope', 'position-graph'],
  ];
  for (const [skillId, lessonId] of pairs) {
    const params = { ...valid, skillId, lessonId };
    assert.deepEqual(parseFreshLink(params), {
      kind: 'start', courseId: valid.courseId, skillId, lessonId, from: 'me', expectedCount: 3,
    });
    assert.equal(parseFreshLink({ ...params, sessionId: 'f-7e38-wz3' })?.kind, 'resume');
    assert.equal(parseFreshLink({ courseId: valid.courseId, skillId })?.kind, 'start');
  }
  for (const [skillId, lessonId] of [
    ['displacement', 'position-graph'], ['position-slope', 'motion-workout'],
    ['average-speed', 'velocity-graph'], ['signed-area', 'constant-acceleration'],
    ['position-graph', 'position-graph'], ['__proto__', 'distance-direction'],
  ]) {
    const params = { ...valid, skillId, lessonId };
    assert.equal(parseFreshLink(params), null);
    assert.equal(parseFreshLink({ ...params, sessionId: 'f-7e38-wz3' }), null);
  }
  assert.equal(parseFreshLink({ ...valid, skillId: ['position-slope'] }), null);
});
