import test from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../content/course.ts';
import { MECHANICS_ID } from '../content/courses.ts';
import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { skillCheckScore } from '../session/breakdown.ts';
import { runOf, startState, type Outcome, type Run } from '../session/logic.ts';
import { readyRefs } from '../session/progress.ts';
import { courseEvidence, lastCheckScore, latestMarkedResult } from './lessonEvidence.ts';

const average = lessons['average-speed'];
const averageIds = average.skillCheck.flatMap(questionIds);
const run = (ids: string[], marks: Run['marks'] = {}): Run => ({
  at: 1, ms: 1, prediction: null, feel: null, wrong: {}, marks,
  outcomes: Object.fromEntries(ids.map(id => [id, 'independent' as const])),
});
const scored = (got: number) => run(averageIds, {
  [averageIds[0]]: [got >= 1 ? 1 : 0, 1],
  [averageIds[1]]: [got >= 2 ? 1 : 0, 1],
});
const progress = (finished: string[] = []) => ({
  loaded: true, finished: new Set(finished), registeredFinished: new Set(finished), started: new Set<string>(),
  lastRuns: {} as Record<string, Run | undefined>,
});

test('0% is real; an absent or incomplete last run never becomes 0%', () => {
  for (const got of [0, 1, 2]) {
    const score = lastCheckScore(average, scored(got));
    assert.ok(score);
    assert.deepEqual([score.earned, score.available, score.percent, score.belowFull, score.partial, score.full],
      [got, 2, got * 50, 2 - got, 0, got === 2]);
  }
  assert.equal(lastCheckScore(average, undefined), null);
  assert.equal(lastCheckScore(average, run([])), null);
  assert.equal(lastCheckScore(average, run(averageIds.slice(1))), null);
  assert.equal(lastCheckScore({ ...average, skillCheck: [] }, scored(2)), null);
});

test('Position with two historical questions uses 2/3 = 67%; two wrong fields are not two attempts', () => {
  const legacy = run(['stop-at-seven', 'sled-tangent'], { 'sled-tangent': [1, 2] });
  legacy.wrong['sled-tangent'] = ['line', 'velocity'];
  legacy.marks['other-story-question'] = [0, 7];
  const before = structuredClone(legacy);
  const score = lastCheckScore(lessons['position-graph'], legacy);
  assert.deepEqual(score, {
    earned: 2, available: 3, percent: 67, partial: 1, belowFull: 1, full: false,
    parts: [{ id: 'stop-at-seven', earned: 1, available: 1 }, { id: 'sled-tangent', earned: 1, available: 2 }],
  });
  assert.deepEqual(legacy, before);
  assert.deepEqual(lastCheckScore(lessons['position-graph'], { ...legacy, wrong: {} }), score);
  assert.equal(lastCheckScore(lessons['position-graph'], { ...legacy, wrong: { 'turn-or-cross': ['bad'] } }), null);
});

test('use the recorded denominator and exact sums even when a rounded percent looks full', () => {
  const r = run([], { [averageIds[0]]: [200, 201], [averageIds[1]]: [1, 1] });
  const score = lastCheckScore(average, r);
  assert.ok(score);
  assert.deepEqual([score.percent, score.full, score.partial, score.belowFull], [100, false, 1, 1]);
  assert.equal(lastCheckScore(average, run([], { [averageIds[0]]: [0, Number.MAX_SAFE_INTEGER], [averageIds[1]]: [1, 1] })), null);
});

test('a complete recorded receipt wins even if old outcome buckets are absent', () => {
  const valid = scored(1);
  const old = { ...valid, outcomes: undefined } as unknown as Run;
  assert.deepEqual(lastCheckScore(average, old), lastCheckScore(average, valid));
  delete old.marks[averageIds[0]];
  assert.equal(lastCheckScore(average, old), null);
  const noMarks = { ...run(averageIds), marks: undefined } as unknown as Run;
  assert.equal(lastCheckScore(average, noMarks)?.percent, 100);
});

test('invalid saved pairs are not repaired from a plausible outcome', () => {
  for (const invalid of [[-1, 1], [1, 0], [2, 1], [0.2, 1], [0, 2.3], [0, NaN], [0, Infinity], [1], [1, 1, 1], ['1', 1], {}, null, undefined]) {
    const r = scored(2);
    r.marks[averageIds[0]] = invalid as [number, number];
    assert.equal(lastCheckScore(average, r), null, JSON.stringify(invalid));
  }
  for (const broken of [{}, { outcomes: null }, { outcomes: [] }, { marks: 1 }, { marks: [] }]) {
    assert.equal(lastCheckScore(average, broken as unknown as Run), null);
  }
  const badOutcome = run(averageIds);
  badOutcome.outcomes[averageIds[1]] = 'wrong' as Outcome;
  assert.equal(lastCheckScore(average, badOutcome), null);
});

