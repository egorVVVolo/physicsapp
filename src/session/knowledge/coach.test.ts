import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coach } from './coach.ts';
import { buildStudyMap } from './bridge.ts';
import { week, type Observation } from './model.ts';
import { skills } from './graph.ts';
const now=week*4;
const first:Observation={id:'a',at:week,skill:'speed',family:'walk',format:'apply',result:'solo',first:'right'};
test('cold start, delayed review, transfer and exhausted pool',()=>{
  assert.equal(coach([],now).problem[1],'walk');
  const rows=[first,{...first,id:'b',at:2*week,family:'ferry'}];
  assert.equal(coach(rows,now).problem[1],'return');
  assert.equal(coach(rows,now).profiles.speed.reviewDue,true);
  const completed=coach([...rows,{...first,id:'c',at:now,family:'return'}],now,'speed');
  assert.equal(completed.profiles.speed.level,'retained');
  assert.ok(completed.familiar);
});
test('ambiguous error probes, known cue retries directly, no cross credit',()=>{
  const miss:Observation={...first,at:now-1,skill:'change',family:'brake',result:'miss',first:'wrong'};
  assert.equal(coach([miss],now).target,'momentum');
  assert.equal(coach([{...miss,cue:'check units'}],now).target,'change');
  const after=coach([miss,{...first,id:'b',at:now,skill:'momentum',family:'mass'}],now);
  assert.equal(after.target,'change');
  assert.equal(after.profiles.change.families,0);
});
test('preserve one fresh task per skill until a delayed review',()=>{
  const rows:Observation[]=[];
  for(let i=0;i<18;i++){
    const {problem,familiar}=coach(rows,now);
    assert.ok(!familiar);
    rows.push({...first,id:String(i),at:now-27+i,skill:problem[0],family:problem[1]});
  }
  assert.ok(coach(rows,now).familiar);
  for(let i=0;i<9;i++){
    const {problem,familiar}=coach(rows,now+week+i);
    assert.ok(!familiar);
    rows.push({...first,id:'later'+i,at:now+week+i,skill:problem[0],family:problem[1]});
  }
  for(const s of skills) {
    const plan=coach(rows,now+week+10,s);
    assert.ok(plan.familiar);
    assert.equal(plan.profiles[s].level,'retained');
  }
});
test('app bridge joins history, honours memory and fails closed on broken reads',async()=>{
  const data:Record<string,string>={'finished/v1':'["average-speed"]','runs/v1/average-speed':JSON.stringify([{at:week,ms:1000,wrong:{},outcomes:{'photo-speed-si':'independent'}}])};
  const device={getItem:async(k:string)=>data[k]??null};
  assert.equal((await buildStudyMap(device,now,[{...first,at:week+1}]))?.profiles.speed.families,2);
  data['finished/v1']='{';
  assert.equal(await buildStudyMap(device,now),null);
});
