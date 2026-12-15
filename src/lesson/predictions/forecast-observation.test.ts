import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lessons } from '../../content/lessons.ts';
import { learnerScreen } from '../../content/learner-screen.ts';
import type { PredictScreen } from '../../content/types.ts';
import { itemsOf, recordPick, startState } from '../../session/logic.ts';
import { forecastChoice, forecastObservation } from './forecast-observation.ts';

const hooks = (id: string) => {
  const s = lessons[id].story.find(s=>s.id==='hook' && s.kind==='predict');
  assert.ok(s && s.kind==='predict');
  return learnerScreen(id, s);
};

test('only the two current authored commitments opt into same-checkpoint evidence', () => {
  const matched = Object.values(lessons).flatMap(lesson => lesson.story.flatMap(s =>
    s.kind === 'predict' && forecastObservation(lesson.id, learnerScreen(lesson.id, s)) ? [[lesson.id, s.id]] : []));
  assert.deepEqual(matched.sort(), [['density-upthrust', 'hook'], ['normal-reaction', 'hook']]);
  const trial1 = forecastObservation('density-upthrust', hooks('density-upthrust'));
  const trial2 = forecastObservation('normal-reaction', hooks('normal-reaction'));
  assert.equal(trial1?.kind, 'density');
  assert.equal(trial2?.kind, 'lift');
  assert.equal(trial1.fig, hooks('density-upthrust').fig);
  assert.equal(trial2.fig, hooks('normal-reaction').fig);
  for(const [id, successor] of [['density-upthrust','volume'], ['normal-reaction','at-rest']]) {
    const stage = itemsOf(lessons[id]);
    const n = stage.findIndex(i=>i.kind === 'screen' && i.screen.id==='hook');
    assert.equal(n, 1);
    const next = stage[n+1];
    assert.equal(next.kind, 'screen');
    assert.equal(next.screen.id, successor);
  }
});

test('other stages sharing a diagram do not start a forecast trial', () => {
  const d = hooks('density-upthrust'), n = hooks('normal-reaction');
  assert.equal(forecastObservation('normal-reaction', d), undefined);
  assert.equal(forecastObservation('terminal-velocity', n), undefined);
  assert.equal(forecastObservation('density-upthrust', { ...d, id: 'hook-again' }), undefined);
  assert.equal(forecastObservation('normal-reaction', { ...n, fig: undefined }), undefined);
  assert.ok(d.fig?.kind === 'tank' && n.fig?.kind === 'lift');
  assert.equal(forecastObservation('density-upthrust', { id: 'hook', fig: { ...d.fig, at: 'bottom' } }), undefined);
  assert.equal(forecastObservation('density-upthrust', { id: 'hook', fig: { ...d.fig, drop: true } }), undefined);
  assert.equal(forecastObservation('normal-reaction', { id: 'hook', fig: { ...n.fig, a: 0 } }), undefined);
  assert.equal(forecastObservation('normal-reaction', { id: 'hook', fig: { ...n.fig, motion: { u: 2, text: 'Moving' } } }), undefined);
  assert.equal(forecastObservation('normal-reaction', { id: 'hook', fig: { ...n.fig, reading: 'shown' } }), undefined);
});

test('a known draft choice makes an ungraded snapshot, not an invented grade', () => {
  for (const id of ['density-upthrust','normal-reaction']) {
    const hook: PredictScreen = hooks(id);
    assert.equal(forecastChoice(hook.options, null), undefined);
    assert.equal(forecastChoice(hook.options, 'stale'), undefined);
    for(const option of hook.options) {
      const saved = recordPick({...startState,index:1}, hook.id, option.id);
      assert.deepEqual(forecastChoice(hook.options, saved.picks.hook), {id:option.id,label:option.label});
      assert.deepEqual(saved.picks, {hook:option.id});
      assert.deepEqual([saved.index,saved.outcomes,saved.wrong,saved.marks], [1,{},{},undefined]);
    }
  }
});
