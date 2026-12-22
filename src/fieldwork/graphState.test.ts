import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GRAPH_KEY,createGraphStore,graphSession,parseGraphBook,stepGraph,type GraphAction,type GraphBook} from './graphState.ts';
const id='stage-light', rail='rail-sensors';
const set=(key:string,value:number):GraphAction=>({type:'set',key,value});
const chosen=()=>stepGraph({},id,{type:'choose'});
const reduce=(b:GraphBook,...as:GraphAction[])=>as.reduce((s,a)=>stepGraph(s,id,a),b);
const lock=<T,>(fn:()=>Promise<T>)=>fn();
function memory(){const rows=new Map([['progress/v2/average-speed','old-draft'],['fieldwork/casebook/v1','old-fieldwork']]);return {rows,io:{
  async getItem(k:string){return rows.get(k)??null;},async setItem(k:string,v:string){rows.set(k,v);},async removeItem(k:string){rows.delete(k);}
}};}
test('graph drafts restore the actual lens, cursor, handles and checked construction; replay does not grant a first try',()=>{
 const first=reduce(chosen(),set('peak',4),set('cursor',2),{type:'pin'},{type:'build'},set('riseEnd',3),{type:'check'});
 const s=graphSession(first[id]!);assert.equal(s.first,'incorrect');assert.equal(s.checked,'incorrect');assert.equal(s.pinned,true);
 assert.equal(stepGraph(first,id,{type:'transfer'}),first);
 const edited=reduce(first,set('riseEnd',2));assert.equal(graphSession(edited[id]!).checked,null);assert.equal(edited[id]!.phase,'build');
 const done=reduce(edited,set('brakeStart',4),{type:'hint'},{type:'check'},{type:'transfer'},set('mark',3),{type:'check'},{type:'retry'},set('mark',4.5),{type:'check'});
 const view=graphSession(done[id]!);
 assert.equal(view.checked,'correct');assert.equal(view.firstBuild,'incorrect');assert.equal(view.firstTransfer,'incorrect');
 assert.equal(view.firstHelped,false);assert.equal(done[id]!.attempts.build?.values.riseEnd,3);
 assert.deepEqual(parseGraphBook(JSON.stringify({v:1,book:done})),done);
 const replay=reduce(done,{type:'replay'});assert.equal(replay[id]!.phase,'explore');assert.equal(replay[id]!.values.peak,2);assert.equal(replay[id]!.pinned,false);
 assert.equal(graphSession(replay[id]!).firstBuild,'incorrect');assert.deepEqual(replay[id]!.attempts.transfer,done[id]!.attempts.transfer);
});
test('untouched controls cannot be graded; rail records independent help per task and rejects irrelevant state',()=>{
 let b=stepGraph(chosen(),rail,{type:'choose'});const old=b[id];const put=(a:GraphAction)=>{b=stepGraph(b,rail,a);};
 put(set('sensor',1));put({type:'build'});put({type:'check'});assert.equal(b[rail]!.phase,'build');assert(!b[rail]!.attempts.build);
 for(const a of [set('start',NaN),set('start',17),set('start',0.5),set('length',15),set('sensor',0),{type:'transfer'} as const])assert.equal(stepGraph(b,rail,a),b);
 put(set('start',14));put(set('end',6));put({type:'hint'});put({type:'check'});assert.equal(graphSession(b[rail]!).firstHelped,true);
 put({type:'transfer'});assert.equal(graphSession(b[rail]!).helped,false);put(set('length',15));put({type:'check'});
 assert.equal(graphSession(b[rail]!).checked,'correct');assert.equal(graphSession(b[rail]!).firstHelped,false);assert.equal(b[id],old);
});
test('bad packets, missing first constructions, mismatched cases, unknown keys and out-of-range nonfinite inputs fail closed',()=>{
 const b=reduce(chosen(),{type:'build'},set('riseEnd',2),{type:'check'});const s=b[id]!;
 const parsed=(x:unknown)=>parseGraphBook(JSON.stringify({v:1,book:{[id]:x}}));
 for(const x of [{...s,phase:'finished'},{...s,id:rail},{...s,edits:{build:false,transfer:false}},{...s,values:{...s.values,cursor:Infinity}},
  {...s,values:{...s.values,riseEnd:5,brakeStart:1}},{...s,phase:'transfer'},{...s,values:{...s.values,mark:.1}},{...s,values:{...s.values,preset:3}},{...s,attempts:{build:null,transfer:null}},
  {...s,attempts:{...s.attempts,build:{values:s.values,helped:true}}}])assert.throws(()=>parsed(x));
 assert.throws(()=>parseGraphBook(''));assert.throws(()=>parseGraphBook('{"v":99,"book":{}}'));assert.deepEqual(parseGraphBook(null),{});
});
test('stale tab is rejected without disturbing either graph, course work, or earlier Fieldwork records',async()=>{
 const {io,rows}=memory(),store=createGraphStore(io,lock);
 const a=await store.apply(null,id,{type:'choose'}),b=await store.apply(a.raw,rail,{type:'choose'});
 const stale=await store.apply(a.raw,id,set('cursor',2));assert.equal(stale.ok,false);assert.deepEqual(stale.book,b.book);
 const c=await store.apply(b.raw,id,set('cursor',2));assert.equal(c.ok,true);assert.equal(c.book[id]!.values.cursor,2);assert.equal(c.book[rail]!.values.cursor,0);
 assert.deepEqual(Array.from(rows.keys()).sort(),['progress/v2/average-speed','fieldwork/casebook/v1',GRAPH_KEY].sort());
 assert.equal(rows.get('fieldwork/casebook/v1'),'old-fieldwork');assert.equal(rows.get('progress/v2/average-speed'),'old-draft');
 await io.setItem(GRAPH_KEY,'oops');await assert.rejects(store.apply(c.raw,rail,set('cursor',1)));assert.equal(rows.get(GRAPH_KEY),'oops');
});
test('a late optional write cannot resurrect a reset key or replace the prior record after a timeout; no new course lock',async()=>{
 const {io,rows}=memory();let release!:()=>void,began!:()=>void;const gate=new Promise<void>(r=>{release=r;}),start=new Promise<void>(r=>{began=r;});
 const store=createGraphStore({...io,setItem:async(k,v)=>{began();await gate;await io.setItem(k,v);}},lock);
 const write=store.apply(null,id,{type:'choose'});await start;store.invalidateForReset();await io.removeItem(GRAPH_KEY);release();assert.equal((await write).ok,false);assert.equal(rows.has(GRAPH_KEY),false);
 const before=await createGraphStore(io,lock).apply(null,id,{type:'choose'});let finish!:()=>void,started!:()=>void;const slow=new Promise<void>(r=>{finish=r;}),ready=new Promise<void>(r=>{started=r;});let count=0;
 const stalled=createGraphStore({...io,setItem:async(k,v)=>{if(++count===1){started();await slow;}await io.setItem(k,v);}},lock,12);
 const late=stalled.apply(before.raw,id,set('peak',4));await ready;await assert.rejects(late);finish();await new Promise(r=>setTimeout(r,5));assert.equal(rows.get(GRAPH_KEY),before.raw);
 const src=readFileSync(new URL('../session/storage.ts',import.meta.url),'utf8').split('export async function resetProgress()')[1].split('export const secondLookStore')[0];
 assert.match(src,/graphWorkbenchStore\.invalidateForReset\(\)/);assert.match(src,/k === GRAPH_KEY/);assert.doesNotMatch(src,/await graphWorkbenchStore|withGraphWrite\(/);
});

test('crossed drag handles fail closed but a single triangular apex remains drawable',()=>{
 const b=reduce(chosen(),{type:'build'},set('riseEnd',3),set('brakeStart',3));
 assert.equal(b[id]?.values.riseEnd,3);assert.equal(b[id]?.values.brakeStart,3);assert.equal(stepGraph(b,id,set('riseEnd',4)),b);
 assert.equal(stepGraph(b,id,set('brakeStart',2)),b);assert.deepEqual(parseGraphBook(JSON.stringify({v:1,book:b})),b);
 const result=reduce(b,{type:'check'});assert.equal(graphSession(result[id]!).checked,'incorrect');
});
