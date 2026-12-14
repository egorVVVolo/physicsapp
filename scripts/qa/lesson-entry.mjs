// Web entry smoke for active course lessons, not a substitute for solving their questions.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = await import('../../src/content/course.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname), 'Use a local Expo export and disposable preferences.');
const executablePath = process.env.PLAYWRIGHT_CHROMIUM;
const rows = course.levels.flatMap(level => level.lessons.filter(r => r.ready).map(r => ({ ...r, level: level.id })));
const matrix = [[320,568,'dark','reduce'],[390,844,'light','no-preference']];
const browser = await chromium.launch(executablePath ? { executablePath } : {});
let hits=0;
try {
 for (const [width,height,colorScheme,reducedMotion] of matrix) {
  const ctx=await browser.newContext({viewport:{width,height},colorScheme,reducedMotion});
  await ctx.addInitScript(()=>localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false})));
  for (const row of rows) {
   const page = await ctx.newPage(); page.setDefaultTimeout(7500);
   const serious=[], failedHttp=[];
   page.on('pageerror', e => { if (!/Minified React error #418/.test(e.message)) serious.push(e.message); });
   page.on('response', r => {if(new URL(r.url()).origin === origin.origin && r.status()>=400 && !/favicon/.test(r.url())) failedHttp.push(new URL(r.url()).pathname+' '+r.status());});
   try {
    const res=await page.goto(new URL('/lesson/'+row.id, origin).href,{waitUntil:'domcontentloaded'});
    assert.equal(res.status(),200);
    const close=page.getByRole('button',{name:'Close the lesson',exact:true});
    await close.waitFor();
    await page.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'hidden',timeout:12000});
    if(row.level!=='motion') {
      await page.getByRole('heading',{name:row.title,exact:true}).waitFor();
      const scene = page.getByTestId('lesson-scene-' + row.id);
      assert.ok(await scene.isVisible(), 'missing current course illustration');
      const box = await scene.locator('svg').first().boundingBox();
      assert.ok(box && box.width > 0 && box.height > 0, 'empty course illustration');
      const cover = page.getByTestId('lesson-cover-' + row.id);
      assert.equal(await cover.getByRole('button').count(), 2, 'one Close and one Start');
      assert.ok(await scene.getAttribute('aria-label'), 'an equivalent description of the scene');
      assert.ok(box.width >= width * 0.7 && box.height >= 128, 'small or missing scene');
      // Check the ink, not just the SVG container. Nested trolley transforms
      // and the short phone's height cap can both shrink a nominal 22pt label.
      const faults = await scene.locator('svg').first().evaluate(svg => {
        const view = svg.getBoundingClientRect(), ink = svg.getBBox(), m = svg.getScreenCTM();
        const bad = Array.from(svg.querySelectorAll('text')).filter(el => {
          const t = el.getScreenCTM();
          return parseFloat(getComputedStyle(el).fontSize) * Math.hypot(t.a, t.b) < 17.99;
        }).map(el => el.textContent);
        if (m.e + ink.x * m.a < view.left - 1 || m.f + ink.y * m.d < view.top - 1 ||
            m.e + (ink.x + ink.width) * m.a > view.right + 1 || m.f + (ink.y + ink.height) * m.d > view.bottom + 1)
          bad.push('cropped drawing');
        return bad;
      });
      assert.deepEqual(faults, [], 'cover text below 18pt or artwork outside the plate: ' + faults.join(', '));
      const start = cover.getByRole('button',{name:'Start',exact:true});
      const link = await start.boundingBox();
      assert.ok(link && link.height >= 44 && link.width >= 44 && link.y + link.height <= height, 'Start unavailable');
      assert.equal(await cover.getByTestId('phone-page-indicator').count(), 0, 'unnecessary paging');
      await close.focus();
      await page.keyboard.press('Tab');
      assert.ok(await start.evaluate(el => el === document.activeElement), 'Start must be next after Close');
      if (width === 320) await page.keyboard.press('Enter');
      else await start.click();
    }
    const checkpoint = page.locator('[data-testid^="lesson-step-' + row.id + '-"]').first();
    await checkpoint.waitFor();
    // Entry screens should orient learners even before audio or captions.
    const headings=await page.getByRole('heading').allTextContents();
    assert.ok(headings.some(s => s.trim()), 'no accessible heading after lesson launch');
    const widthState=await page.evaluate(()=>({ view:innerWidth, doc:document.documentElement.scrollWidth }));
    assert.equal(widthState.doc,widthState.view,'horizontal viewport overflow');
    assert.deepEqual(serious,[]); assert.deepEqual(failedHttp,[]);
    const btn=await close.boundingBox(); assert.ok(btn.width>=44&&btn.height>=44, 'close below 44px');
    console.log(JSON.stringify({ok:true,id:row.id,width,first:headings[0]})); hits++;
   }catch(e){console.log(JSON.stringify({ok:false,id:row.id,width,error:e.message.slice(0,320),serious,failedHttp}));}
   await page.close();
  }
  await ctx.close();
 }
} finally { await browser.close(); }
console.log(`${hits}/${rows.length*matrix.length} active lesson entry checks passed`);
if(hits!==rows.length*matrix.length)process.exitCode=1;
