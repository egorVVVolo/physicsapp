// Browser regression for checked Sort resume on a local Expo export.
// node scripts/qa/sort-reload.mjs http://127.0.0.1:8470
// QA_BASELINE=1 reproduces the original reload bug. QA_PACKET_BASELINE=1 isolates the pre-hardening packet bug.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8470');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname),'local export only');
const [{lessons},{itemsOf}]=await Promise.all([import('../../src/content/lessons.ts'),import('../../src/session/logic.ts')]);
const {learnerScreen}=await import('../../src/content/learner-screen.ts');
const baseline=process.env.QA_BASELINE==='1';
const packetBaseline=process.env.QA_PACKET_BASELINE==='1';
const course=lessons['balance'];
const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
async function trial(id,width){
 const packetOnly=id==='orphan-checkpoint', mismatch=id==='mismatched-checkpoint';
 const story=id==='story-retry'||packetOnly||mismatch, finalRight=id==='locked-right';
 const question=story?'sense':'moment-about';
 const index=itemsOf(course).findIndex(i=>i.screen?.id===question);
 const screen=learnerScreen(course.id,itemsOf(course)[index].screen);
 const packet=packetOnly||mismatch?{v:1,placed:Object.fromEntries(screen.items.map((item,i)=>[
  item.id,i<2?screen.bins.find(bin=>bin.id!==item.bin).id:item.bin,
 ]))}:null;
 const reported=mismatch?[screen.items[2].id]:[];
 const c=await browser.newContext({viewport:{width,height:width===320?568:844},colorScheme:width===320?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
 try{
  await c.addInitScript(({index,question,packet,reported})=>{
   if(sessionStorage.seeded)return;
   sessionStorage.seeded='1';
   localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
   localStorage.setItem('progress/v2/balance',JSON.stringify({v:2,lessonId:'balance',updatedAt:1,state:{index,outcomes:{},marks:{},wrong:reported.length?{[question]:reported}:{},picks:{},finished:false,activeMs:100,lastAt:null,...(packet?{sortChecks:{[question]:packet}}:{})}}));
  },{index,question,packet,reported});
  const p=await c.newPage();p.setDefaultTimeout(7500);
  const text=(f)=>p.getByText(f==='Correct'?/^Correct!?$/:f,{exact:typeof f==='string'&&f!=='Correct'});
  const b=name=>p.getByRole('button',{name,exact:typeof name==='string'});
  const progress=()=>p.evaluate(key=>{const s=JSON.parse(localStorage.getItem('progress/v2/balance')).state;
    return {outcome:s.outcomes[key]??null,wrong:s.wrong[key]??[],check:s.sortChecks?.[key]??null};},question);
  const phone=width===320 && !baseline && !packetBaseline;
  const viewer=p.getByTestId('phone-sort-item');
  const advance=async (target)=>{
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
   if(await target.isVisible())return;
   const back=p.getByTestId('phone-page-back');
   for(let i=0;i<8&&await back.isVisible()&&await back.isEnabled();i++){
    await back.click();
    if(await target.isVisible())return;
   }
   for(let i=0;i<8&&!await target.isVisible();i++){
    const next=p.getByTestId('phone-page-next').getByRole('button');
    if(!await next.isVisible())break;
    await next.click();
   }
   await target.waitFor();
  };
  const action=async(name)=>{await advance(b(name)); await b(name).click();};
  const place=async(item,correct)=>{
   const bin=screen.bins.find(b=>(b.id===item.bin)===correct);
   if(!phone){await action(item.label);await action('Put it in: '+bin.label);return;}
   await advance(viewer);
   while(await b('Previous item').isEnabled())await b('Previous item').click();
   for(let i=0;i<screen.items.length && await viewer.textContent()!==item.label;i++)await b('Next item').click();
   assert.equal(await viewer.textContent(),item.label);
   await p.getByRole('radio',{name:bin.label,exact:true}).click();
  };
  const fill=async(mistakes)=>{for(const [i,it] of screen.items.entries())await place(it,i>=mistakes);};
  const open=async ready=>{
   await b('Close the lesson').waitFor();
   await b('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
   await b(/^Continue ·/).click();
   await advance(ready);
  };
  await p.goto(new URL('/lesson/balance',origin).href);
  if(packet){
   await open(b(packetBaseline||mismatch?'Try again':'Check'));
   if(packetBaseline){
    assert.equal(await b(screen.items[0].label).count(),0,'old renderer erroneously restored packet placements');
    console.log(JSON.stringify({id,width,packetBaseline:true}));
    return;
   }
   if(mismatch)await action('Try again');
   assert.equal(await b('Check').isEnabled(),false);
   if(phone)assert.match(await p.getByText(/of \d+ · 0 sorted/).textContent(),/0 sorted/);
   else for(const it of screen.items)assert.ok(await b(it.label).isEnabled(),'unverified packet must not reveal placements');
   await fill(0);
   assert.equal((await progress()).outcome,null);
   await action('Check');await text('Correct').waitFor();
   const after=mismatch?'assisted':'independent';
   assert.deepEqual(await progress(),{outcome:after,wrong:reported,check:null});
   console.log(JSON.stringify({id,width,after}));
   return;
  }
  await open(b('Check'));
  await fill(finalRight?0:2);assert.deepEqual(await progress(),{outcome:null,wrong:[],check:null});
  if(finalRight&&!baseline){
   await advance(b('Check'));await b('Check').press('Enter');
   // The verdict gets focus immediately, even when the complete bin grid is visible.
   await p.waitForFunction(()=>document.activeElement?.closest('[data-testid="answer-feedback-panel"]'),null,{timeout:1000});
  }else await action('Check');
  if(story)await b('Try again').waitFor();
  else await text(finalRight?'Correct':'Not quite').waitFor();
  const checked=await progress();
  assert.equal(checked.outcome,story?null:finalRight?'independent':'revealed');
  assert.equal(checked.wrong.length,finalRight?0:2);
  await p.reload();
  const readyAfter=baseline?b('Check'):(story?b('Try again'):b('Continue'));
  await open(readyAfter);
  if(baseline){
   assert.equal(await b('Try again').count(),0);
   assert.equal(await b('Continue').count(),0);
   assert.ok(await b(screen.items[0].label).isEnabled());
   if(story){
    await fill(0);await action('Check');await text('Correct').waitFor();assert.equal((await progress()).outcome,'independent');
   }else if(!finalRight){
    await fill(0);await action('Check');await text('Correct').waitFor();assert.equal((await progress()).outcome,'revealed');
   }else{
    await fill(2);await action('Check');await text('Not quite').waitFor();assert.equal((await progress()).outcome,'independent');
    assert.equal((await progress()).wrong.length,2);
   }
   console.log(JSON.stringify({id,width,baseline:true,after:(await progress()).outcome,wrong:(await progress()).wrong.length}));
   return;
  }
  if(story){
   // Reloaded Check must keep exactly this one checked attempt, not count its two wrong cards as two attempts.
   await text(/Not quite/).first().waitFor();
   assert.equal(checked.check.v,1);
   const first=screen.items[0];
   assert.notEqual(checked.check.placed[first.id],first.bin);
   await action('Try again');
   assert.equal(await b('Check').isEnabled(),false);
   await place(first,true);
   assert.deepEqual(await progress(),checked,'unchecked retry edits must not be saved');
   await p.reload();await open(b('Try again'));
   assert.deepEqual(await progress(),checked);
   await action('Try again');
   for(const it of screen.items.slice(0,2))await place(it,true);
   await action('Check');await text('Correct').waitFor();assert.equal((await progress()).outcome,'assisted');
   await p.reload();await open(b('Continue'));await text('Correct').waitFor();
  }else{
   await text(finalRight?'Correct':'Not quite').waitFor();
   for(const it of screen.items)assert.equal(await b(it.label).count(),0);
  }
  assert.equal((await progress()).outcome,story?'assisted':finalRight?'independent':'revealed');
  assert.equal((await progress()).wrong.length,finalRight?0:2);
  assert.equal((await progress()).check,null);
  console.log(JSON.stringify({id,width,baseline:false,after:(await progress()).outcome,wrong:(await progress()).wrong.length}));
 }finally{await c.close();}
}
const ordinary=['story-retry','locked-wrong','locked-right'];
const packets=['orphan-checkpoint','mismatched-checkpoint'];
try{for(const id of (packetBaseline?packets:baseline?ordinary:[...ordinary,...packets]))await Promise.all([320,390].map(w=>trial(id,w)));}
finally{await browser.close();}
