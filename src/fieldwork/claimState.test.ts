import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CLAIM_KEY,createClaimStore,stepClaim,claimSession,parseClaimBook,type ClaimBook,type ClaimAction} from './claimState.ts';
import {CLAIM_CASE_IDS,TRIAL_IDS,CONCLUSIONS,checkClaim,type ClaimCaseId,type TrialId,type Conclusion} from './claimModel.ts';
import {GRAPH_KEY,createGraphStore} from './graphState.ts';
const id='floating-force',wire='stretch-test';
const select=(trial:TrialId):ClaimAction=>({type:'select',trial}),pick=(choice:Conclusion):ClaimAction=>({type:'pick',choice});
const apply=(b:ClaimBook,id:ClaimCaseId,...a:ClaimAction[])=>a.reduce((p,x)=>stepClaim(p,id,x),b);
const fresh=(id:ClaimCaseId)=>stepClaim({},id,{type:'choose'});
const judged=(id:ClaimCaseId,a:TrialId,b:TrialId,c:Conclusion)=>apply(fresh(id),id,select(a),{type:'run'},select(b),{type:'run'},{type:'judge'},pick(c),{type:'check'});
const snap=(b:ClaimBook)=>JSON.stringify({v:1,book:b});
test('all 96 pair and interpretation paths: weak evidence can be identified correctly but never unlocks transfer',()=>{
 for(const id of CLAIM_CASE_IDS)for(const a of TRIAL_IDS)for(const b of TRIAL_IDS)for(const c of CONCLUSIONS){
   const book=judged(id,a,b,c),s=claimSession(book[id]!); const model=checkClaim(id,a,b,c);
   assert.equal(s.phase,'claim-result');assert.equal(s.checked,model.correct?'correct':'incorrect');assert.equal(s.matched,model.correct&&model.matched);
   assert.equal(s.firstControlled!==null,model.matched);assert.deepEqual(parseClaimBook(snap(book)),book);
   assert.equal(stepClaim(book,id,{type:'transfer'})!==book,model.correct&&model.matched);
 }
});
test('two actual Run presses are required, adjustments do not change pinned observation and verdict needs a separate judgement',()=>{
 const empty=fresh(id);const tuned=apply(empty,id,select('C'));
 assert.deepEqual(tuned[id]!.runs,[null,null]);assert.equal(stepClaim(tuned,id,{type:'compare'}),tuned);
 const one=apply(tuned,id,{type:'run'});assert.deepEqual(one[id]!.runs,['C',null]);assert.equal(one[id]!.slot,1);
 const changed=apply(one,id,select('D'));assert.deepEqual(changed[id]!.runs,['C',null]);
 const two=apply(changed,id,{type:'run'});assert.equal(two[id]!.phase,'evidence');assert.deepEqual(two[id]!.runs,['C','D']);
 assert.equal(stepClaim(two,id,pick('challenges')),two);const judge=apply(two,id,{type:'judge'},pick('challenges'));
 const back=apply(judge,id,{type:'compare'});assert.equal(back[id]!.choice,null);assert.deepEqual(parseClaimBook(snap(back)),back);
 const editing=apply(back,id,{type:'setup'},select('B'));assert.deepEqual(editing[id]!.runs,['C','D']);assert.equal(stepClaim(editing,id,{type:'compare'}),editing);
 const repinned=apply(editing,id,{type:'run'});assert.deepEqual(repinned[id]!.runs,['C','B']);
});
test('honest first claim and first controlled comparison stay distinct after confounding, retry, help, replay and reload',()=>{
 const original=judged(wire,'A','D','inconclusive'),w=apply(original,wire,{type:'setup'},select('B'),{type:'run'},{type:'judge'},pick('challenges'),{type:'check'},
  {type:'retry'},{type:'hint'},pick('supports'),{type:'check'},{type:'transfer'});
 assert.deepEqual(w[wire]!.firstClaim,{one:'A',two:'D',conclusion:'inconclusive',helped:false});
 assert.deepEqual(w[wire]!.firstControlled,{one:'A',two:'B',conclusion:'challenges',helped:false});
 assert.equal(claimSession(w[wire]!).helped,false);assert.equal(stepClaim(w,wire,{type:'check'}),w);
 const end=apply(w,wire,{type:'answer',value:1},{type:'check'},{type:'retry'},{type:'hint'},{type:'answer',value:2},{type:'check'});
 assert.equal(claimSession(end[wire]!).checked,'correct');assert.equal(claimSession(end[wire]!).first,'incorrect');assert.equal(claimSession(end[wire]!).firstHelped,false);
 assert.equal(claimSession(end[wire]!).helped,true);const replay=apply(end,wire,{type:'replay'});assert.deepEqual(replay[wire]!.runs,[null,null]);
 assert.deepEqual(replay[wire]!.firstControlled,end[wire]!.firstControlled);assert.deepEqual(parseClaimBook(snap(replay)),replay);
});
test('unknown, missing, mismatched and forged evidence cannot become a completed investigation',()=>{
 const b=judged(id,'A','B','challenges'),s=b[id]!;
 const parse=(v:unknown)=>parseClaimBook(snap({[id]:v} as ClaimBook));
 for(const patch of [{phase:'other'},{id:wire},{trial:'E'},{slot:2},{runs:['A']},{runs:[null,'B']},{runs:[null,null]},{runs:['A','E']},
  {firstControlled:null},{firstControlled:{one:'A',two:'B',conclusion:'supports',helped:false}},{phase:'transfer',runs:['A','C']},{phase:'transfer',choice:'supports'},{phase:'transfer',firstControlled:null},{phase:'transfer-result',firstTransfer:null},
  {firstClaim:{one:'A',two:'B',conclusion:'bad',helped:false}},{firstControlled:{one:'A',two:'C',conclusion:'inconclusive',helped:false}},
  {answer:75},{firstClaim:{one:'A',two:'B',conclusion:'challenges',helped:true}}])assert.throws(()=>parse({...s,...patch}));
 assert.deepEqual(parseClaimBook(null),{});assert.throws(()=>parseClaimBook('{bad'));assert.throws(()=>parseClaimBook('{"v":99,"book":{}}'));
});
const lock=<T,>(fn:()=>Promise<T>)=>fn();
function device(){const rows=new Map([['progress/v2/average-speed','grade'],['fieldwork/casebook/v1','old receipt']]);const io={
 async getItem(k:string){return rows.get(k)??null;},async setItem(k:string,v:string){rows.set(k,v);},async removeItem(k:string){rows.delete(k);}
};return {rows,io};}
test('distinct key and optimistic guard protect old Fieldwork, graph edits and sibling claim tabs; malformed saves stay intact',async()=>{
 const {io,rows}=device();const graphs=createGraphStore(io,lock);
 const g=await graphs.apply(null,'stage-light',{type:'choose'});const old=await graphs.apply(g.raw,'stage-light',{type:'set',key:'cursor',value:2});
 const expected=[...rows.entries()];const claims=createClaimStore(io,lock),a=await claims.apply(null,id,{type:'choose'});const b=await claims.apply(a.raw,wire,{type:'choose'});
 const stale=await claims.apply(a.raw,id,{type:'run'});assert.equal(stale.ok,false);assert.deepEqual(stale.book,b.book);
 const c=await claims.apply(b.raw,id,{type:'run'});assert.deepEqual(c.book[id]!.runs,['A',null]);assert.deepEqual(c.book[wire]!.runs,[null,null]);
 for(const [k,v] of expected)assert.equal(rows.get(k),v);assert.equal((await graphs.read()).raw,old.raw);assert.equal(rows.get(GRAPH_KEY),old.raw);
 await io.setItem(CLAIM_KEY,'oops');await assert.rejects(claims.apply(c.raw,id,{type:'run'}));assert.equal(rows.get(CLAIM_KEY),'oops');
});
test('in-flight case write cannot cross reset or block core reset order; earlier keys unchanged',async()=>{
 const {io,rows}=device();let release!:()=>void,start!:()=>void;const gate=new Promise<void>(r=>{release=r;}),began=new Promise<void>(r=>{start=r;});
 const store=createClaimStore({...io,setItem:async(k,v)=>{start();await gate;await io.setItem(k,v);}},lock);
 const slow=store.apply(null,id,{type:'choose'});await began;store.invalidateForReset();await io.removeItem(CLAIM_KEY);release();
 assert.equal((await slow).ok,false);assert.equal(rows.has(CLAIM_KEY),false);assert.equal(rows.get('progress/v2/average-speed'),'grade');
 const src=readFileSync(new URL('../session/storage.ts',import.meta.url),'utf8').split('export async function resetProgress()')[1].split('export const secondLookStore')[0];
 assert.match(src,/claimWorkbenchStore\.invalidateForReset\(\)/);assert.match(src,/k === CLAIM_KEY/);assert.doesNotMatch(src,/await claimWorkbenchStore|withClaimWrite\(/);
});
