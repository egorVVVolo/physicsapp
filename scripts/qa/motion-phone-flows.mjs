// Real routes and disposable progress. Tests authored substeps as well as Frame's page turns.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome node scripts/qa/motion-phone-flows.mjs http://127.0.0.1:8493
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { motionLessons } from '../../src/content/motion/index.ts';
import { alternateReading, motionReading } from '../../src/content/motion/phone-reading.ts';
import { itemsOf } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8493');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname));
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM, args:['--disable-dev-shm-usage']});
let inspected = 0;
try {
  for (const [width,height] of [[320,568],[390,844]]) {
    const ctx = await browser.newContext({viewport:{width,height}, hasTouch:true,
      colorScheme:width === 320 ? 'dark' : 'light', reducedMotion:width === 320 ? 'reduce' : 'no-preference'});
    const page = await ctx.newPage(), errors=[];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    // Keep storage across reloads: re-opening an answered card must not restore its marks as a new attempt.
    await page.addInitScript(() => {
      const q = new URLSearchParams(location.search), id = location.pathname.split('/').pop();
      if (!q.has('qa-step')) return;
      const marker = 'seed/' + id + '/' + q.get('qa-step');
      if (sessionStorage.getItem(marker)) return;
      sessionStorage.setItem(marker,'1');
      localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false, haptics:false}));
      localStorage.setItem('progress/v2/' + id,JSON.stringify({v:2, lessonId:id,
        revision:q.has('qa-rev') ? Number(q.get('qa-rev')) : undefined,updatedAt:Date.now(),
        state:{index:Number(q.get('qa-index')),outcomes:{}, wrong:{}, picks:{},finished:false,activeMs:100,lastAt:null}}));
    });
    const button = name => page.getByRole('button', {name,exact:typeof name === 'string'});
    async function settle() {
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      await page.waitForTimeout(100);
    }
    async function open(id, step) {
      const lesson=motionLessons.find(l=>l.id===id);
      assert.ok(lesson);
      const index=itemsOf(lesson).findIndex(i=>i.kind==='screen' && i.screen.id === step);
      assert.ok(index>=0);
      const u=new URL('/lesson/'+id,origin);
      u.searchParams.set('qa-step',step);u.searchParams.set('qa-index',index);
      if(lesson.progressRevision!==undefined)u.searchParams.set('qa-rev',lesson.progressRevision);
      await page.goto(u.href,{waitUntil:'domcontentloaded'});
      await button('Close the lesson').waitFor();
      await button('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
      await settle();
    }
    async function inspect(label) {
      await settle();
      const state=await page.evaluate(()=>{
        const scrollable = [...document.querySelectorAll('body *')].filter(e => e instanceof HTMLElement &&
          e.checkVisibility({opacityProperty:true,visibilityProperty:true}) && e.clientHeight>20 &&
          ['auto','scroll'].includes(getComputedStyle(e).overflowY) && !/^(TEXTAREA|INPUT)$/.test(e.tagName) &&
          e.scrollHeight-e.clientHeight>3);
        return {overflow:scrollable.map(e=>[(e.dataset.testid||e.tagName),e.scrollHeight-e.clientHeight]),
          width:document.documentElement.scrollWidth};
      });
      assert.equal(state.width,width,label);assert.deepEqual(state.overflow,[],label);assert.deepEqual(errors,[],label); inspected++;
    }
    async function reach(loc,label) {
      for (let i=0;i<8;i++) {
        await inspect(label);
        if(await loc.isVisible())return;
        const next=page.getByTestId('phone-page-next');
        if(!await next.isVisible())break;
        await next.click();
      }
      assert.ok(await loc.isVisible(),'Unreachable: '+label);
    }
    async function tap(name) {const loc=button(name);await reach(loc,String(name));await loc.click();}
    async function snapshot(label) {
      await inspect(label);
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0,label);
      if (process.env.QA_SHOTS) {
        await page.waitForTimeout(300);
        await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'-'+label+'.png'});
      }
    }
    async function checkpoint(id) {
      return page.evaluate(id => {
        const {index, outcomes, picks, marks, wrong}=JSON.parse(localStorage.getItem('progress/v2/'+id)).state;
        return {index, outcomes, picks, marks, wrong};
      },id);
    }
    await open('motion-workout','inspection');
    const clock=page.getByRole('img',{name:/480 metres in 80 seconds.*40 seconds.*120 metres in 30 seconds/});
    await clock.waitFor();
    const settledTotal=page.getByText('600 m in 150 s',{exact:true});
    assert.equal(await settledTotal.count(),0);
    const widths=await clock.locator('svg rect').evaluateAll(rects=>rects.map(r=>Number(r.getAttribute('width'))));
    const total=widths.reduce((sum,w)=>sum+w,0);
    assert.deepEqual(widths.map(w=>Math.round(150*w/total)),[80,40,30]);
    await snapshot('inspection');
    const correct=width===390;
    await page.getByRole('textbox').fill(correct?'4 m/s':'5 m/s');
    await tap('Check answer');
    await settledTotal.waitFor();
    assert.ok(await clock.isVisible());
    assert.equal(await page.getByTestId('phone-page-indicator').count(),0);
    await snapshot('inspection-graded');
    assert.deepEqual((await checkpoint('motion-workout')).marks.inspection,[correct?1:0,1]);
    await tap('Continue');
    await page.getByTestId('lesson-step-motion-workout-encoder').waitFor();
    assert.equal(await clock.count(),0);
    await reach(page.getByText(/graph shows a velocity recording/),'original encoder prompt');
    await snapshot('encoder');
    await open('distance-direction','endpoint-vector');
    await tap('Draw the displacement');
    const harbourStart=await checkpoint('distance-direction');
    for (const [metres,action] of [[20,'Shorten detour'],[16,'Original detour']]) {
      await page.getByRole('img',{name:new RegExp('displacement.*12 metres east.*detour.*'+metres+' metres','i')}).waitFor();
      await snapshot('detour-'+metres);
      assert.equal(await button('Predict a shortcut').isVisible(),true);
      await tap(action);
    }
    await tap('Predict a shortcut');
    await tap('Distance only');
    await tap('Try the shortcut');
    await snapshot('shortcut-prediction');
    assert.deepEqual(await checkpoint('distance-direction'),harbourStart);
    for(const [id,step,label] of [['another-seat','rule','Switch camera'],['adding-vectors','geometry','Draw the resultant'],['one-clock','components','Find the range']]) {
      await open(id,step);
      const pages=motionReading(id,step);
      for(let i=0;i<2;i++) {
        await page.getByRole('heading',{name:pages[i].title,exact:true}).waitFor();await inspect(id+'/'+i);
        const fig=await page.getByRole('img',{name:pages[i].description,exact:true}).boundingBox();
        assert.ok(fig && fig.width>=width-40 && fig.y>=0 && fig.y+fig.height<=height);
        const pager=page.getByTestId('phone-page-next');
        const reading=pages[i].formula
          ? page.getByRole('math',{name:pages[i].formula.spoken,exact:true})
          : page.getByText(pages[i].body.replaceAll('**',''),{exact:true});
        const action=button(i===0 ? label : 'Continue');
        if(await pager.isVisible()) {
          // A full-size diagram plus formula can need a second phone part.
          // Don't allow this on either of the short worked examples, or at 390 px.
          assert.equal(id,'one-clock',id+'/'+i);
          assert.equal(width,320,id+'/'+i);
          await page.getByTestId('phone-page-indicator').getByText('Part 1 of 2').waitFor();
          assert.equal(await action.isVisible(),false);
          assert.equal(await reading.isVisible(),false);
          await pager.click();
          await inspect(id+'/'+i+'/formula part');
          await page.getByTestId('phone-page-indicator').getByText('Part 2 of 2').waitFor();
        }
        assert.ok(await reading.isVisible(),id+'/'+i+'/worked explanation');
        assert.ok(await action.isVisible(),id+'/'+i+'/continue');
        assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
        if(i===0)await tap(label);
      }
      const alt=alternateReading(pages[1].figure), before=await checkpoint(id);
      assert.ok(alt);
      await snapshot(id+'-original');
      await tap(alt.label);
      await page.getByRole('img',{name:alt.page.description,exact:true}).waitFor();
      await snapshot(id+'-compare');
      const reading=alt.page.formula
        ? page.getByRole('math',{name:alt.page.formula.spoken,exact:true})
        : page.getByText(alt.page.body,{exact:true});
      await reach(reading,id+' alternate explanation');
      assert.equal(await button('Continue').isVisible(),true,id);
      await tap('Original');await page.getByRole('heading',{name:pages[1].title,exact:true}).waitFor();
      await tap(alt.label);
      assert.deepEqual(await checkpoint(id),before,'Comparing models must never change attempts, grades or progress');
      await tap('Back');await page.getByRole('heading',{name:pages[0].title,exact:true}).waitFor();
      await tap(label);await tap('Continue');await page.getByRole('heading',{name:pages[1].title,exact:true}).waitFor({state:'hidden'});
    }
    await open('adding-vectors','path');
    await tap(/^Point A,/);await tap('Check point');await tap(/^Point B,/);await tap('Check point');
    await tap('Move arrow 2 to the tip');await tap('Draw the resultant');await tap('Read the angle');await tap('Draw it on paper');
    await open('adding-vectors','project');
    await tap('North');await tap('Check prediction');await tap('East');await tap('Check prediction');
    assert.ok(await button('Continue').isDisabled());
    await tap('45°');await tap('Continue');
    await open('adding-vectors','relabel');
    await tap('Change');await tap('Check prediction');await tap('Stay the same');await tap('Check prediction');await tap('Mark angle from north');
    await tap('From east');await tap('From north');await tap('Continue');
    for(const [id,step,first,second,expected] of [
      ['motion-workout','same-speed-or-place',['Time at the same speed','3'],['Time at the same place again','6 s','6 m','Enter a number in seconds.'],'Correct'],
      ['one-clock','tray-transfer',['Time to reach tray height','0,335','-1','Time cannot be negative.'],['Horizontal distance at tray height','0.804 m','1 s','Enter a number in metres.'],'Correct'],
      ['adding-vectors','scaled-route',['Resultant length','4.58','−1','Length cannot be negative.'],['Angle anticlockwise from east','41°','365°','Use an angle from 0° to 360°.'],'Partly correct'],
    ]) {
      await open(id,step);
      for (const [label,value,invalid,cue] of [first,second]) {
        const input = page.getByRole('textbox',{name:label,exact:true});await reach(input,label);
        if (invalid) {
          await input.fill(invalid); await inspect(label+' format');
          const message=page.getByText(cue,{exact:true});
          assert.ok(await message.isVisible(),label+' must explain why checking is disabled');
          if (invalid.endsWith('°')) assert.equal(await page.getByText('°',{exact:true}).count(),0,'do not repeat a typed unit');
          assert.ok(await input.evaluate(node=>document.activeElement===node),label+' kept focus');
          assert.equal(await button('Why?').count(),0);
          if (label === second[0]) {
            const check=button('Check both readings');await reach(check,'invalid pair');
            assert.ok(await check.isDisabled());
            const key='progress/v2/'+id;
            await page.waitForFunction(({key,step,invalid})=>JSON.parse(localStorage.getItem(key))?.state.picks[step]?.includes(invalid),{key,step,invalid});
            const state=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,key);
            assert.ok(!state.marks?.[step] && !state.outcomes[step] && !state.wrong[step]);
            await page.reload();await button('Close the lesson').waitFor();
            await reach(input,label+' restored');
            assert.equal(await input.inputValue(),invalid);
            assert.ok(await message.isVisible(),label+' restored the format help');
          }
        }
        await input.fill(value);
        if(cue)assert.equal(await page.getByText(cue,{exact:true}).count(),0);
      }
      await tap('Check both readings');await page.getByText(expected,{exact:true}).first().waitFor();
      await inspect('graded '+step);
      await page.reload();await button('Close the lesson').waitFor();await button('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
      await page.getByText(expected,{exact:true}).first().waitFor();await inspect('restored '+step);
      assert.equal(await button('Check both readings').isVisible(),false);
      await tap('Continue');
    }
    await ctx.close();
  }
} finally { await browser.close(); }
console.log('PASS Motion worked pairs, vector predictions, three signed/paired grade flows at 320 and 390 px:',inspected,'interactions/layouts');
