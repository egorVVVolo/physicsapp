import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LIFT_TRANSFER_KEY, HOUR, createLiftTransferStore, gradeLift, liftStatus } from './lift-transfer.ts';

test('marks direction and signed velocity independently; parses Unicode minus but no units or arithmetic', () => {
  for (const value of ['-3', '−3.0', ' -3.00 ', '-03']) assert.deepEqual(gradeLift('up',value),{direction:true,velocity:'correct'});
  assert.deepEqual(gradeLift('down','+3'),{direction:false,velocity:'sign'});
  assert.deepEqual(gradeLift('down','-3'),{direction:false,velocity:'correct'});
  assert.deepEqual(gradeLift('up','-0.3'),{direction:true,velocity:'magnitude'});
  for (const value of ['','-3 m/s','-2-1','1e99','Infinity','0x3']) assert.equal(gradeLift('up',value),null);
  assert.equal(gradeLift(null,'-3'),null);
});
test('opens at 48 elapsed hours, survives repeat gate checks and stores only outcomes once', async () => {
  let raw:string|null=null;
  const store=createLiftTransferStore({getItem:async k=>{assert.equal(k,LIFT_TRANSFER_KEY);return raw},setItem:async(k,v)=>{assert.equal(k,LIFT_TRANSFER_KEY);raw=v}});
  const t=1000;
  await store.anchor('revealed',t);
  await store.anchor('independent',t+20*HOUR);
  await store.consult();
  const first=(await store.load())!;
  assert.equal(first.anchor?.outcome,'revealed');
  assert.equal(first.consulted,true);
  assert.equal(liftStatus(first,t+48*HOUR-1),'waiting');
  assert.equal(await store.open(t+48*HOUR-1),null);
  assert.equal(liftStatus(first,t+48*HOUR),'due');
  assert.equal((await store.open(t+48*HOUR))?.openedAt,t+48*HOUR);
  const a=store.check(gradeLift('down','+3')!,t+74*HOUR);
  const b=store.check(gradeLift('up','-3')!,t+74*HOUR+1);
  assert.deepEqual((await a)?.first,(await b)?.first);
  await store.reveal();
  const receipt=(await store.load())!;
  assert.deepEqual(receipt.first,{direction:false,velocity:'sign',at:t+74*HOUR});
  assert.equal(receipt.solutionSeen,true);
  assert.equal(liftStatus(receipt,t+78*HOUR),'checked');
  assert.doesNotMatch(raw!,/\+3|"-3"|workspace/);
});
test('storage failure does not display a result or poison a later first attempt', async () => {
  let raw:string|null=null, fail=false;
  const store=createLiftTransferStore({getItem:async()=>raw,setItem:async(_k,value)=>{if(fail)throw Error('offline');raw=value}});
  await store.anchor('assisted',0);
  fail=true;
  await assert.rejects(store.check(gradeLift('up','-3')!,49*HOUR));
  assert.equal((await store.load())?.first,undefined);
  fail=false;
  assert.equal((await store.check(gradeLift('down','-3')!,49*HOUR))?.first?.direction,false);
});

test('two stores sharing a lock cannot overwrite the first check', async () => {
  let raw:string|null=null;
  const io={getItem:async()=>raw,setItem:async(_k:string,v:string)=>{raw=v}};
  let tail:Promise<unknown>=Promise.resolve();
  const lock=<T,>(task:()=>Promise<T>)=>{
    const action=tail.then(task);
    tail=action.catch(()=>undefined);
    return action;
  };
  const a=createLiftTransferStore(io,lock), b=createLiftTransferStore(io,lock);
  await a.anchor('independent',0);
  const [first,second]=await Promise.all([
    a.check(gradeLift('up','+3')!,50*HOUR),
    b.check(gradeLift('up','-3')!,50*HOUR),
  ]);
  assert.equal(first?.first?.velocity,'sign');
  assert.deepEqual(first?.first,second?.first);
});
