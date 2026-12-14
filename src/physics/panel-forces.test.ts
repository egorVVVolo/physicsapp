import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assessPanel, model, parsePanelDraft, type Drawing } from './panel-forces.ts';
import { drawingTheForces as lesson } from '../content/drawing-the-forces.ts';
import { coverButtonLabel, itemsOf, parseProgress, startState } from '../session/logic.ts';

test('an original diagram needs the two separate contacts and off-centre weight; magnitudes are not graded', () => {
  assert.equal(assessPanel(model).correct, true);
  for (const [drawing, cue] of [
    [{ A:model.A }, /every contact/],
    [{...model, G:undefined, M:model.G}, /midpoint/],
    [{...model, A:{kind:'normal',direction:'left'}}, /perpendicular/],
    [{...model, B:{kind:'reaction',direction:'down'}}, /receiver/],
    [{...model, G:{kind:'weight',direction:'up'}}, /Earth/],
    [{...model, M:{kind:'normal',direction:'up'}}, /touches/],
  ] as [Drawing,RegExp][]) {
    const actual=assessPanel(drawing); assert.equal(actual.correct,false); assert.match(actual.feedback,cue);
  }
});
test('unfinished and revealed diagrams survive saved progress without awarding marks', () => {
  const last = itemsOf(lesson).length-1;
  assert.equal(itemsOf(lesson)[last].kind,'screen');
  for(const reveal of [false,true]) {
    const key=lesson.challenge!.id, json=JSON.stringify({v:1,drawing:{G:model.G},checked:true,model:reveal});
    const old = {...startState,index:last,picks:{[key]:json},outcomes:{ice:'independent'},marks:{'ladder-card.a':[1,1]}};
    const loaded=parseProgress(JSON.stringify({v:2,lessonId:lesson.id,revision:lesson.progressRevision,state:old,updatedAt:10}),lesson)!.state;
    assert.deepEqual(loaded,old);
    assert.deepEqual(parsePanelDraft(loaded.picks[key]),{drawing:{G:model.G},checked:true,model:reveal});
  }
  assert.deepEqual(parsePanelDraft('not a draft'),{drawing:{},checked:false,model:false});
  assert.deepEqual(parsePanelDraft('{"v":1,"drawing":{"A":{"kind":"fake","direction":"east"}},"model":true}'),{drawing:{},checked:false,model:false});
});
test('old finished marks, old next-screen indices and existing skill check keys stay intact', () => {
  const oldLength=18; // 13 story screens, skill-check intro, four skill checks
  assert.equal(itemsOf(lesson).length,oldLength+2); // plus sign-cables and the optional sketch
  assert.deepEqual(lesson.skillCheck.map(s=>s.id),['table','pole','ice','ladder-card']);
  for (const [index,finished] of [[8,false],[17,false],[oldLength,true]] as const) {
    const old={...startState,index,finished,picks:{hook:'equal'},outcomes:{'ladder-card.b':'assisted'},marks:{'ladder-card.b':[1,2]}};
    const restored=parseProgress(JSON.stringify({v:2,lessonId:lesson.id,state:old}),lesson);
    assert.deepEqual(restored?.state, { ...old, index: index < 13 ? index : index + 1 });
  }
});

test('the cover does not present an optional saved sketch as the mandatory assessment', () => {
  assert.equal(coverButtonLabel(lesson,0),'Start');
  assert.equal(coverButtonLabel(lesson,lesson.story.length),'Continue · Skill check');
  assert.equal(coverButtonLabel(lesson,itemsOf(lesson).length-1),'Continue · Optional challenge');
});
