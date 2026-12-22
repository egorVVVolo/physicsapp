import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { trialComparison } from '../lesson/motion/compare-trials.ts';
import { itemsOf, next, parseProgress, startState } from './logic.ts';
import { readStillTrial, stillTrialAt } from './still-trial-draft.ts';

for (const [id,step,kind] of [
  ['distance-direction','endpoint-vector','route'],
  ['position-graph','read-slope','slope'],
  ['velocity-graph','turn','areas'],
] as const) {
  const lesson = lessons[id];
  const index = itemsOf(lesson).findIndex(i => i.kind==='screen' && i.screen.id===step);
  const assessment = lesson.skillCheck[0].id;
  const receipt = {outcomes:{[assessment]:'assisted'},wrong:{[assessment]:['first try']},marks:{[assessment]:[0,1]}};
  const serial = (extra: object) => JSON.stringify({v:2,lessonId:id,revision:lesson.progressRevision,updatedAt:10,
    state:{...startState,index,...receipt,...extra}});
  test(id+': reopens every authored prediction and observation only at its matching step',()=>{
    assert.equal(stillTrialAt(id,step),kind);
    for(const [picked] of trialComparison(kind).choices) {
      for(const draft of [{kind,phase:'predict'}, {kind,phase:'predict',picked},
        {kind,phase:'observed',picked,original:false}, {kind,phase:'observed',picked,original:true}]) {
        const state = parseProgress(serial({stillTrial:draft}),lesson)!.state;
        assert.deepEqual(state.stillTrial,draft);assert.deepEqual(state.marks,receipt.marks);
        assert.deepEqual(state.outcomes,receipt.outcomes);assert.deepEqual(state.wrong,receipt.wrong);
        assert.deepEqual(state.picks,{});assert.equal(state.averageRule,undefined);
        const advanced=next(state,lesson,20);
        assert.equal(advanced.index,index+1);assert.equal(advanced.stillTrial,undefined);
        assert.deepEqual(advanced.marks,receipt.marks);
      }
    }
  });
  test(id+': bad or irrelevant comparison never erases a valid lesson or promotes an observation',()=>{
    const [picked] = trialComparison(kind).choices[0];
    const draft={kind,phase:'observed',picked,original:false};
    for(const value of [null, [], 12, 'a', {}, {kind:'speed',phase:'predict'},
      {...draft,picked:'removed-choice'}, {...draft,picked:undefined}, {...draft,original:null}, {...draft,phase:'completed'}]) {
      assert.equal(readStillTrial(value,kind),undefined);
      const state=parseProgress(serial({stillTrial:value}),lesson)!.state;
      assert.equal(state.index,index);assert.equal(state.stillTrial,undefined);
      assert.deepEqual(state.marks,receipt.marks);assert.deepEqual(state.wrong,receipt.wrong);
    }
    for(const body of [{}, {stillTrial:draft,index:index+1}, {stillTrial:draft,finished:true}]) {
      const state=parseProgress(serial(body),lesson)!.state;
      assert.equal(state.stillTrial,undefined);assert.deepEqual(state.marks,receipt.marks);
    }
    for(const other of ['route','slope','areas'] as const) {
      if(other !== kind) assert.equal(readStillTrial(draft, other),undefined);
    }
  });
}
