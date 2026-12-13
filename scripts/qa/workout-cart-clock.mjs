// Home → Learn → saved Workout, and a separate earned topic-practice session. Never use a learner's browser.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { motionRefs } from '../../src/content/motion/outline.ts';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { emptyMemory, recordAnswers } from '../../src/practice/memory.ts';
import { dayKey } from '../../src/session/streak.ts';
const origin=new URL(process.argv[2]||'http://127.0.0.1:8797');
assert.ok(['127.0.0.1','localhost'].includes(origin.hostname));
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const lesson=lessons['motion-workout'],id='same-speed-or-place',key='progress/v2/'+lesson.id;
const index=itemsOf(lesson).findIndex(i=>i.kind==='screen'&&i.screen.id===id);
const prior=Object.fromEntries(lesson.skillCheck.slice(0,lesson.skillCheck.findIndex(s=>s.id===id)).map(s=>[s.id,'independent']));
const seed={...startState,index,outcomes:prior};
const samples=[['3','6',2,0],['6','3',0,0],['3','0',1,1],['3','3',1,1],['3.1','5.9',2,0],['8','7',0,0]];
const memory=recordAnswers(emptyMemory(),[{key:lesson.id+'/'+id,outcome:'revealed'},{key:lesson.id+'/runway-clearance',outcome:'revealed'}],[],dayKey(new Date()));
try{
 for(const [width,height] of [[320,568],[390,844]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,colorScheme:width===320?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
  page.setDefaultTimeout(7500);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const btn=name=>page.getByRole('button',{name,exact:true}).and(page.locator(':not([inert], [inert] *)'));
  const field=i=>page.getByRole('textbox',{name:i?'Time at the same place again':'Time at the same speed',exact:true});
  const shot=async label=>{if(process.env.QA_SHOTS)await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'-'+label+'.png'});};
  const fit=async()=>{await page.waitForFunction(()=>{const b=document.querySelector('[data-testid="phone-page-body"]');return b&&b.scrollHeight<=b.clientHeight+3&&document.documentElement.scrollWidth===innerWidth;});assert.equal(await page.getByTestId('phone-page-fallback').count(),0);};
  const settle=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  async function reach(target){
    for(let i=0;i<7&&!await target.isVisible();i++){
      const n=page.getByTestId('phone-page-next').getByRole('button');
      if(await n.isVisible())await n.click(); else await page.waitForTimeout(100);
      await settle();
    }
    await target.waitFor(); await fit();
  }
  async function checkView(selected,time){
    assert.equal(await btn(selected?'Meeting time':'Speed time').getAttribute('aria-pressed'),'true');
    await page.getByRole('heading',{name:'At '+time+' s',exact:true}).waitFor(); await fit();
    const evidence=page.getByRole('img',{name:/from launch\. Cart A:/});
    if(time>7){assert.equal(await evidence.count(),0);await page.getByText('No frame at this time.').waitFor();return;}
    await evidence.waitFor();
    const expected=[4*time,time+.5*time*time];
    for(const [i,name] of ['A','B'].entries()){
      const transform=await page.getByTestId('workout-cart-'+name).getAttribute('transform');
      assert.ok(Math.abs(Number(transform.match(/translate\(([\d.]+)/)[1])-(21+278*expected[i]/32))<1e-9);
    }
    const alt=await evidence.getAttribute('aria-label');
    if(time===3)assert.match(alt,/12 metres, 4 metres per second. Cart B: 7.5 metres, 4 metres per second/);
    if(time===6)assert.match(alt,/24 metres, 4 metres per second. Cart B: 24 metres, 7 metres per second/);
  }
  try{
   await page.addInitScript(({key,lessonId,revision,state,finished,memory})=>{
     if(sessionStorage.seeded)return;sessionStorage.seeded='1';
     localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));localStorage.setItem('course/v1','mechanics-materials');
     localStorage.setItem('finished/v1',JSON.stringify(finished));localStorage.setItem('memory/v1',JSON.stringify(memory));
     localStorage.setItem(key,JSON.stringify({v:2,lessonId,revision,updatedAt:Date.now(),state}));
   },{key,lessonId:lesson.id,revision:lesson.progressRevision,state:seed,finished:motionRefs.slice(0,-1).map(l=>l.id),memory});
   await page.goto(origin.href);
   await page.getByRole('tab',{name:'Learn',exact:true}).waitFor();
   await btn('Skip the opening animation').waitFor({state:'hidden',timeout:11000});
   await page.getByRole('tab',{name:'Learn',exact:true}).click();
   if(await btn('Open course map').isVisible())await btn('Open course map').click();
   // The Home CTA remains mounted during the tab transition. Wait for the selected map item.
   await page.getByTestId('learn-drum-scroll').getByRole('button',{name:/^Motion workout, /,pressed:true}).waitFor();
   await btn('Continue').click();await btn('Close the lesson').waitFor();
   for(const [i,[speed,meeting,marks,first]] of samples.entries()){
    if(i){await page.evaluate(({key,seed})=>{const p=JSON.parse(localStorage.getItem(key));p.state=seed;localStorage.setItem(key,JSON.stringify(p));},{key,seed});await page.reload();await btn('Close the lesson').waitFor();}
    await reach(page.getByRole('img',{name:/Velocity in metres per second against time/}));
    const line=page.getByRole('img',{name:/Velocity in metres per second against time/});
    assert.match(await line.getAttribute('aria-label'),/cart B is straight from 1 metre per second/);
    assert.equal(await btn('Speed time').count(),0);assert.equal(await btn('Why?').count(),0);
    await reach(field(0));await field(0).fill(speed);await reach(field(1));
    if(!i){await field(1).fill('6 m');await reach(btn('Check both readings'));assert.equal(await btn('Check both readings').isEnabled(),false);assert.equal(await btn('Meeting time').count(),0);}
    await field(1).fill(meeting);
    const check=btn('Check both readings');await reach(check);
    if(i===0){await page.waitForFunction(({key,id})=>JSON.parse(JSON.parse(localStorage.getItem(key)).state.picks[id]).positionTime==='6',{key,id});await page.reload();await btn('Close the lesson').waitFor();
      await reach(field(0));assert.equal(await field(0).inputValue(),speed); await reach(field(1));assert.equal(await field(1).inputValue(),meeting);await reach(check);}
    await check.click();
    const panel=page.getByTestId('answer-feedback-panel');
    await panel.getByRole('heading',{name:marks===2?'Correct':marks===1?'Partly correct':'Not quite',exact:true}).waitFor();
    const times=[Number(speed),Number(meeting)];
    await checkView(first,times[first]);if(i===0)await shot('speed');
    if(i===2)assert.match(await panel.innerText(),/launch, not a second meeting/);
    if(i===4)assert.match(await panel.innerText(),/tolerance/);
    await btn(first?'Speed time':'Meeting time').click();await checkView(1-first,times[1-first]);
    if(i===0)await shot('meeting');
    await btn('Why?').click();await page.getByTestId('answer-explanation').getByText(/traces cross at 3\s+s/).first().waitFor();await page.getByTestId('answer-explanation').getByRole('button',{name:'Hide explanation',exact:true}).click();
    await page.reload();await btn('Close the lesson').waitFor();await checkView(first,times[first]);
    const state=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,key);
    assert.deepEqual(state.marks[id],[marks,2]); assert.deepEqual(state.outcomes,{...prior,[id]:['revealed','assisted','independent'][marks]});
    await btn('Continue').click();await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
    console.log('PASS',width,'Workout',speed,meeting,marks+'/2');
   }
   // A saved 1/1 isn't a two-field 1/2. Don't invent a meeting-time replay from a stale draft.
   await page.evaluate(({key,seed,id})=>{
     const p=JSON.parse(localStorage.getItem(key));
     p.state={...seed,outcomes:{...seed.outcomes,[id]:'independent'},marks:{[id]:[1,1]},
       picks:{[id]:JSON.stringify({speedTime:'3',positionTime:'0'})}};
     localStorage.setItem(key,JSON.stringify(p));
   },{key,seed,id});
   await page.reload();await btn('Continue').waitFor();
   const savedPanel=page.getByTestId('answer-feedback-panel');
   assert.match(await savedPanel.innerText(),/Correct\s+1\s*\/\s*1 mark\./);
   assert.equal(await btn('Meeting time').count(),0);
   assert.equal(await btn('Check both readings').count(),0);
   await btn('Continue').tap();
   await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
   assert.deepEqual(await page.evaluate(({key,id})=>JSON.parse(localStorage.getItem(key)).state.marks[id],{key,id}),[1,1]);
   // The retry shortcut deliberately excludes rubric-authored pairs. Topic practice does serve this pair.
   const before=await page.evaluate(key=>{localStorage.setItem('finished/v1',JSON.stringify(['motion-workout']));return localStorage.getItem(key);},key);
   await page.goto(new URL('/practice/topic-motion-workout',origin).href);
   await btn('Start review').click();
   await reach(page.getByRole('img',{name:/Velocity in metres per second against time/}));
   await reach(field(0));await field(0).fill('3');await reach(field(1));await field(1).fill('0');await reach(btn('Check both readings'));await btn('Check both readings').click();
   await checkView(1,0);await btn('Speed time').click();await checkView(0,3);
   await btn('Continue').click();await page.getByRole('progressbar',{name:'Question 2 of 2'}).waitFor();
   assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),before);assert.deepEqual(errors,[]);
   console.log('PASS',width,'topic practice preserves original lesson');
  }catch(e){console.error((await page.locator('body').innerText()).slice(0,3000));await shot('failed');throw e;}
  finally{await page.close();}
 }
}finally{await browser.close();}