test('a saved one-mark outcome is enough; a missing multi-mark receipt is ambiguous', () => {
  for (const outcome of ['assisted', 'revealed', 'independent'] as const) {
    const r = run(averageIds);
    r.outcomes[averageIds[1]] = outcome;
    assert.equal(lastCheckScore(average, r)?.earned, outcome === 'independent' ? 2 : 1);
    for (const [lessonId, partId] of [
      ['position-graph', 'sled-tangent'], ['motion-workout', 'same-speed-or-place'],
      ['one-clock', 'tray-transfer'], ['adding-vectors', 'scaled-route'],
      ['velocity-graph', 'greenhouse-cart.displacement'],
    ]) {
      const lesson = lessons[lessonId];
      const check = run(lesson.skillCheck.flatMap(questionIds));
      check.outcomes[partId] = outcome;
      assert.equal(lastCheckScore(lesson, check), null, lessonId);
      check.marks[partId] = [1, 2];
      assert.equal(lastCheckScore(lesson, check)?.partial, 1, lessonId);
    }
  }
});

test('legacy Workout and acceleration do not inherit later questions or count the retired axes twice', () => {
  for (const [id, keys] of [
    ['constant-acceleration', ['without-time', 'gate', 'assume']],
    ['constant-acceleration', ['without-time', 'gate', 'assume', 'westbound-gate']],
    ['motion-workout', ['inspection', 'encoder', 'sled', 'beacon', 'drop-data', 'film']],
  ] as const) {
    const lesson = lessons[id];
    const r = run([...keys]);
    assert.equal(lastCheckScore(lesson, r)?.available, keys.length);
    assert.equal(lastCheckScore(lesson, r)?.percent, 100);
    assert.equal(lastCheckScore(lesson, { ...r, wrong: { [id === 'motion-workout' ? 'same-speed-or-place' : 'scan-displacement']: ['x'] } }), null);
  }
  const workout = lessons['motion-workout'];
  const old = workout.skillCheck.flatMap(questionIds).map(id => id === 'runway-clearance' ? 'cp1-raw-axes' : id);
  const r = run(old, { 'same-speed-or-place': [1, 2] });
  r.outcomes['cp1-raw-axes'] = 'revealed';
  const historical = lastCheckScore(workout, r);
  assert.ok(historical);
  assert.deepEqual([historical.earned, historical.available, historical.belowFull], [9, 11, 2]);
  assert.deepEqual(historical.parts.map(p => p.id), old);
  r.marks['runway-clearance'] = [1, 1];
  const replaced = lastCheckScore(workout, r);
  assert.ok(replaced);
  assert.deepEqual([replaced.earned, replaced.available, replaced.belowFull], [10, 11, 1]);
  assert.equal(replaced.parts.some(p => p.id === 'cp1-raw-axes'), false);
});

test('projection matches lesson-end marks for all 28 current lessons across every zero/full combination and partial marks', () => {
  const double = new Set(['sled-tangent', 'same-speed-or-place', 'scaled-route', 'tray-transfer']);
  let cases = 0;
  for (const { r } of readyRefs) {
    const lesson = lessons[r.id];
    const parts = lesson.skillCheck.flatMap(s => s.kind === 'examCard'
      ? s.parts.map(p => ({ id: s.id + '.' + p.id, worth: p.marks, explicit: true }))
      : [{ id: s.id, worth: double.has(s.id) ? 2 : 1, explicit: lesson.edition === 'motion' }]);
    for (let mask = 0; mask <= 2 ** parts.length; mask++) {
      const partialCase = mask === 2 ** parts.length;
      const outcomes: Run['outcomes'] = {}, marks: Run['marks'] = {};
      let below = 0;
      parts.forEach(({ id, worth, explicit }, index) => {
        const got = partialCase ? worth - 1 : mask & (1 << index) ? worth : 0;
        if (got < worth) below++;
        outcomes[id] = got === worth ? 'independent' : got > 0 ? 'assisted' : 'revealed';
        if (explicit) marks[id] = [got, worth];
      });
      const state = { ...startState, finished: true, outcomes, marks };
      const expected = skillCheckScore(lesson, state);
      const actual = lastCheckScore(lesson, runOf(lesson, state, 123));
      assert.ok(actual, r.id);
      const { earned, available, partial } = actual;
      assert.deepEqual({ earned, available, partial }, expected, r.id);
      assert.equal(actual.belowFull, below);
      assert.equal(actual.parts.length, parts.length);
      cases++;
    }
  }
  assert.equal(readyRefs.length, 28);
  assert.ok(cases >= 1760);
});

