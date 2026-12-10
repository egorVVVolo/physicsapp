import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { motionRefs } from '../../src/content/motion/outline.ts';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8791');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const lesson = lessons['motion-workout'], id = 'runway-clearance', key = 'progress/v2/' + lesson.id;
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === id);
assert.ok(index >= 0);
const prior = Object.fromEntries(lesson.skillCheck.slice(0,lesson.skillCheck.findIndex(s=>s.id===id)).map(s=>[s.id,'independent']));
const seed = {...startState,index,outcomes:prior};
const samples = [
  ['19.62 m', /drop from release/], ['5.38 m', /height above the floor/],
  ['2 m', /travel time/], ['2 s', /requested unit: m/], ['2.38 m', /vertical gap/],
];
try {
  for (const [width, height] of [[320,568],[390,844]]) {
    const page = await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,colorScheme:width===320?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const btn = name => page.getByRole('button',{name,exact:true});
    const field = page.getByRole('textbox',{name:'Value and unit'});
    const diagram = page.getByRole('img',{name:/Side view, not to scale/});
    const fit = async () => {
      await page.waitForFunction(() => {
        const b = document.querySelector('[data-testid="phone-page-body"]');
        return b && b.scrollHeight <= b.clientHeight + 3 && document.documentElement.scrollHeight <= innerHeight+1;
      });
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
    };
    const shot = async name => {
      if(process.env.QA_SHOTS) await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'-'+name+'.png'});
    };
    const reach = async target => {
      for(let n=0;n<6 && !await target.isVisible();n++) {
        const next = page.getByTestId('phone-page-next').getByRole('button');
        await next.click(); await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      }
      await target.waitFor(); await fit();
    };
    try {
      await page.addInitScript(({key,index,id,revision,state,finished}) => {
        if(sessionStorage.seeded)return;
        sessionStorage.seeded='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('finished/v1',JSON.stringify(finished));
        localStorage.setItem('course/v1','mechanics-materials');
        localStorage.setItem(key,JSON.stringify({v:2,lessonId:id,revision,updatedAt:Date.now(),state:{...state,index}}));
      },{key,index,id:lesson.id,revision:lesson.progressRevision,state:seed,finished:motionRefs.slice(0,motionRefs.findIndex(r=>r.id===lesson.id)).map(r=>r.id)});
      await page.goto(origin.href);
      const learn=page.getByRole('tab',{name:'Learn',exact:true}); await learn.waitFor();
      await btn('Skip the opening animation').waitFor({state:'hidden',timeout:11000}); await learn.click();
      if(await btn('Open course map').isVisible()) await btn('Open course map').click();
      await page.getByRole('heading',{name:'Motion workout',exact:true}).waitFor();
      const resume = await page.waitForFunction(() => Array.from(document.querySelectorAll('button,[role=button]')).find(el => {
        if(el.textContent.trim()!=='Continue' || el.closest('[inert]')) return false;
        const r=el.getBoundingClientRect();return r.width>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      await resume.asElement().click(); await btn('Close the lesson').waitFor(); await page.evaluate(()=>document.fonts.ready);
      for(const [i,[entry,cue]] of samples.entries()) {
        // Fresh independent attempt for every case; all navigation and marking below is through UI.
        if(i) {
          await page.evaluate(({key,index,state}) => {
            const saved=JSON.parse(localStorage.getItem(key));saved.state={...state,index};
            localStorage.setItem(key,JSON.stringify(saved));
          },{key,index,state:seed});
          await page.reload(); await btn('Close the lesson').waitFor();
        }
        await reach(diagram);
        const description=await diagram.getAttribute('aria-label');
        assert.match(description,/25 metres above.*8 metres per second.*3-metre wall.*16 metres/);
        assert.doesNotMatch(description+' '+await diagram.innerText(), /2\.38|19\.62|5\.38|after 2 s/);
        assert.equal(await btn('Why?').count(),0);
        if(!i)await shot('sketch');
        await reach(field); await field.fill(entry); await btn('Check answer').click();
        const correct=i===samples.length-1, panel=page.getByTestId('answer-feedback-panel');
        const verdict=panel.getByRole('heading',{name:correct?'Correct · 1/1':'Not correct · 0/1',exact:true});
        await verdict.waitFor();await panel.getByText(cue).last().waitFor();await fit();
        assert.doesNotMatch(await panel.innerText(),/2\.38|5\.38|19\.62/);
        if(!i)await shot('cue');
        await panel.getByRole('button',{name:'Why?',exact:true}).click();
        const explanation=page.getByTestId('answer-explanation');
        await explanation.getByText(/16 ÷ 8 = 2\s+s.*19\.62\s+m.*Height above floor:.*5\.38\s+m.*Gap above wall:.*2\.38\s+m/s).waitFor();
        if(!i) await shot('why');
        await explanation.getByRole('button',{name:'Hide explanation'}).click();await page.reload();
        await verdict.waitFor();await panel.getByText(cue).last().waitFor();
        const saved=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).state,key);
        assert.deepEqual(saved.outcomes,{...prior,[id]:correct?'independent':'revealed'});assert.equal(saved.wrong[id]?.length??0,correct?0:1);
        await panel.getByRole('button',{name:'Continue',exact:true}).click();
        await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
        console.log('PASS',width+'×'+height,entry);
      }
      assert.deepEqual(errors,[]);
    } catch(e) {console.error((await page.locator('body').innerText()).slice(0,2000));await shot('failed');throw e;}
    finally {await page.close();}
  }
} finally {await browser.close();}
