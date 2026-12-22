// Home -> actual lesson actions -> Leave -> Home Continue, from a legacy in-progress step.
// All fixtures live in disposable local contexts. No real learner's storage is accessed.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8438');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const red = process.argv.includes('--before');
const specs = [
  ['distance-direction','endpoint-vector',['Draw the displacement','Predict a shortcut'],'Both','Distance only','Try the shortcut','Original detour. 20 m','Shorter detour. 16 m','Choose a direction'],
  ['position-graph','read-slope',['4 m','Check','Try a slower run'],'Twice as steep','Half as steep','Plot the second run','4-second run. 2 m/s','8-second run. 1 m/s','Look for a stop'],
  ['velocity-graph','turn',['Right of start','Check prediction','Find the return area','Compare the totals','Try a stronger return'],'West of start','At the start','Overlay the new return','Smaller return area. +4 m','Matching areas. 0 m','Check the reasoning'],
];
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
try {
  for (const [width,height] of red ? [[1250,800]] : [[1250,800],[390,844]]) {
    for (const [id,step,opening,miss,right,run,original,changed,next] of specs) {
      const lesson = lessons[id], key = 'progress/v2/'+id;
      const index = itemsOf(lesson).findIndex(i=>i.kind==='screen' && i.screen.id===step);
      const c = await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
      const p=await c.newPage(); p.setDefaultTimeout(7500);
      const errors=[]; p.on('pageerror',err=>errors.push(err.message));
      const b=name=>p.getByRole('button',{name,exact:true}).filter({visible:true}).last();
      const img=name=>p.getByRole('img',{name,exact:true}).filter({visible:true}).last();
      const press=async name=>{ try {await b(name).click();} catch(err){console.error(id,name,await p.locator('body').innerText());throw err;} };
      const previous='{"v":2,"lessonId":"another-seat","state":{"index":2,"finished":false,"picks":{},"wrong":{},"outcomes":{}},"updatedAt":1}';
      const history='[{"at":174,"ms":21000,"outcomes":{"photo-speed-si":"assisted"},"marks":{"photo-speed-si":[0,1]}}]';
      await p.addInitScript(({key,id,revision,state,index,previous,history})=>{
        if(sessionStorage.getItem('seed-once')) return;
        sessionStorage.setItem('seed-once','1');
        localStorage.setItem('app-tour/v2','done');localStorage.setItem('app-guide/v1','done');
        localStorage.setItem('profile/v1',JSON.stringify({onboarded:true,exam:null}));
        localStorage.setItem('progress/v2/another-seat',previous);localStorage.setItem('runs/v1/average-speed',history);
        localStorage.setItem(key,JSON.stringify({v:2,lessonId:id,revision,state:{...state,index},updatedAt:Date.now()}));
      },{key,id,revision:lesson.progressRevision,state:startState,index,previous,history});
      const leave=async()=>{await press('Close the lesson');await press('Leave');await p.getByRole('tab',{name:'Home',exact:true}).click();await b('Continue').waitFor();};
      const read=()=>p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
      try {
        await p.goto(origin.href);await press('Continue');
        for(const label of opening) await press(label);
        await img(original).waitFor();assert.equal(await b(run).isDisabled(),true);
        await leave();await press('Continue');
        await img(original).or(b(opening[0])).first().waitFor();
        if(red){assert.ok(await b(opening[0]).isVisible());assert.equal(await b(run).isVisible(),false);console.log('RED',id,'expected',run,'actual',opening[0]);continue;}
        await img(original).waitFor();assert.equal(await b(run).isDisabled(),true);
        const choice = width===1250 ? miss : right;
        await press(choice);await p.reload();await img(original).waitFor();
        assert.equal(await b(run).isEnabled(),true);assert.equal(await b(choice).getAttribute('aria-pressed'),'true');assert.equal(await img(changed).count(),0);
        await press(run);await img(changed).waitFor();
        await p.getByText(width===1250?'You chose: '+choice:'Your prediction fits',{exact:true}).last().waitFor();
        await press('Show original');await img(original).waitFor();
        await leave();await p.reload();await press('Continue');
        await img(original).waitFor();await b('Show change').waitFor();await press('Show change');
        await img(changed).waitFor();await leave();await press('Continue');await img(changed).waitFor();
        await press(next);await p.waitForFunction(([k,i])=>JSON.parse(localStorage.getItem(k)).state.index===i+1,[key,index]);
        const out=(await read()).state;
        for(const name of ['picks','wrong','outcomes'])assert.deepEqual(out[name],{});
        assert.equal(out.marks,undefined);assert.equal(out.stillTrial,undefined);
        assert.equal(await p.evaluate(()=>localStorage.getItem('runs/v1/average-speed')),history);
        assert.equal(await p.evaluate(()=>localStorage.getItem('progress/v2/another-seat')),previous);
        assert.deepEqual(errors,[]);console.log('PASS',width,id,choice);
      } finally {await c.close();}
    }
  }
} finally {await browser.close();}