test('course totals, locks, lesson order and unlockBy follow the playable map only', () => {
  const empty = progress(['old-lesson', 'future-course']);
  const result = courseEvidence(empty);
  assert.ok(result);
  assert.deepEqual([result.done, result.total], [0, 28]);
  assert.deepEqual(result.levels.map(l => l.total), [10, 4, 4, 4, 2, 4]);
  assert.deepEqual(result.levels.map(l => l.id), course.levels.map(l => l.id));
  assert.deepEqual(result.levels.flatMap(l => l.lessons.map(r => r.id)), readyRefs.map(x => x.r.id));
  assert.equal(result.levels[0].lessons[0].status, 'not-started');
  assert.equal(result.levels[1].lessons[0].status, 'locked');
  assert.equal(result.levels[1].unlockBy, 'Motion');
  const motionDone = progress(result.levels[0].lessons.map(l => l.id));
  const next = courseEvidence(motionDone)!;
  assert.equal(next.levels[1].unlockBy, null);
  assert.equal(next.levels[1].lessons[0].status, 'not-started');
  assert.equal(next.levels[2].unlockBy, 'Forces');
  const all = courseEvidence(progress(readyRefs.map(x => x.r.id)))!;
  assert.equal(all.done, 28);
  assert.ok(all.levels.every(l => l.unlockBy === null && l.done === l.total));
  assert.equal(courseEvidence({ ...empty, loaded: false }), null);
  assert.equal(courseEvidence(empty, 'waves-electricity'), null);
  assert.equal(courseEvidence(empty, 'Mechanics and Materials'), null);
  assert.deepEqual(courseEvidence(empty, MECHANICS_ID), result);
});

test('no grade for a draft; a retry keeps the last completion, not later practice data', () => {
  const state = progress([average.id, 'distance-direction']);
  state.started = new Set([average.id, 'position-graph', 'free-body']);
  state.lastRuns[average.id] = scored(1);
  state.lastRuns['position-graph'] = run(['stop-at-seven', 'sled-tangent'], { 'sled-tangent': [2, 2] });
  state.registeredFinished.delete('distance-direction'); // finished saved screen, no registered completion
  const before = structuredClone(state);
  const result = courseEvidence(state)!;
  const [first, second, third] = result.levels[0].lessons;
  assert.deepEqual([first.status, first.registered, first.retrying, first.score?.percent], ['completed', true, true, 50]);
  assert.deepEqual([second.status, second.registered, second.score], ['completed', false, null]);
  assert.deepEqual([third.status, third.score], ['in-progress', null]);
  assert.equal(result.levels[1].lessons[0].status, 'in-progress');
  assert.equal(result.levels[1].unlockBy, null);
  const withPractice = { ...state, memory: { cards: { 'average-speed/photo-speed-si': { last: 'revealed' } } } };
  assert.deepEqual(courseEvidence(withPractice), result);
  assert.deepEqual(state, before);
});

test('distinguish a self-assessed final answer from an automatically graded two-field task', () => {
  const done = progress(['average-speed', 'position-graph']);
  done.lastRuns['average-speed'] = scored(2);
  done.lastRuns['position-graph'] = run(['stop-at-seven', 'sled-tangent'], { 'sled-tangent': [2, 2] });
  const result = courseEvidence(done)!;
  const [speed, , position] = result.levels[0].lessons;
  assert.equal(speed.hasSelfAssessment, true);
  assert.equal(speed.score?.earned, 2);
  assert.equal(position.hasSelfAssessment, false);
});

test('latest result uses the newest complete readable mark in the displayed course', () => {
  const state = progress(['average-speed', 'position-graph', 'velocity-graph']);
  const graded = { ...scored(0), at: 10 };
  const partial = { ...run(['stop-at-seven', 'sled-tangent'], { 'sled-tangent': [1, 2] }), at: 20 };
  const unscored = { ...run([]), at: 30 };
  state.lastRuns = { 'average-speed': graded, 'position-graph': partial, 'velocity-graph': unscored,
    'foreign-lesson': { ...graded, at: 100 } };
  const result = () => latestMarkedResult(courseEvidence(state)?.levels ?? [], state.lastRuns);
  assert.deepEqual(result(), { levelId: 'motion', lessonId: 'position-graph', title: 'Reading a position graph',
    earned: 2, available: 3, at: 20 });

  state.finished.delete('position-graph');
  state.started.add('position-graph');
  assert.equal(result()?.earned, 0, 'genuine zero is a result, an unfinished retry-only row is not');
  assert.equal(result()?.lessonId, 'average-speed');
  state.finished.delete('average-speed');
  assert.equal(result(), null, 'a newer saved checkpoint must not become a mark');
  assert.equal(latestMarkedResult(courseEvidence(state, 'foreign-course')?.levels ?? [], state.lastRuns), null);
  assert.equal(latestMarkedResult(courseEvidence(progress())?.levels ?? [], {}), null);
});
