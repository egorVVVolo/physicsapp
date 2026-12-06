import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { isGold, levelFinishOf } from './levels.ts';
import { stampOf } from './progress.ts';
import type { Run } from './logic.ts';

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
