import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { equalDistanceRun, equalTimeRun, pacePosition } from '../physics/average-speed.ts';
import { parseProgress, startState } from '../session/logic.ts';

test('Average speed demonstrates the method before asking learners to order it and use exam data', () => {
  const lesson = lessons['average-speed'];
  assert.deepEqual(lesson.story.slice(0, 4).map(screen => screen.id), [
    'cart-prediction', 'whole-distance', 'compare-times', 'average-rule',
  ]);
  assert.equal(lesson.story[4].kind, 'order');
  assert.equal(lesson.story[5].kind, 'spotError');
  const check = lesson.skillCheck[0];
  assert.ok(check.kind === 'response' && 'value' in check.answer);
  assert.match(check.prompt, /average speed between P and R/);
  assert.equal(check.id, 'photo-speed-si');
  assert.deepEqual(check.answer, { value: 1.2, unit: 'm/s', tolerance: 0.001 });
  assert.match(check.why, /0\.25\s+s/);
  assert.doesNotMatch(check.why, /\d\s*(cm|ms)\b/);
  assert.equal(lesson.challenge?.kind, 'challenge');
});

test('the revised Average speed restarts an unfinished old-version lesson', () => {
  const lesson = lessons['average-speed'];
  const old = { v: 2, lessonId: lesson.id, state: { ...startState, index: 1 }, updatedAt: 1 };
  assert.equal(parseProgress(JSON.stringify(old), lesson), null);
  assert.equal(parseProgress(JSON.stringify({ ...old, revision: 1 }), lesson), null);
  const current = { ...old, revision: lesson.progressRevision };
  assert.equal(parseProgress(JSON.stringify(current), lesson)?.state.index, 1);
});

test('a fresh recall problem comes after the worked method and old exam checkpoints move with the exam', () => {
  const lesson = lessons['average-speed'];
  const recall = lesson.story.at(-1);
  assert.ok(recall?.kind === 'choice' && recall.id === 'recall-scale-trip');
  assert.match(recall.options.find(option => option.correct === true)?.label ?? '', /2\s*m\/s/);
  const old = { v: 2, lessonId: lesson.id, revision: 2, state: { ...startState, index: 8, outcomes: { 'photo-speed-si': 'independent' } }, updatedAt: 1 };
  const migrated = parseProgress(JSON.stringify(old), lesson);
  assert.equal(migrated?.state.index, 9);
  assert.deepEqual(migrated?.state.outcomes, old.state.outcomes);
});

test('both carts follow the same clock through their speed changes and stop at the finish', () => {
  assert.equal(pacePosition(equalTimeRun, 4), 12);
  assert.equal(pacePosition(equalDistanceRun, 6), 18);
  assert.equal(pacePosition(equalTimeRun, 8), 36);
  assert.equal(pacePosition(equalDistanceRun, 8), 30);
  assert.equal(pacePosition(equalDistanceRun, 9), 36);
  assert.equal(pacePosition(equalTimeRun, 9), 36);
});

test('the tracker specifies which parts of the trip are included, not a rolling average', () => {
  const item = lessons['average-speed'].skillCheck.find(check => check.id === 'inspection-window');
  assert.ok(item?.kind === 'response' && 'criterion' in item.answer);
  assert.match(item.prompt, /when the inspection cart is moving/);
  assert.doesNotMatch(item.prompt, /moving average/);
  assert.match(item.answer.criterion, /same distance.*less time/);
});
