import test from 'node:test';
import assert from 'node:assert/strict';
import { workout } from './motion/workout-lesson.ts';
import { lessons } from './lessons.ts';
import { workoutCarts, workoutDrop } from '../physics/motion-workout.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

const legacyIds = ['inspection', 'encoder', 'sled', 'beacon', 'drop-data', 'film'];
const newIds = ['same-speed-or-place', 'cp1-raw-axes', 'cp1-raw-g', 'cp1-trigger'];
const clean = (text: string) => text.replace(/\s/g, ' ');

test('the mixed Workout appends four fresh checks without changing the order or grades of old checks', () => {
  const productionWorkout = lessons['motion-workout'];
  assert.equal(productionWorkout.id, workout.id);
  assert.deepEqual(productionWorkout.skillCheck.map(screen => screen.id), [...legacyIds, ...newIds]);
  for (const [offset, id] of [...legacyIds, ...newIds].entries()) {
    const item = itemsOf(productionWorkout)[2 + offset];
    assert.ok(item.kind === 'screen' && item.screen.id === id);
  }
  assert.equal(workout.minutes, 18);
  const old = { v: 2, lessonId: 'motion-workout', state: {
    ...startState, index: 7, picks: { film: 'Equal vertical accelerations.' }, outcomes: { film: 'independent' },
  } };
  const migrated = parseProgress(JSON.stringify(old), workout);
  assert.equal(migrated?.state.index, 7);
  assert.equal(migrated?.state.outcomes.film, 'independent');
  for (const id of newIds) assert.equal(migrated?.state.outcomes[id], undefined);
  const savedFilm = itemsOf(workout)[7];
  assert.ok(savedFilm.kind === 'screen' && savedFilm.screen.id === 'film');
  const complete = parseProgress(JSON.stringify({ ...old, state: { ...old.state, index: 8, finished: true } }), workout);
  assert.equal(complete?.state.finished, true);
});

test('the cart comparison requests both times before naming the two graph operations', () => {
  const comparison = workout.skillCheck.find(screen => screen.id === 'same-speed-or-place');
  assert.ok(comparison?.kind === 'response');
  assert.match(comparison.prompt, /same point at t = 0.*match speeds.*first time they meet again.*both in seconds.*only these times are marked/);
  assert.doesNotMatch(comparison.prompt, /area|height|cross|3 s|6 s/);
  assert.ok(clean(comparison.why).includes('cross at ' + workoutCarts.equalSpeedTime + ' s'));
  assert.ok(clean(comparison.why).includes('other is when they meet again, ' + workoutCarts.catchPosition + ' m'));
  assert.match(comparison.why, /signed area/);
});

test('raw CP1 asks for correct axes, a fit using every raw reading, and a change to the actual trigger', () => {
  const axes = workout.skillCheck.find(screen => screen.id === 'cp1-raw-axes');
  assert.ok(axes?.kind === 'choice');
  assert.match(axes.prompt, /straight line with gradient g\/2/);
  assert.match(axes.options.find(option => option.correct)?.label ?? '', /height.*vertical.*time squared.*horizontal/i);
  const estimate = workout.skillCheck.find(screen => screen.id === 'cp1-raw-g');
  assert.ok(estimate?.kind === 'response' && 'value' in estimate.answer);
  assert.match(estimate.prompt, /all four raw readings.*best-fit straight line on paper.*two well-separated points.*Only your numerical estimate is marked/);
  assert.equal(estimate.answer.unit, 'm/s²');
  assert.equal(estimate.answer.tolerance, .15);
  assert.ok(Math.abs(estimate.answer.value - workoutDrop.originG) < 1e-12);
  assert.deepEqual(workoutDrop.readings.map(({ time, height }) => [time, height]), [
    [.25, .31], [.35, .60], [.45, .99], [.55, 1.48],
  ]);
  const trigger = workout.skillCheck.find(screen => screen.id === 'cp1-trigger');
  assert.ok(trigger?.kind === 'choice');
  assert.match(clean(trigger.prompt), /30 ms before/);
  assert.match(trigger.options.find(option => option.correct)?.label ?? '', /release/);
  assert.match(trigger.why, /too low/);
});
