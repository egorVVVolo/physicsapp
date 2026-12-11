import { test } from 'node:test';
import assert from 'node:assert/strict';
import { course } from '../content/course.ts';
import { lessons } from '../content/lessons.ts';
import { entriesOf } from '../session/breakdown.ts';
import { emptyMemory, recordAnswers } from '../practice/memory.ts';
import { motionTransfer } from '../practice/motion-transfer.ts';
import { skillTrail, firstSkill, trails, evidenceNote } from './skillTrail.ts';
import type { Outcome, Run } from '../session/logic.ts';

test('every named trail anchor is an actual graded question or part in the named section', () => {
  for (const l of course.levels) {
    assert.ok(trails[l.id].length >= 2);
    for(const s of trails[l.id]) for(const key of s.keys) {
      const [id,q]=key.split('/');
      assert.ok(l.lessons.some(r=>r.id===id),key);
      assert.ok(entriesOf(lessons[id]).some(e=>e.id===q),key);
    }
  }
});
const available = new Set(course.levels[0].lessons.map(l => l.id));
const mem = (key:string, outcome:Outcome) => recordAnswers(emptyMemory(),[{key,outcome}],[],'2026-12-06');
test('one known miss targets a fresh question; later self-marking removes the miss without becoming proof', () => {
  const key='average-speed/inspection-window', done = new Set(['average-speed']);
  const early=mem(key,'assisted');
  const first=firstSkill(skillTrail('motion',available,done,early,{}));
  assert.equal(first?.variant,'elapsed');
  assert.ok(motionTransfer('transfer-'+first?.variant));
  const later=recordAnswers(early,[{key,outcome:'independent'}],[],'2026-12-07');
  assert.equal(skillTrail('motion',available,done,later,{})[0].status,'unrecorded');
  assert.equal(skillTrail('motion',available,done,later,{})[0].variant,undefined);
});
test('unknown keys, unfinished lessons, unrelated wrong questions and absent history are not evidence',()=>{
  let t=skillTrail('motion',available,new Set(),mem('average-speed/inspection-window','revealed'),{});
  assert.ok(t.every(x=>x.status==='unrecorded'));
  t=skillTrail('motion',available,new Set(['position-graph']),mem('position-graph/stop-at-seven','assisted'),{});
  assert.ok(t.every(x=>x.status==='unrecorded'));
  assert.ok(skillTrail('forces',new Set(),new Set(),emptyMemory(),{}).every(x=>x.locked));
});
test('a saved exam part can target signed area even though practice omits exam cards',()=>{
  const runs={'velocity-graph':{at:Date.UTC(2026,11,6),outcomes:{'greenhouse-cart.displacement':'revealed'}} as unknown as Run};
  const t=firstSkill(skillTrail('motion',available,new Set(['velocity-graph']),emptyMemory(),runs));
  assert.equal(t?.variant,'signed-area');
});

test('a same-day first-card synthetic reveal is not evidence when no answer was saved in that run',()=>{
  const runs={'average-speed':{at:new Date(2026,11,6,0,15).getTime(),outcomes:{}} as unknown as Run};
  const t=skillTrail('motion',available,new Set(['average-speed']),mem('average-speed/inspection-window','revealed'),runs);
  assert.equal(t[0].status,'unrecorded');
  assert.equal(t[0].variant,undefined);
});

test('one question answered solo repeatedly is still one distinct piece of evidence', () => {
  const key = 'average-speed/photo-speed-si';
  const m = recordAnswers(mem(key, 'independent'), [{ key, outcome: 'independent' }], [], '2026-12-10');
  const r = skillTrail('motion', available, new Set(['average-speed']), m, {})[0];
  assert.deepEqual([r.signal, r.solo, r.recorded], ['single', 1, 1]);
});
test('independent responses on two different mapped questions support repetition, not mastery', () => {
  const m = recordAnswers(mem('average-speed/photo-speed-si', 'independent'), [{key:'average-speed/turn',outcome:'independent'}], [], '2026-12-07');
  const r = skillTrail('motion',available,new Set(['average-speed']),m,{})[0];
  assert.deepEqual([r.signal,r.solo,r.recorded],['repeated',2,2]);
});
test('mixed results keep the exact retry visible even after a later solo response to another question', () => {
  const m=recordAnswers(mem('average-speed/inspection-window','revealed'),[{key:'average-speed/turn',outcome:'independent'}],[],'2026-12-10');
  const r=skillTrail('motion',available,new Set(['average-speed']),m,{})[0];
  assert.deepEqual([r.signal,r.solo,r.recorded,r.variant],['mixed',1,2,'elapsed']);
  const no=skillTrail('motion',available,new Set(['average-speed']),emptyMemory(),{})[0];
  assert.deepEqual([no.signal,no.solo,no.recorded],['unseen',0,0]);
});

test('a later weak check without a variant does not hide a matching fresh question', () => {
  const available = new Set(['average-speed']);
  const memory = recordAnswers(recordAnswers(
    mem('average-speed/inspection-window', 'assisted'),
    [{key:'average-speed/turn',outcome:'revealed'}], [], '2026-12-07'
  ), [{key:'average-speed/build-the-method',outcome:'independent'}], [], '2026-12-08');
  const row = firstSkill(skillTrail('motion',available,available,memory,{}))!;
  assert.equal(row.variant, 'elapsed');
  assert.equal(row.source, 'average-speed/inspection-window');
  assert.equal(evidenceNote(row), '3 checks: 1 on your own, 1 with help or partial credit, 1 shown or unanswered.');
  const cleared = recordAnswers(memory,[{key:'average-speed/inspection-window',outcome:'independent'}],[],'2026-12-09');
  const next=firstSkill(skillTrail('motion',available,available,cleared,{}))!;
  assert.equal(next.variant, undefined, 'do not offer an exercise for a now-independent source');
  assert.equal(next.source, 'average-speed/turn');
  assert.equal(evidenceNote(next), '2 checks: 1 on your own, 1 shown or unanswered.');
});

test('one distinct check cannot suggest repeated mastery or turn partial credit into a failure', () => {
  const available = new Set(['average-speed']);
  const evidence = (outcome: Outcome) => skillTrail('motion',available,available,mem('average-speed/inspection-window',outcome),{})[0];
  assert.equal(evidenceNote(evidence('assisted')), '1 check with help or partial credit.');
  assert.equal(evidenceNote(evidence('revealed')), '1 check: answer shown or left blank.');
  assert.equal(evidenceNote(evidence('independent')), undefined);
  assert.equal(evidenceNote(skillTrail('motion',available,available,emptyMemory(),{})[0]), undefined);
});

test('a learner-marked explanation does not count as independently verified work', () => {
  const key = 'average-speed/inspection-window';
  const done = new Set(['average-speed']);
  const runs = { 'average-speed': { at: new Date(2026, 11, 6, 14).getTime(),
    outcomes: { 'inspection-window': 'independent' } } as unknown as Run };
  const result = skillTrail('motion', available, done, mem(key, 'independent'), runs)[0];
  assert.deepEqual([result.signal, result.solo, result.recorded], ['unseen', 0, 0]);
});
