import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { detourRoute, directRoute, eastPositions, lineDisplacement, routeDistance, routePosition } from '../physics/displacement.ts';
import { parseProgress, startState } from '../session/logic.ts';

test('a shared finish introduces displacement before signs and the two averages', () => {
  const lesson = lessons['distance-direction'];
  assert.deepEqual(lesson.story.slice(0, 4).map(screen => screen.id), [
    'harbour-prediction', 'endpoint-vector', 'positive-axis', 'compare-averages',
  ]);
  assert.equal(lesson.challenge?.kind, 'challenge');
  assert.deepEqual(lesson.skillCheck.slice(0, 2).map(screen => screen.kind === 'response' ? screen.answer : null), [
    { value: 18, unit: 'm', tolerance: 0.001 },
    { value: -1, unit: 'm/s', tolerance: 0.001 },
  ]);
});

test('older unfinished saves do not jump into a different task in the revised route', () => {
  const lesson = lessons['distance-direction'];
  const old = { v: 2, lessonId: lesson.id, state: { ...startState, index: 1 }, updatedAt: 1 };
  assert.equal(parseProgress(JSON.stringify(old), lesson), null);
  const current = { ...old, revision: lesson.progressRevision };
  assert.equal(parseProgress(JSON.stringify(current), lesson)?.state.index, 1);
});

test('the boats share endpoints, and changing the axis only changes the signed component', () => {
  assert.equal(routeDistance(directRoute), 12);
  assert.equal(routeDistance(detourRoute), 20);
  assert.deepEqual(routePosition(detourRoute, 4), { east: 0, north: 4 });
  assert.deepEqual(routePosition(detourRoute, 16), { east: 12, north: 4 });
  assert.deepEqual(routePosition(directRoute, 12), routePosition(detourRoute, 20));
  assert.equal(lineDisplacement(eastPositions.start, eastPositions.finish), 12);
  assert.equal(lineDisplacement(eastPositions.start, eastPositions.finish, false), -12);
});
