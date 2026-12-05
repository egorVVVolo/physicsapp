import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { equalDistanceRun, equalTimeRun, pacePosition } from '../physics/average-speed.ts';
import { parseProgress, startState } from '../session/logic.ts';

test('Average speed opens with a cart prediction and ends with an unfamiliar stop and a separate challenge', () => {
  const lesson = lessons['average-speed'];
  assert.equal(lesson.story[0].id, 'cart-prediction');
  assert.equal(lesson.story[1].id, 'compare-times');
  assert.ok(lesson.story.some(screen => screen.kind === 'spotError'));
  const check = lesson.skillCheck[0];
  assert.ok(check.kind === 'response' && 'value' in check.answer);
  assert.match(check.prompt, /waits for 4\s+s/);
  assert.deepEqual(check.answer, { value: 3, unit: 'm/s', tolerance: 0.001 });
  assert.equal(lesson.challenge?.kind, 'challenge');
});

test('the revised Average speed restarts an unfinished old-version lesson', () => {
  const lesson = lessons['average-speed'];
  const old = { v: 2, lessonId: lesson.id, state: { ...startState, index: 1 }, updatedAt: 1 };
  assert.equal(parseProgress(JSON.stringify(old), lesson), null);
  const current = { ...old, revision: lesson.progressRevision };
  assert.equal(parseProgress(JSON.stringify(current), lesson)?.state.index, 1);
});

test('both carts follow the same clock through their speed changes and stop at the finish', () => {
  assert.equal(pacePosition(equalTimeRun, 4), 12);
  assert.equal(pacePosition(equalDistanceRun, 6), 18);
  assert.equal(pacePosition(equalTimeRun, 8), 36);
  assert.equal(pacePosition(equalDistanceRun, 8), 30);
  assert.equal(pacePosition(equalDistanceRun, 9), 36);
  assert.equal(pacePosition(equalTimeRun, 9), 36);
});
