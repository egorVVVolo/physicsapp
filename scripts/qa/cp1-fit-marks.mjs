import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { freeFall as lesson } from '../../src/content/motion/modelling.ts';
import { motionRefs } from '../../src/content/motion/outline.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

// Seed only the previous checkpoints. Use the actual Learn → Continue entry,
// graph controls, input, check, Why?, reload and Continue for the skill itself.
const origin = new URL(process.argv[2] || 'http://127.0.0.1:48194');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const key='progress/v2/'+lesson.id, index=itemsOf(lesson).findIndex(i=>i.kind==='screen'&&i.screen.id==='fit');
assert.ok(index>=0);
const completed=motionRefs.slice(0,motionRefs.findIndex(r=>r.id===lesson.id)).map(r=>r.id);
const cases=[['4.9 m/s²',/matches the line’s gradient/],['9.25 m/s²',/two outer drops/],['9.25 m/s',/requested unit/],['6.5 m/s²',/rise/i],['9.8 m/s²',/gradient is half/]];
try {
  for(const [width,height] of [[320,568],[390,844]]){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,colorScheme:width===320?'dark':'light',reducedMotion:width===320?'reduce':'no-preference'});
    page.setDefaultTimeout(7500);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const button=name=>page.getByRole('button',{name,exact:true});
    const frame=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const dismissLaunch=async()=>{
      const skip=button('Skip the opening animation');
      if(await skip.isVisible()) await skip.tap();
      await skip.waitFor({state:'hidden',timeout:11000});
    };
    const fit=async()=>{
      await page.waitForFunction(()=>{const b=document.querySelector('[data-testid="phone-page-body"]');return b&&b.scrollHeight<=b.clientHeight+3&&document.documentElement.scrollHeight<=innerHeight+1;});
      assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
    };
    const reach=async node=>{
      await page.evaluate(()=>document.fonts.ready);await frame();
      for(let n=0;n<8&&!await node.isVisible();n++){await page.getByTestId('phone-page-next').getByRole('button').click();await frame();}
      await node.waitFor();await fit();
    };
    const read=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state,key);
    const shot=async label=>{if(process.env.QA_SHOTS)await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'-'+label+'.png'});};
    try {
      await page.addInitScript(({key,lessonId,revision,index,state,completed})=>{
        if(sessionStorage.seeded)return;
        sessionStorage.seeded='1';
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
        localStorage.setItem('finished/v1',JSON.stringify(completed));
        localStorage.setItem('course/v1','mechanics-materials');
        localStorage.setItem(key,JSON.stringify({v:2,lessonId,revision,updatedAt:Date.now(),state:{...state,index}}));
      },{key,lessonId:lesson.id,revision:lesson.progressRevision,index,state:startState,completed});
      await page.goto(origin.href);
      const learn=page.getByRole('tab',{name:'Learn',exact:true});await learn.waitFor();
      await dismissLaunch();await learn.click();
      if(await button('Open course map').isVisible())await button('Open course map').click();
      await page.getByRole('button',{name:/^Free fall and measuring g, /,pressed:true}).waitFor();
      const resume=await page.waitForFunction(()=>Array.from(document.querySelectorAll('button,[role=button]')).find(el=>{
        if(el.textContent.trim()!=='Continue'||el.closest('[inert]'))return false;
        const r=el.getBoundingClientRect();return r.width>0&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
      }));
      await resume.asElement().click();await button('Close the lesson').waitFor();
      for(const [i,[entry,cue]] of cases.entries()){
        if(i){
          await page.evaluate(({key,index,state})=>{const s=JSON.parse(localStorage.getItem(key));s.state={...state,index};localStorage.setItem(key,JSON.stringify(s));},{key,index,state:startState});
          await page.reload();await button('Close the lesson').waitFor();await dismissLaunch();
        }
        const graph=page.getByRole('img',{name:/Crosses are individual drops/});
        await reach(graph);
        assert.match(await graph.getAttribute('aria-label'),/Point A: 0.04 seconds squared, 0.196 metres/);
        if(!i)await shot('fit');
        await button('Recorded drops').click();
        assert.equal(await button('Recorded drops').getAttribute('aria-pressed'),'true');
        assert.match(await graph.getAttribute('aria-label'),/Drop 1: 0.02 seconds squared, 0.120 metres.*Drop 5: 0.18 seconds squared, 0.860 metres/);
        assert.doesNotMatch(await graph.getAttribute('aria-label')+' '+await graph.innerText(),/9\.8|9\.25|4\.9/);
        const title=await graph.getByText('Drop height (m)').boundingBox();
        const last=await graph.getByText(/^Drop 5 /).boundingBox();
        assert.ok(title && last && title.y+title.height<=last.y+1,'drop label overlaps axis title');
        if(!i)await shot('drops');
        await button('Fitted line').click();assert.equal(await button('Fitted line').getAttribute('aria-pressed'),'true');
        assert.deepEqual((await read()).outcomes,{});assert.equal(await button('Why?').count(),0);
        const input=page.getByRole('textbox',{name:'Value and unit'});await reach(input);
        await input.fill(entry);await button('Check answer').click();
        const correct=i===cases.length-1, panel=page.getByTestId('answer-feedback-panel');
        const verdict=panel.getByRole('heading',{name:correct?'Correct · 1/1':'Not correct · 0/1',exact:true});
        await verdict.waitFor();await panel.getByText(cue).last().waitFor();await fit();
        // On compact phones a verdict opens next to the pupil's input.
        // Revisiting the plot must keep both tabs and the axes in view.
        const inspectPlot=async()=>{
          await frame();
          const previous=button('Previous part');
          for(let n=0;n<5 && await previous.isVisible() && await previous.isEnabled();n++){
            await previous.click(); await frame();
          }
          await graph.waitFor();
          await fit();
          for(const tab of ['Recorded drops','Fitted line']){
            const box=await button(tab).boundingBox();
            assert.ok(box && box.height>=44 && box.y+box.height<=(await panel.boundingBox()).y+1);
            await button(tab).click();await frame();await fit();
          }
          const picture=await graph.boundingBox();
          assert.ok(picture && picture.width>=width-40 && picture.height>=170 && picture.y>=0);
          await shot('fit-reviewed-'+i);
          const next=button('View next part');
          for(let n=0;n<5 && await next.isVisible();n++){
            await next.click();await frame();await fit();
          }
          assert.ok(await input.isVisible());
        };
        await inspectPlot();
        await panel.getByRole('button',{name:'Why?',exact:true}).click();
        const why=page.getByTestId('answer-explanation');await why.getByText(/9\.8\s+m\/s²/).last().waitFor();
        await why.getByRole('button',{name:'Hide explanation'}).click();await page.reload();
        await verdict.waitFor();await dismissLaunch();await panel.getByText(cue).last().waitFor();
        await inspectPlot();
        assert.deepEqual((await read()).outcomes,{fit:correct?'independent':'revealed'});
        await panel.getByRole('button',{name:'Continue',exact:true}).click();
        await page.waitForFunction(({key,index})=>JSON.parse(localStorage.getItem(key)).state.index===index+1,{key,index});
        console.log('PASS',width+'×'+height,entry);
      }
      assert.deepEqual(errors,[]);
    }catch(error){console.error((await page.locator('body').innerText()).slice(0,2000));await shot('failed');throw error;}
    finally{await page.close();}
  }
}finally{await browser.close();}
