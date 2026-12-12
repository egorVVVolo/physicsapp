import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collisions } from '../../content/collisions.ts';
import { questionIds } from '../../content/types.ts';
import {
  coverButtonLabel, itemsOf, next, parseProgress, progressOf, recordPick, runOf, startState, type LessonState,
} from '../../session/logic.ts';
import { changeGate, gateResult, parseGate, writeGate, type GateAction } from './gate-draft.ts';

const last: LessonState = {
  ...startState, index: 18, activeMs: 1800, lastAt: 100,
  picks: { hook: 'sizes' }, wrong: { 'release.a': ['plus'] }, marks: { 'release.a': [0, 2], 'release.b': [1, 1] },
  outcomes: { stick: 'independent', 'release.a': 'revealed', 'release.b': 'independent' },
};
const restore = (state: LessonState) => parseProgress(
  JSON.stringify({ v: 2, lessonId: 'collisions', state, updatedAt: 100 }), collisions,
)?.state;

test('the missing gate appends only one optional stop, preserving every historical collision checkpoint', () => {
  const prior = [
    'intro', 'hook', 'stick', 'conserved', 'stick-graph', 'heavier', 'method', 'apart', 'recoil', 'bounce',
    'outside', 'ramp', 'head-on', 'hook-again', 'checkIntro', 'wagons', 'gliders', 'falling', 'release',
  ];
  assert.deepEqual(itemsOf(collisions).map(x => x.kind === 'screen' ? x.screen.id : x.kind), [...prior, 'missing-gate']);
  assert.deepEqual(collisions.story.flatMap(questionIds), ['stick', 'stick-graph', 'recoil', 'bounce', 'ramp', 'head-on', 'hook-again']);
  assert.deepEqual(collisions.skillCheck.flatMap(questionIds), ['wagons', 'gliders', 'falling', 'release.a', 'release.b']);
  assert.deepEqual(questionIds(collisions.challenge!), []);
  for (let index = 0; index <= prior.length; index++) {
    const saved = { ...last, index, finished: index === prior.length };
    assert.deepEqual(restore(saved), saved);
  }
  assert.equal(coverButtonLabel(collisions, 18), 'Continue · Skill check');
  assert.equal(coverButtonLabel(collisions, 19), 'Continue · Optional challenge');
});

test('retry, reveal, solve, explain and take the second run without creating any grade or new memory item', () => {
  const open = next(last, collisions, 100);
  assert.equal(open.index, 19);
  assert.equal(open.finished, false);
  const skipped = next(open, collisions, 150);
  assert.equal(skipped.index, 20);
  assert.equal(skipped.finished, true);
  assert.equal(skipped.activeMs, 1850);
  const paths: GateAction[][] = [
    ['start', {raw: '1.8'}, 'check', 'edit', {raw: '1.20'}, 'check'],
    ['warm', 'timing', 'start', {raw: '0,60'}, 'check', 'reveal', 'compare', 'why', 'back', 'explain',
      {onA: 'left'}, {onB: 'right'}, {strength: 'equal'}, 'reason', 'transfer', {raw: '−0.40'}, 'check',
      'compare', 'explain', {change: 'left'}, 'reason'],
  ];
  for (const actions of paths) {
    let draft = parseGate();
    for (const action of actions) {
      const updated = changeGate(draft, action);
      assert.notEqual(updated, draft);
      const written = recordPick(open, 'missing-gate', writeGate(updated));
      const resumed = restore(written)!;
      assert.deepEqual(resumed, written);
      draft = parseGate(resumed.picks['missing-gate']);
      assert.deepEqual(draft, updated);
      assert.deepEqual(runOf(collisions, resumed, 100), runOf(collisions, last, 100));
      assert.deepEqual(progressOf(resumed, collisions), progressOf(last, collisions));
      const finished = next(resumed, collisions, 150);
      assert.deepEqual(restore(finished), finished);
      assert.deepEqual(runOf(collisions, finished, 150), runOf(collisions, skipped, 150));
    }
    assert.equal(gateResult(draft), draft.run === 'light' ? 'retried' : 'predicted');
  }
});
