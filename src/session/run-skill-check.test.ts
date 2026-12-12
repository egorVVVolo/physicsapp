import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { isGold, levelFinishOf } from './levels.ts';
import { stampOf } from './progress.ts';
import { itemsOf, parseProgress, startState, type Run } from './logic.ts';

const id = 'motion-workout';
const oldIds = ['inspection', 'encoder', 'sled', 'beacon', 'drop-data', 'film'];
const makeRun = (ids: string[]): Run => ({
  at: 0, ms: 0, outcomes: Object.fromEntries(ids.map(id => [id, 'independent'])),
  wrong: {}, prediction: null, feel: null, marks: {},
});

test('legacy Workout retains the original gold stamp and contributes to the level count', () => {
  const legacy = makeRun(oldIds);
  assert.equal(stampOf(id, legacy), 'independent');
  assert.equal(isGold(id, legacy), true);
  const completed = new Set(Object.values(lessons).filter(lesson => lesson.edition === 'motion').map(lesson => lesson.id));
  assert.equal(levelFinishOf(id, completed, new Set(), { [id]: legacy })?.gold, 1);
  legacy.outcomes.inspection = 'assisted';
  assert.equal(stampOf(id, legacy), 'assisted');
  assert.equal(isGold(id, legacy), false);
});

test('modern Workout requires all ten checks when any new grade data is present', () => {
  const allIds = lessons[id].skillCheck.flatMap(questionIds);
  assert.equal(isGold(id, makeRun(allIds)), true);
  for (const partial of [
    makeRun([...oldIds, 'same-speed-or-place']),
    { ...makeRun(oldIds), marks: { 'same-speed-or-place': [1, 2] as [number, number] } },
    { ...makeRun(oldIds), wrong: { 'cp1-raw-axes': ['wrong-option'] } },
    makeRun(oldIds.slice(1)),
  ]) {
    assert.equal(stampOf(id, partial), 'assisted');
    assert.equal(isGold(id, partial), false);
  }
  assert.equal(isGold('f-ma', makeRun(oldIds)), false);
});

test('the retired Workout axes grade counts only for a historical completion', () => {
  const ids = lessons[id].skillCheck.flatMap(questionIds);
  const oldExpanded = makeRun(ids.map(key => key === 'runway-clearance' ? 'cp1-raw-axes' : key));
  assert.equal(stampOf(id, oldExpanded), 'independent');
  assert.equal(isGold(id, oldExpanded), true);
  assert.equal(isGold(id, { ...oldExpanded, outcomes: { ...oldExpanded.outcomes, 'runway-clearance': 'revealed' } }), false);
  assert.equal(isGold(id, { ...oldExpanded, wrong: { 'runway-clearance': ['bad answer'] } }), false);
});

test('an unfinished retired Workout check unlocks the replacement, preserving later evidence', () => {
  const lesson = lessons[id];
  const checkAt = itemsOf(lesson).findIndex(item => item.kind === 'screen' && item.screen.id === 'runway-clearance');
  const save = (finished: boolean) => JSON.stringify({ v: 2, lessonId: id, state: {
    ...startState, index: checkAt + 2, finished,
    outcomes: { 'cp1-raw-axes': 'independent', 'cp1-raw-g': 'independent' },
    picks: { 'cp1-raw-g': '9.75 m/s²' }, wrong: { 'cp1-raw-axes': ['wrong-option'] }, marks: { 'cp1-raw-axes': [1, 1], 'cp1-raw-g': [1, 1] },
  } });
  const result = parseProgress(save(false), lesson)?.state;
  assert.equal(result?.index, checkAt);
  assert.deepEqual(result?.outcomes, { 'cp1-raw-g': 'independent' });
  assert.deepEqual(result?.picks, { 'cp1-raw-g': '9.75 m/s²' });
  assert.deepEqual(result?.wrong, {});
  assert.deepEqual(result?.marks, { 'cp1-raw-g': [1, 1] });
  assert.equal(parseProgress(save(true), lesson)?.state.finished, true);
});

test('three- and four-item acceleration completions keep their stamp; current evidence wins', () => {
  const accelerationId = 'constant-acceleration';
  const original = ['without-time', 'gate', 'assume'];
  const interim = [...original, 'westbound-gate'];
  for (const historic of [original, interim]) {
    assert.equal(stampOf(accelerationId, makeRun(historic)), 'independent');
    assert.equal(isGold(accelerationId, makeRun(historic)), true);
  }
  assert.equal(isGold(accelerationId, makeRun(original.slice(1))), false);
  assert.equal(isGold(accelerationId, { ...makeRun(original), wrong: { 'westbound-gate': ['discard'] } }), false);
  assert.equal(isGold(accelerationId, { ...makeRun(interim), outcomes: { ...makeRun(interim).outcomes, 'scan-displacement': 'revealed' } }), false);
  assert.equal(isGold(accelerationId, makeRun([...interim, 'scan-displacement'])), true);
});

test('historical runs without an outcomes map neither crash Learn nor claim a stamp', () => {
  for (const lessonId of ['average-speed', 'position-graph', 'constant-acceleration', 'motion-workout', 'free-body', 'young']) {
    for (const outcomes of [undefined, null, [], 'invalid']) {
      const legacy = { at: 12345, ms: 123, marks: { old: [1, 2] }, outcomes } as unknown as Run;
      const snapshot = JSON.stringify(legacy);
      assert.equal(stampOf(lessonId, legacy), 'none');
      assert.equal(isGold(lessonId, legacy), false);
      assert.equal(JSON.stringify(legacy), snapshot, 'no repairs written to the historical receipt');
    }
  }
});
