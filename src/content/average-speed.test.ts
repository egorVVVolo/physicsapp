import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from './lessons.ts';
import { equalDistanceRun, equalTimeRun, pacePosition } from '../physics/average-speed.ts';
import { responseMissCue } from '../session/measurement.ts';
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

test('the first clock asks for one leg, not the result; later practice removes worked-out options', () => {
  const { story } = lessons['average-speed'];
  const clock = story.find(s => s.id === 'compare-times');
  assert.ok(clock?.kind === 'lab');
  assert.match(clock.body, /18\sm at 3\sm\/s/);
  assert.doesNotMatch(clock.body, /6\ss/);
  const formula = story.find(s => s.id === 'average-rule');
  assert.ok(formula?.kind === 'lab');
  assert.match(formula.body, /stop/);
  const recall = story.find(s => s.id === 'recall-scale-trip');
  assert.ok(recall?.kind === 'choice');
  assert.deepEqual(recall.options.map(o => [o.id, o.label.replaceAll(' ', ' ')]), [
    ['right', '2 m/s'], ['alt0', '3 m/s'], ['alt1', '6 m/s'], ['alt2', '1 m/s'],
  ]);
});

test('photo feedback distinguishes ruler readings and frame counts without giving the answer', () => {
  const [photo, tracker] = lessons['average-speed'].skillCheck;
  assert.ok(photo.kind === 'response');
  assert.equal(responseMissCue(photo, '1.2 m/s'), undefined);
  for (const [value, clue] of [['0.6', /distance/], ['1.6', /zero/], ['2.4', /P to Q/], ['0.8', /three frames/]] as const) {
    const cue = responseMissCue(photo, value + ' m/s') ?? '';
    assert.match(cue, clue);
    assert.doesNotMatch(cue, /1\.2/);
  }
  assert.match(responseMissCue(photo, '0.6 m') ?? '', /unit/);
  assert.ok(tracker.kind === 'response');
  assert.match(tracker.why, /4\ss to 7\ss.*7\ss instead of 10\ss/);
});
