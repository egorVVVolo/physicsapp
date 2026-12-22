import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { itemsOf, next, parseProgress, startState } from './logic.ts';
import { readAverageRuleDraft } from './average-rule-draft.ts';

const lesson = lessons['average-speed'];
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'average-rule');
const score = { marks: { turn: [0,1] }, outcomes: { turn: 'assisted' }, wrong: { turn: ['mean'] } };
const serial = (extra: object) => JSON.stringify({v:2, lessonId:lesson.id, revision:lesson.progressRevision,
  updatedAt:100, state: {...startState, ...score, index, ...extra}});
test('save only the visible gate stage, actual prediction, bounded snapshot, or observed comparison', () => {
  for (const draft of [{phase:'data'},{phase:'predict'},{phase:'predict',picked:'higher'},
    {phase:'paused',picked:'same',at:4.751},{phase:'paused',picked:'lower',at:12},
    {phase:'result',picked:'higher',original:true},{phase:'result',picked:'lower',original:false}]) {
    const read = parseProgress(serial({averageRule:draft}), lesson);
    assert.deepEqual(read?.state.averageRule, draft);
    assert.deepEqual(read?.state.marks,score.marks);
  }
  for (const invalid of [null, [], 'result', {}, {phase:'result', original:false},
    {phase:'result',picked:'not an option',original:true},{phase:'result',picked:'higher',original:'true'},
    {phase:'paused',picked:'lower',at:-1},{phase:'paused',picked:'higher',at:12.01},{phase:'paused',picked:'lower',at:NaN}]) {
    assert.equal(readAverageRuleDraft(invalid), undefined);
    const rest = parseProgress(serial({averageRule:invalid}),lesson)?.state;
    assert.equal(rest?.averageRule, undefined);
    assert.equal(rest?.index,index); assert.deepEqual(rest?.marks,score.marks);
    assert.deepEqual(rest?.outcomes,score.outcomes); assert.deepEqual(rest?.wrong,score.wrong);
  }
});
test('legacy saves still open, and gate bookmarks never follow another step or a completed run', () => {
  const clean = parseProgress(serial({}),lesson)!.state;
  assert.equal(clean.index,index); assert.ok(!Object.hasOwn(clean,'averageRule'));
  const d = {phase:'result',picked:'higher',original:false} as const;
  const state = parseProgress(serial({averageRule:d}),lesson)!.state;
  const advanced = next(state,lesson,110);
  assert.equal(advanced.index,index+1); assert.ok(!Object.hasOwn(advanced,'averageRule'));
  assert.deepEqual(advanced.marks,score.marks); assert.deepEqual(advanced.picks,{});
  for (const extra of [{index:index+1},{finished:true}]) {
    const s = parseProgress(serial({averageRule:d,...extra}),lesson)!.state;
    assert.ok(!Object.hasOwn(s,'averageRule')); assert.deepEqual(s.marks,score.marks);
  }
  // With no new keys in picks, a pre-bookmark reader can still validate progress.
  assert.deepEqual(state.picks,clean.picks);
});
