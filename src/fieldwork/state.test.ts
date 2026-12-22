import test from 'node:test';
import assert from 'node:assert/strict';
import {blankFieldwork,createFieldworkStore,FIELDWORK_KEY,parseFieldwork,stepFieldwork as step,viewedFieldworkId,type FieldworkAction,type FieldworkPacket} from './state.ts';
const actions=(p:FieldworkPacket,...list:FieldworkAction[])=>list.reduce(step,p);
const choose:FieldworkAction={type:'choose',id:'two-clocks'};
const picked=(pick:0|1|2):FieldworkAction=>({type:'pick',pick});
const trial=()=>actions(blankFieldwork(),choose,picked(2),{type:'check'},{type:'lens',value:1},{type:'setting',value:1},{type:'transfer'},picked(0),{type:'check'});
test('deliberate actions, actual instrument settings, first wrong choice and later correction remain separate',()=>{
  let p=trial(); assert.deepEqual(p.book['two-clocks'],{v:1,id:'two-clocks',phase:'result',prediction:2,setting:1,lens:1,compared:true,transfer:0,firstTransfer:0,coach:null,firstCoach:null});
  p=actions(p,{type:'retry'},picked(1),{type:'check'},{type:'coach'},picked(2),{type:'check'},{type:'retry'},picked(0),{type:'check'});
  const s=p.book['two-clocks']!;assert.equal(s.firstTransfer,0);assert.equal(s.transfer,1);assert.equal(s.firstCoach,2);assert.equal(s.coach,0);
  assert.deepEqual(parseFieldwork(JSON.stringify(p)),p);
  p=step(p,{type:'replay'});assert.equal(p.book['two-clocks']?.firstTransfer,0);assert.equal(p.book['two-clocks']?.firstCoach,2);assert.equal(p.book['two-clocks']?.prediction,null);
});
test('switching cases preserves both independent instrument views, skipping never claims a comparison',()=>{
  const a=actions(blankFieldwork(),choose,picked(1),{type:'check'},{type:'lens',value:1});
  const b=actions(a,{type:'choose',id:'turning-point'},picked(0),{type:'check'},{type:'transfer'});assert.equal(b.book['turning-point']?.compared,false);
  const c=step(b,choose);assert.deepEqual(a.book['two-clocks'],c.book['two-clocks']);assert.equal(c.book['two-clocks']?.lens,1);assert.equal(c.book['two-clocks']?.setting,0);
  assert.deepEqual(parseFieldwork(JSON.stringify(c)),c);
});
test('first drafts can lack lens; impossible states or unknown revisions cannot be repaired into correct answers',()=>{
 const original=trial();const s=original.book['two-clocks']!;
 const read=(obj:unknown)=>parseFieldwork(JSON.stringify({...original,book:{'two-clocks':obj}}));
 const {lens,...prior}=s;assert.equal(read(prior).book['two-clocks']?.lens,0);
 for(const patch of [{v:2},{id:'other'},{phase:'unknown'},{lens:3},{phase:'prediction',compared:true},{firstTransfer:null,firstCoach:0},{phase:'transfer',coach:1},{firstTransfer:null,phase:'result'},{setting:1,compared:false}])assert.throws(()=>read({...s,...patch}));
 assert.deepEqual(parseFieldwork(null),blankFieldwork());assert.throws(()=>parseFieldwork(''));
 const empty=actions(blankFieldwork(),choose);assert.equal(step(empty,{type:'check'}),empty);assert.equal(step(empty,{type:'transfer'}),empty);
});
function device() {
 let raw:string|null=null; const writes:string[]=[];
 return {writes,io:{async getItem(key:string){assert.equal(key,FIELDWORK_KEY);return raw;},async setItem(key:string,v:string){assert.equal(key,FIELDWORK_KEY);writes.push(key);raw=v;},async removeItem(key:string){assert.equal(key,FIELDWORK_KEY);raw=null;}}};
}
const lock=<T,>(f:()=>Promise<T>)=>f();
test('a stale tab cannot overwrite another case or resurrect a removed attempt',async()=>{
 const d=device();const store=createFieldworkStore(d.io,lock); const a=await store.apply(null,choose);const b=await store.apply(a.raw,{type:'choose',id:'turning-point'});
 const stale=await store.apply(a.raw,picked(2),'two-clocks');assert.equal(stale.ok,false);assert.equal(stale.packet.active,'turning-point');
 const fresh=await store.apply(b.raw,picked(1),'two-clocks');assert.equal(fresh.packet.book['two-clocks']?.prediction,1);assert.equal(fresh.packet.book['turning-point']?.prediction,null);
 store.invalidateForReset();await d.io.removeItem(FIELDWORK_KEY);assert.equal((await store.apply(fresh.raw,picked(0))).ok,false);assert.deepEqual((await store.read()).packet,blankFieldwork());assert.deepEqual([...new Set(d.writes)],[FIELDWORK_KEY]);
});
test('delayed optional write crossing reset does not restore evidence; expired queued action never starts writing',async()=>{
 const d=device();let release!:()=>void; const gate=new Promise<void>(r=>{release=r;});
 let began!:()=>void;const started=new Promise<void>(r=>{began=r;});
 const store=createFieldworkStore({...d.io,setItem:async(k,v)=>{began();await gate;await d.io.setItem(k,v);}},lock);
 const result=store.apply(null,choose);await started;store.invalidateForReset();await d.io.removeItem(FIELDWORK_KEY);release();assert.equal((await result).ok,false);assert.equal((await store.read()).raw,null);
 let unlock!:()=>void;const stalled=new Promise<void>(r=>{unlock=r;});const delayed=createFieldworkStore(d.io,async f=>{await stalled;return f();},15);await assert.rejects(delayed.apply(null,choose));unlock();await new Promise(r=>setTimeout(r,5));assert.equal((await store.read()).raw,null);
 const broken=createFieldworkStore({...d.io,getItem:()=>new Promise(()=>{})},lock,15);await assert.rejects(broken.read());
});

test('read-only route selection survives sibling-tab case switches; an unstarted case never borrows the active sibling',()=>{
 const first=actions(blankFieldwork(),choose,picked(2),{type:'check'});
 assert.equal(viewedFieldworkId(first,'turning-point',null),null);
 const b=step(first,{type:'choose',id:'turning-point'});const raw=JSON.stringify(b);
 assert.equal(viewedFieldworkId(b,'two-clocks',null),'two-clocks');
 assert.equal(viewedFieldworkId(b,null,null),'turning-point');
 assert.equal(JSON.stringify(b),raw);
});
