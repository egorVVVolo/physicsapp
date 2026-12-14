import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { detourRoute, directRoute, eastPositions, lineDisplacement, routeDistance, routePosition, shortDetour } from '../physics/displacement.ts';
import { checkBuild, solvedFilled } from '../session/build.ts';
import { parseProgress, startState } from '../session/logic.ts';

test('a shared finish introduces displacement before signs and the two averages', () => {
  const lesson = lessons['distance-direction'];
  assert.deepEqual(lesson.story.slice(0, 4).map(screen => screen.id), [
    'harbour-routes', 'endpoint-vector', 'positive-axis', 'compare-averages',
  ]);
  assert.equal(lesson.challenge?.kind, 'challenge');
  const [distance, velocity] = lesson.skillCheck;
  assert.ok(distance.kind === 'build');
  assert.ok(velocity.kind === 'build');
  assert.deepEqual([distance.result.value, velocity.result.value], [18, -1]);
  assert.ok(checkBuild(distance, solvedFilled(distance)).ok);
  assert.ok(checkBuild(velocity, solvedFilled(velocity)).ok);
  assert.equal(checkBuild(velocity, { Finish: 'start', Start: 'finish', Time: 'time' }).ok, false);
});

test('older unfinished saves do not jump into a different task in the revised route', () => {
  const lesson = lessons['distance-direction'];
  const old = { v: 2, lessonId: lesson.id, state: { ...startState, index: 1 }, updatedAt: 1 };
  assert.equal(parseProgress(JSON.stringify(old), lesson), null);
  const current = { ...old, revision: lesson.progressRevision };
  assert.equal(parseProgress(JSON.stringify(current), lesson)?.state.index, 1);
});

test('switching the scanner questions from numeric input to formula building retains progress', () => {
  const lesson = lessons['distance-direction'];
  const progress = {
    v: 2, lessonId: lesson.id, revision: lesson.progressRevision, updatedAt: 1,
    state: {
      ...startState, index: 7,
      picks: { 'yard-distance': '18', 'yard-velocity': '-' },
      outcomes: { 'yard-distance': 'independent' },
    },
  };
  const restored = parseProgress(JSON.stringify(progress), lesson)?.state;
  assert.equal(restored?.index, 7);
  assert.deepEqual(restored?.outcomes, progress.state.outcomes);
  assert.deepEqual(restored?.picks, {});
});

test('the boats share endpoints, and changing the axis only changes the signed component', () => {
  assert.equal(routeDistance(directRoute), 12);
  assert.equal(routeDistance(detourRoute), 20);
  assert.equal(routeDistance(shortDetour), 16);
  assert.deepEqual(routePosition(shortDetour, 0), routePosition(detourRoute, 0));
  assert.deepEqual(routePosition(shortDetour, 16), routePosition(detourRoute, 20));
  assert.deepEqual(routePosition(detourRoute, 4), { east: 0, north: 4 });
  assert.deepEqual(routePosition(detourRoute, 16), { east: 12, north: 4 });
  assert.deepEqual(routePosition(directRoute, 12), routePosition(detourRoute, 20));
  assert.equal(lineDisplacement(eastPositions.start, eastPositions.finish), 12);
  assert.equal(lineDisplacement(eastPositions.start, eastPositions.finish, false), -12);
});

test('the recall trip distinguishes displacement from the full route and the last leg', () => {
  const lesson = lessons['distance-direction'];
  const recall = lesson.story.at(-1);
  assert.ok(recall?.kind === 'choice' && recall.id === 'recall-crossing');
  assert.equal(recall.options.find(option => option.correct)?.label.replaceAll(' ', ' '), '8 m east');
  assert.deepEqual(recall.options.filter(option => !option.correct).map(option => option.label.replaceAll(' ', ' ')), ['22 m east', '7 m west']);
});

test('revision 1 resumes on the same exam question after recall is inserted', () => {
  const lesson = lessons['distance-direction'];
  const old = {
    v: 2, lessonId: lesson.id, revision: 1, updatedAt: 1,
    state: { ...startState, index: 7, outcomes: { 'yard-distance': 'assisted' } },
  };
  const migrated = parseProgress(JSON.stringify(old), lesson)?.state;
  assert.equal(migrated?.index, 8);
  assert.deepEqual(migrated?.outcomes, old.state.outcomes);
});
