import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { bankOf, examCardsOf } from './bank.ts';
import { emptyMemory, recordAnswers } from './memory.ts';
import { packPractice, unpackPractice, LIMIT_AGE } from './tab-checkpoint.ts';
import type { PracticeResult } from './checked-set.ts';

const bank=bankOf(['motion-workout','velocity-graph']);
const item=(id:string)=>bank.find(x=>x.key.endsWith('/'+id))!;
const g=item('cp1-raw-g'), e=item('encoder'), written=item('film'), spot=item('area-reasoning');
const exam=examCardsOf(['velocity-graph'])[0];
const opts={mode:'review',today:'2026-12-07',now:1_000_000,memory:emptyMemory()};
const none=():PracticeResult=>({outcomes:{},marks:{},wrong:{}});
const one=():PracticeResult=>({outcomes:{[g.key]:'independent'},marks:{[g.key]:[1,1]},wrong:{}});
test('refresh resumes after the checked answer, with the original ordered question bank; no grade is posted',()=>{
 const raw=packPractice([g,e],one(),null,opts); const before=JSON.stringify(opts.memory);
 const restored=unpackPractice(raw,[e,g],opts)!;
 assert.deepEqual(restored.items.map(i=>i.key),[g.key,e.key]); assert.equal(restored.index,1); assert.deepEqual(restored.result,one());
 assert.deepEqual(restored.partScores,[]); assert.equal(restored.blocked,false); assert.equal(before,JSON.stringify(opts.memory));
});
test('no typed response, marking rubric or authored question text is written',()=>{
 const r=one();r.wrong[g.key]=['private learner prose 1.2345'];
 const raw=packPractice([g,written],r,written.key,opts)!;
 assert.ok(!raw.includes('private learner'));assert.ok(!raw.includes(written.screen.prompt)); assert.ok(!raw.includes('criterion'));
 const restored=unpackPractice(raw,[g,written],opts)!;assert.deepEqual(restored.result.wrong,{});assert.equal(restored.blocked,true);
 assert.equal(packPractice([g,e],none(),null,opts),null);
 assert.equal(unpackPractice(packPractice([written,g],none(),written.key,opts),[written,g],opts)?.blocked,true);
});
test('a started exam resumes only at the next unmarked part with its already-earned marks',()=>{
 const mock={...opts,mode:'mock'};const r=one(),k=exam.key+'.'+exam.screen.parts[0].id;
 r.outcomes[k]='revealed';r.marks[k]=[0,1];
 const restored=unpackPractice(packPractice([g,exam],r,null,mock),[g,exam],mock)!;
 assert.equal(restored.index,1);assert.deepEqual(restored.partScores,[0]);assert.deepEqual(restored.result.marks,{[g.key]:[1,1],[k]:[0,1]});
});
test('the last checked answer waits for an explicit finish, never an automatic score',()=>{
 const r=one();const restored=unpackPractice(packPractice([g],r,null,opts),[g],opts)!;assert.equal(restored.index,1);assert.deepEqual(restored.result,r);
});
test('fresh navigation, changed mode/day, old checkpoint, removed or reauthored items, or changed memory do not restore',()=>{
 const raw=packPractice([g,e],one(),null,opts);
 for(const args of [{...opts,mode:'mock'},{...opts,today:'2026-12-08'},{...opts,now:opts.now+LIMIT_AGE+1},{...opts,now:opts.now-1},{...opts,memory:recordAnswers(opts.memory,[{key:g.key,outcome:'assisted'}],[],opts.today)}])assert.equal(unpackPractice(raw,[g,e],args),null);
 assert.equal(unpackPractice(raw,[g],opts),null);assert.equal(unpackPractice(raw,[{...g,screen:{...g.screen,prompt:'A new question'}},e],opts),null);
 assert.equal(packPractice([g],one(),null,{...opts,mode:'transfer-fit-with-offset'}),null);
});
test('the compact format rejects invalid scores, skipped slots, unknown keys, duplicate items and malformed JSON',()=>{
 const raw=packPractice([g,e],one(),null,opts)!;
 for(const mutate of [(d:any)=>{d.checked[0].key=e.key},(d:any)=>{d.checked[0].mark=[3,1]},(d:any)=>{d.checked[0].o='invented'},(d:any)=>{d.checked[0].key='other/id'},(d:any)=>{d.queue[1]=d.queue[0]},(d:any)=>{d.v=0},(d:any)=>{d.exposed=g.key}]){
   const d=JSON.parse(raw);mutate(d);assert.equal(unpackPractice(JSON.stringify(d),[g,e],opts),null);
 }
 assert.equal(unpackPractice('not JSON',[g,e],opts),null);
});
test('only authored pick IDs needed by the slip model survive; text cannot enter a wrong-pick list',()=>{
 const r=none();r.outcomes[spot.key]='revealed';r.wrong[spot.key]=['turns','private response','turns'];
 const raw=packPractice([spot,e],r,null,opts)!;assert.ok(!raw.includes('private response'));
 const restored=unpackPractice(raw,[spot,e],opts)!;assert.deepEqual(restored.result.wrong[spot.key],['turns']);
});

test('a scored practice question cannot gain marks or partial credit from a malformed reload', () => {
  const raw = packPractice([g], one(), null, opts)!;
  for (const [o, mark] of [['independent', [2, 2]], ['assisted', [0, 1]], ['assisted', [0, 2]]]) {
    const saved = JSON.parse(raw);
    saved.checked[0] = { key: g.key, o, mark };
    assert.equal(unpackPractice(JSON.stringify(saved), [g], opts), null);
  }
  for (const key of ['position-graph/sled-tangent', 'motion-workout/same-speed-or-place', 'one-clock/tray-transfer', 'adding-vectors/scaled-route']) {
    const paired = bankOf([key.split('/')[0]]).find(it => it.key === key)!;
    for (const [o, got, total] of [
      ['independent', 2, 2], ['assisted', 1, 2], ['revealed', 0, 2],
      ['independent', 1, 1], ['revealed', 0, 1],
    ] as const) {
      const result = none();
      result.outcomes[key] = o;
      result.marks[key] = [got, total];
      const restored = unpackPractice(packPractice([paired, g], result, null, opts), [paired, g], opts)!;
      assert.deepEqual(restored.result, result);
      assert.equal(restored.index, 1);
      const continued = { ...restored.result, marks: { ...restored.result.marks, ...one().marks },
        outcomes: { ...restored.result.outcomes, ...one().outcomes } };
      const saved = packPractice(restored.items, continued, null, opts);
      assert.deepEqual(unpackPractice(saved, restored.items, opts)?.result, continued);
    }
  }
});
