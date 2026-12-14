// Device-shaped browser checks for stateful page transitions (no production writes).
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
// node scripts/qa/phone-page-state.mjs http://127.0.0.1:8493
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';
const { chromium }=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8493');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM,args:['--no-sandbox']});
async function open(c, lesson, step) {
  const page=await c.newPage(); page.setDefaultTimeout(7500);
  const index=itemsOf(lesson).findIndex(i=>i.kind==='screen'&&i.screen.id===step); assert.ok(index>=0);
  await page.addInitScript(({id,index,revision})=>{
    if(sessionStorage.seeded)return;
    sessionStorage.seeded='1';
    localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
    localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision,updatedAt:2,state:{
      index,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null,
    }}));
  },{id:lesson.id,index,revision:lesson.progressRevision});
  await page.goto(new URL('/lesson/'+lesson.id,origin).href);
  await page.getByRole('button',{name:'Close the lesson',exact:true}).waitFor();
  await page.evaluate(()=>document.fonts.ready);
  return {page,index,read:()=>page.evaluate(id=>JSON.parse(localStorage.getItem('progress/v2/'+id)).state,lesson.id)};
}
async function approach(page, target) {
  for(let turn=0;turn<10&&!await target.isVisible();turn++){
    const next=page.getByTestId('phone-page-next').getByRole('button');
    await next.waitFor(); await next.click(); await page.waitForTimeout(70);
  }
  await target.waitFor();
}
const errors=[];
try {
  for(const [w,h,small] of [[390,844,514],[320,568,374]]) {
    const c=await browser.newContext({viewport:{width:w,height:h},hasTouch:true,colorScheme:w===320?'dark':'light',reducedMotion:'reduce'});
    try {
      const lesson=lessons['average-speed'], step='photo-speed-si';
      const {page,index,read}=await open(c,lesson,step); page.on('pageerror',e=>errors.push(e.message));
      const field=page.getByRole('textbox',{name:'Value and unit',exact:true});
      await approach(page,field);
      await field.fill('1.2'); await field.focus();
      const before=await read();
      await page.setViewportSize({width:w,height:small}); await page.waitForTimeout(180);
      assert.ok(await field.isVisible(), 'editing field did not follow keyboard resize');
      assert.ok(await field.evaluate(e=>document.activeElement===e), 'keyboard focus left the editing field');
      await page.keyboard.type(' m/s'); assert.equal(await field.inputValue(),'1.2 m/s');
      await page.setViewportSize({width:w,height:h}); await page.waitForTimeout(120);
      assert.ok(await field.isVisible());
      assert.equal((await read()).index,index); assert.deepEqual((await read()).outcomes,before.outcomes);
      const back=page.getByRole('button',{name:'Previous part',exact:true});
      if(await back.isVisible()&&await back.isEnabled()) {
        await back.click(); await approach(page,field); assert.equal(await field.inputValue(),'1.2 m/s');
      }
      await page.getByRole('button',{name:'Check answer',exact:true}).click();
      await page.getByText('Correct · 1/1',{exact:true}).first().waitFor();
      assert.equal((await read()).outcomes[step],'independent');
      await page.reload(); await page.getByText('Correct · 1/1',{exact:true}).first().waitFor();
      assert.deepEqual((await read()).outcomes,{[step]:'independent'});
      console.log('PASS',w+'×'+h,'keyboard shrink, typing, optional back, grade and reload');
    } finally { await c.close(); }
  }
  const c=await browser.newContext({viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'});
  try {
    const lesson=lessons['f-ma']; const {page,index,read}=await open(c,lesson,'rocket');
    const start=page.getByRole('button',{name:/^Continue(?: ·|$)/}).first();
    await start.waitFor();
    assert.equal((await start.boundingBox()).y+(await start.boundingBox()).height<=568,true);
    const cover=page.getByTestId('lesson-cover-f-ma');
    assert.equal(await cover.getByRole('button').count(),2);
    assert.ok(await cover.getByText('Step '+(index+1)+' of '+itemsOf(lesson).length,{exact:false}).isVisible());
    assert.equal((await read()).index,index);
    await start.tap();
    await page.getByTestId('lesson-step-f-ma-rocket').waitFor();
    assert.equal((await read()).index,index); assert.deepEqual((await read()).outcomes,{});
    console.log('PASS 320×568 shared link, immediate cover CTA, exact saved checkpoint');
  } finally { await c.close(); }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
