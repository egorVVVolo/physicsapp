import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { itemsOf, next, parseProgress, progressOf, recordPick, runOf, startState, type LessonState } from '../../session/logic.ts';
import { questionIds } from '../../content/types.ts';

test('Power appends exactly one unscored invitation after the last old check', () => {
  const { power } = lessons;
  assert.equal(power.challenge?.id, 'energy-ledger');
  const items = itemsOf(power);
  assert.equal(items.length, 20);
  assert.deepEqual(items.at(-1), { kind: 'screen', screen: power.challenge, phase: 'story' });
  assert.deepEqual(power.skillCheck.flatMap(questionIds), ['car', 'max-eff', 'lift-power', 'crane.a', 'crane.b']);
  assert.deepEqual(items[18], {kind: 'screen', phase: 'check', screen: power.skillCheck.at(-1)});
  const ready: LessonState = {
    ...startState, index: 18, activeMs: 9000,
    outcomes: { car: 'independent', 'max-eff': 'revealed', 'lift-power': 'independent', 'crane.a': 'assisted', 'crane.b': 'independent' },
    marks: { 'crane.a': [1,2], 'crane.b': [1,1] }, wrong: { 'max-eff': ['divide'] },
  };
  const invited = next(ready, power, 100);
  assert.equal(invited.index, 19);
  assert.equal(invited.finished, false);
  const restore = (state: LessonState) => parseProgress(JSON.stringify({ v: 2, lessonId: 'power', state }), power)?.state;
  assert.equal(restore({ ...invited, finished: true })?.finished, true, 'old finished index 19 still complete');
  const saved = restore(recordPick(invited, 'energy-ledger', 'malformed'));
  assert.ok(saved);
  assert.equal(saved.picks['energy-ledger'], 'malformed', 'only the challenge parser handles its draft');
  assert.deepEqual(progressOf(saved, power), progressOf(ready, power));
  assert.equal(next(saved, power, 100).finished, true);
  assert.deepEqual(runOf(power, next(saved, power, 100), 200), runOf(power, ready, 200));
  assert.equal(restore({ ...saved, outcomes: { ...saved.outcomes, 'energy-ledger': 'independent' } }), undefined);
});
