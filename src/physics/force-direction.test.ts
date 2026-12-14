import { test } from 'node:test';
import assert from 'node:assert/strict';
import { forceState, demonstration, independent, independentAt, inspectTransfer, parseDirectionDraft, parseSignedNumber } from './force-direction.ts';
import { forceAndAcceleration as lesson } from '../content/force-and-acceleration.ts';
import { coverButtonLabel, itemsOf, parseProgress, startState } from '../session/logic.ts';

const result = { a: '+1.5', v: '−0.75', turn: '2.5' };

test('the same nonzero resultant and acceleration apply before, at and after reversal', () => {
  const cases = [[.5,2,1.25],[1.5,0,2.25],[2.5,-2,1.25]];
  for(const [t,v,x] of cases) assert.deepEqual(forceState(demonstration,t),{a:-2,net:-4,v,x});
});

test('fresh cart starts the opposite way and has different arithmetic', () => {
  assert.deepEqual(forceState(independent,independentAt),{a:1.5,net:6,v:-.75,x:-4.5});
  assert.equal(forceState(independent,2.5).v,0);
  assert.equal(inspectTransfer(result).kind,'success');
  assert.match(inspectTransfer({...result,a:'-1.5'}).text,/leftward cable/);
  assert.match(inspectTransfer({...result,v:'0.75'}).text,/initial velocity/);
  assert.match(inspectTransfer({...result,turn:'2.0'}).text,/cancels?|cancel/);
});

test('editing partial/invalid syntax is not graded as misunderstanding; unicode minus and comma work', () => {
  for(const s of ['','−','0x8','2e4','1,2,3','NaN']) assert.equal(parseSignedNumber(s),undefined,s);
  assert.equal(inspectTransfer({...result,a:'1,5',v:' −0,75 '}).kind,'success');
  assert.equal(inspectTransfer({...result,v:'-'}).kind,'incomplete');
});

test('the extension adds no marks and pre-lab tow and challenge saves reopen at the same task', () => {
  assert.deepEqual(lesson.skillCheck.map(s=>s.id),['rocket','book-graph','puck','tow']);
  const oldFinishedIndex=17;
  const challengeIndex=lesson.story.length+1+lesson.skillCheck.length;
  assert.equal(itemsOf(lesson).length,challengeIndex+1);
  const old={...startState,index:oldFinishedIndex,picks:{hook:'more'},outcomes:{puck:'independent','tow.a':'assisted'},marks:{'tow.a':[1,2]},finished:true};
  const progress=(state:unknown)=>parseProgress(JSON.stringify({v:2,lessonId:lesson.id,state,updatedAt:10}),lesson)?.state;
  assert.deepEqual(progress(old),{...old,index:challengeIndex});
  assert.deepEqual(progress({...old,index:oldFinishedIndex-1,finished:false}),{...old,index:challengeIndex-1,finished:false});
  assert.equal(coverButtonLabel(lesson,challengeIndex-1),'Continue · Skill check');
  assert.equal(coverButtonLabel(lesson,challengeIndex),'Continue · Optional challenge');
  const draft={stage:'check',trial:2,pullHint:true,prediction:'west',entries:{...result,v:'0.75'}};
  const checking={...old,finished:false,picks:{...old.picks,'force-direction':JSON.stringify({...draft,v:1})}};
  const restored=progress(checking);
  assert.deepEqual(restored,{...checking,index:challengeIndex});
  assert.deepEqual(parseDirectionDraft(restored?.picks['force-direction']),draft);
  assert.equal(parseDirectionDraft('{"v":4}').stage,'force');
});

test('a saved resultant or prediction restores the selected control without bypassing a cart stage', () => {
  const restore = (data: object) => parseDirectionDraft(JSON.stringify({ v: 1, entries: {}, ...data }));
  for (const option of [-8, -4, 4, 8]) {
    const d = restore({ stage: 'force', option, prediction: 'east' });
    assert.equal(d.option, option);
    assert.equal(d.prediction, undefined);
  }
  for (const prediction of ['east', 'west', 'stopped']) {
    const d = restore({ stage: 'predict', option: -4, prediction, trial: 2 });
    assert.equal(d.prediction, prediction);
    assert.equal(d.option, undefined);
    assert.equal(d.trial, 0);
  }
  for (const option of [-2, 0, '-4', null, {}]) assert.equal(restore({ stage: 'force', option }).option, undefined);
  assert.equal(restore({ stage: 'predict', prediction: 'north' }).prediction, undefined);
  assert.equal(restore({ stage: 'observe', prediction: 'north' }).stage, 'force');
});

test('overlong or stale transfer answers cannot turn into a correct number after reopening', () => {
  const values = { ...result, v: '-0.75'.padEnd(20, '0') + 's' };
  const draft = { v: 1, stage: 'check', prediction: 'east', entries: values };
  assert.equal(inspectTransfer(values).kind, 'incomplete');
  const reopened = parseDirectionDraft(JSON.stringify(draft));
  assert.equal(reopened.stage, 'transfer');
  assert.equal(inspectTransfer(reopened.entries).kind, 'incomplete');
  assert.equal(inspectTransfer({ ...reopened.entries, v: '−0.75' }).kind, 'success');
  assert.equal(inspectTransfer({ ...result, a: '1.50'.padEnd(21, '0') }).kind, 'incomplete');
});

test('the correction names its quantity even when the pupil cannot see the field colour', () => {
  for (const [key, name] of [['a','acceleration'], ['v','velocity'], ['turn','time']] as const) {
    for (const raw of ['12', '−']) {
      const feedback = inspectTransfer({ ...result, [key]: raw });
      assert.match(feedback.text, new RegExp(name, 'i'));
      assert.doesNotMatch(feedback.text, /1\.5|2\.5|0\.75/);
    }
  }
});
