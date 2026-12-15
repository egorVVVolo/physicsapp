import test from 'node:test';
import assert from 'node:assert/strict';
import { motionResponseDisplay } from './motion/response-display.ts';
import { workout } from './motion/workout-lesson.ts';
import { lessons } from './lessons.ts';
import { inspectionClock, workoutCarts, workoutDrop } from '../physics/motion-workout.ts';
import { responseMissCue } from '../session/measurement.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';

const legacyIds = ['inspection', 'encoder', 'sled', 'beacon', 'drop-data', 'film'];
const newIds = ['same-speed-or-place', 'runway-clearance', 'cp1-raw-g', 'cp1-trigger'];
const clean = (text: string) => text.replace(/\s/g, ' ');

test('the inspection clock allocates real elapsed time to each leg, including the stop', () => {
  const task = workout.skillCheck[0];
  assert.ok(task.kind === 'response' && 'value' in task.answer);
  const { legs, elapsed, distance } = inspectionClock;
  assert.equal(legs[0].start, 0);
  assert.equal(legs.at(-1)?.end, elapsed);
  for (const [i, leg] of legs.entries()) {
    if (i) assert.equal(leg.start, legs[i - 1].end);
    const span = (leg.end - leg.start) + ' s';
    const label = leg.metres ? leg.metres + ' m in ' + span : 'waits ' + span;
    assert.ok(clean(task.prompt).includes(label), label);
  }
  assert.equal(elapsed, 150);
  assert.equal(distance, 600);
  assert.equal(distance / elapsed, task.answer.value);
});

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

test('a projectile clearance is a fresh calculation at a horizontal checkpoint, not a landing-time problem', () => {
  const clearance = workout.skillCheck.find(screen => screen.id === 'runway-clearance');
  assert.ok(clearance?.kind === 'response' && 'value' in clearance.answer);
  assert.match(clearance.prompt, /8 m\/s.*25 m above.*3 m wall.*16 m ahead/);
  assert.doesNotMatch(clearance.prompt, /2\.38|after 2 s|starts at zero/);
  assert.ok(Math.abs(clearance.answer.value - 2.38) < 1e-12);
  assert.equal(clearance.answer.unit, 'm');
  assert.match(clean(clearance.why), /16 ÷ 8 = 2 s.*19\.62 m.*2\.38 m/);
  assert.ok(!workout.skillCheck.some(screen => screen.id === 'cp1-raw-axes'));
});

test('wall clearance separates the two height references without revealing a worked answer in the check', () => {
  const q = lessons['motion-workout'].skillCheck.find(s => s.id === 'runway-clearance');
  assert.ok(q?.kind === 'response');
  assert.equal(q.evidence, 'runway-side-view');
  assert.match(q.feedback ?? '', /wall top/i);
  for (const [raw, message] of [
    ['19.62 m', /drop from release/], ['5,38 m', /height above the floor/],
    ['2 m', /travel time/], ['2 s', /requested unit: m/],
  ] as const) {
    const cue = responseMissCue(q, raw) ?? '';
    assert.match(cue, message);
    assert.doesNotMatch(cue, /2[.,]38|5[.,]38|19[.,]62/);
  }
  assert.equal(responseMissCue(q, '13 m'), q.hint);
  assert.equal(responseMissCue(q, '2.38 m'), undefined);
  assert.match(clean(q.why), /2 s.*19\.62 m.*Height above floor:.*5\.38 m.*Gap above wall:.*2\.38 m/);
});

test('film self-assessment checks the horizontal explanation in both inertial frames', () => {
  const film = workout.skillCheck.find(screen => screen.id === 'film');
  assert.ok(film?.kind === 'response' && 'criterion' in film.answer);
  assert.match(clean(film.prompt), /rolls straight at constant speed.*released without a push.*trolley camera.*ground camera/);
  assert.match(film.prompt, /Ignore drag/);
  assert.match(clean(film.answer.criterion), /zero horizontal velocity relative to the trolley.*keeps its horizontal velocity while falling relative to the ground/);
  assert.doesNotMatch(film.answer.criterion, /gravity|acceleration/);
  assert.match(clean(film.why), /shares the trolley’s horizontal velocity.*no horizontal motion.*keeps its horizontal velocity while gravity accelerates it downwards/);
});

