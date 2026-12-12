import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8648');
assert.ok(['127.0.0.1','localhost'].includes(origin.hostname));
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const cases = [
  ['measuring-g','systematic','Each time includes the same 30 ms, so the mean also includes 30 ms.'],
  ['another-seat','frame-sign','The lamp is at rest on the platform. Subtract the eastbound train velocity; negative means west.'],
  ['motion-workout','film','The ball has no horizontal velocity relative to the trolley. It keeps moving horizontally relative to the ground.'],
];
try {
  for (const [width,height,colorScheme] of [[320,568,'dark'],[390,844,'light']]) for (const [id,screenId,answer] of cases) {
    const lesson=lessons[id], key='progress/v2/'+id;
    const items=itemsOf(lesson), index=items.findIndex(i=>i.kind==='screen'&&i.screen.id===screenId);
    const question=lesson.skillCheck.find(q=>q.id===screenId);
    assert.ok(index>=0 && question?.kind==='response' && 'criterion' in question.answer);
    const page=await browser.newPage({viewport:{width,height},colorScheme,reducedMotion:'reduce',isMobile:true,hasTouch:true});
    page.setDefaultTimeout(7500);
    page.on('pageerror',err=>{process.exitCode=1; console.error(err);});
    await page.addInitScript(({key,progress})=>{
      if(sessionStorage.seeded)return;
      sessionStorage.seeded='1';
      localStorage.setItem(key,JSON.stringify(progress));
    },{key,progress:{v:2,lessonId:id,revision:lesson.progressRevision,updatedAt:Date.now(),state:{...startState,index}}});
    const btn=name=>page.getByRole('button',{name,exact:true});
    const next=page.getByRole('button',{name:/^(Next part|View next part)$/});
    const prev=btn('Previous part');
    const body=page.getByTestId('phone-page-body');
    const settled=()=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));});
    const visibleEnabled=async node=>await node.isVisible()&&await node.isEnabled();
    async function forwardTo(node) {
      for(let attempts=0;attempts<12;attempts++) {
        await settled();
        if(await node.isVisible())return node;
        if(await visibleEnabled(next)) await next.tap();
        else await page.waitForTimeout(70);
      }
      await node.waitFor(); return node;
    }
    const checkFit=async label=>{
      await settled();
      const [ch,sh,fallback]=await body.evaluate(el=>[el.clientHeight,el.scrollHeight,Boolean(el.querySelector('[data-testid="phone-page-fallback"]'))]);
      assert.ok(ch>0 && sh<=ch+3 && !fallback,`${width} ${id} ${label}: ${sh}/${ch} fallback ${fallback}`);
    };
    try {
      await page.goto(new URL('/lesson/'+id,origin).href);
      const entry=page.getByRole('textbox',{name:'Your explanation'});
      await (await forwardTo(entry)).fill(answer);
      await (await forwardTo(btn('Compare with mark point'))).tap();
      await (await forwardTo(btn('My explanation covers this'))).tap();
      await page.getByRole('heading',{name:'Self-assessed · 1/1',exact:true}).waitFor();
      await settled();
      for(let j=0;j<8&&await visibleEnabled(prev);j++){await prev.tap(); await settled();}
      let sawAnswer=false, sawQuestion=false, sawCriterion=false;
      for(let j=0;j<8;j++){
        await checkFit('settled page '+j);
        if(await entry.isVisible()) {sawAnswer=true;assert.equal(await entry.inputValue(),answer);assert.equal(await entry.isEditable(),false);}
        if(await page.getByText(question.prompt,{exact:true}).isVisible())sawQuestion=true;
        if(await page.getByText(question.answer.criterion,{exact:true}).isVisible())sawCriterion=true;
        if(!await visibleEnabled(next))break;
        await next.tap(); await settled();
      }
      assert.ok(sawAnswer&&sawQuestion&&sawCriterion,`all review pages remain reachable at ${width} in ${id}`);
      const state=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state,key);
      assert.equal(state.outcomes[screenId],'independent');
      console.log('PASS',width,id,'preserves self-mark, prompt, written answer and rubric without scrolling.');
    } finally {await page.close();}
  }
} finally {await browser.close();}