test('the two supplied drop points estimate g for release from rest without changing the existing answer', () => {
  const drop = workout.skillCheck.find(screen => screen.id === 'drop-data');
  assert.ok(drop?.kind === 'response' && 'value' in drop.answer);
  assert.match(clean(drop.prompt), /released from rest.*0\.05 s², 0\.246 m.*0\.25 s², 1\.226 m/);
  assert.equal(drop.answer.unit, 'm/s²');
  assert.equal(drop.answer.tolerance, .001);
  assert.ok(Math.abs(drop.answer.value - 9.8) < 1e-12);
  assert.match(clean(drop.why), /h = ½gt².*4\.9 m\/s².*9\.8 m\/s²/);
});

test('raw CP1 asks for a fit using every raw reading and a change to the actual trigger', () => {
  const estimate = workout.skillCheck.find(screen => screen.id === 'cp1-raw-g');
  assert.ok(estimate?.kind === 'response' && 'value' in estimate.answer);
  assert.match(clean(estimate.prompt), /released from rest/i);
  assert.match(estimate.prompt, /all four raw readings.*best-fit straight line on paper.*two well-separated points.*Only your numerical estimate is marked/);
  assert.equal(estimate.answer.unit, 'm/s²');
  assert.equal(estimate.answer.tolerance, .15);
  assert.ok(Math.abs(estimate.answer.value - workoutDrop.originG) < 1e-12);
  assert.deepEqual(workoutDrop.readings.map(({ time, height }) => [time, height]), [
    [.25, .31], [.35, .60], [.45, .99], [.55, 1.48],
  ]);
  const trigger = workout.skillCheck.find(screen => screen.id === 'cp1-trigger');
  assert.ok(trigger?.kind === 'choice');
  assert.equal(trigger.evidence, 'drop-frames');
  assert.doesNotMatch(clean(trigger.prompt), /30 ms|starts?.*(?:early|before)/i);
  assert.match(trigger.options.find(option => option.correct)?.label ?? '', /release/);
  assert.match(trigger.why, /too low/);
});

test('Workout diagnoses common graph, equation and fit mistakes without revealing the result', () => {
  for (const [id, raw, expected, answer] of [
    ['encoder', '6 m', /final speed.*area/i, /\b16\b/],
    ['encoder', '1 m', /gradient.*acceleration/i, /\b16\b/],
    ['sled', '4 m/s²', /2aΔx/, /\b2\s*m\/s²/],
    ['beacon','10 m', /magnitude.*west.*negative/i, /−10/],
    ['beacon','-17.32 m', /north.*east–west/i, /−10/],
    ['beacon','-17.3 m', /north.*east–west/i, /−10/],
    ['drop-data','4.9 m/s²', /gradient.*half/i, /\b9[.,]8\b/],
    ['cp1-raw-g', '4.9 m/s²', /gradient.*represent/i, /\b9[.,]8\b/],
    ['cp1-raw-g', '7.8 m/s²', /horizontal axis.*time squared/i, /\b9[.,]8\b/],
  ] as const) {
    const question = workout.skillCheck.find(s => s.id === id);
    assert.ok(question?.kind === 'response');
    const cue = responseMissCue(question, raw) ?? '';
    assert.match(cue, expected);
    assert.doesNotMatch(cue, answer);
  }
  const estimate = workout.skillCheck.find(s => s.id === 'cp1-raw-g');
  assert.ok(estimate?.kind === 'response');
  assert.equal(responseMissCue(estimate, '9.75 m/s²'), undefined, 'a reasonable hand fit still earns credit');
  assert.doesNotMatch(estimate.feedback ?? '', /you (plotted|used|fit)|all four/i);
  assert.match(responseMissCue(estimate, '4.9 m/s') ?? '', /requested unit: m\/s²/);
});

test('the trip distinguishes ignoring the wait, averaging unequal legs and using only the first leg', () => {
  const raw = workout.skillCheck[0];
  assert.ok(raw.kind === 'response');
  const task = motionResponseDisplay(workout.id, { ...raw, id: raw.id + '|Monday' });
  assert.equal(raw.missCues, undefined);
  assert.equal(task.answer, raw.answer);
  assert.equal(task.id, 'inspection|Monday');
  assert.match(responseMissCue(task, '5 m/s') ?? '', /equal time|different times/);
  assert.match(responseMissCue(task, '5.45 m/s') ?? '', /stop|wait/);
  assert.match(responseMissCue(task, '6 m/s') ?? '', /first leg/);
  assert.equal(responseMissCue(task, '4 m/s'), undefined);
  assert.equal(responseMissCue(task, '5 m'), 'Use the requested unit: m/s.');
  assert.equal(responseMissCue(task, '12 m/s'), task.hint);
  assert.match(task.feedback ?? '', /clock/);
});
