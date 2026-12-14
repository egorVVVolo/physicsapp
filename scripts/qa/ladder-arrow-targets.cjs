// Real rendered arrow tips must pick the same answer a learner sees on the paper.
// Run against a local Expo export using Playwright; profiles and saves are disposable.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:8081');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const names = ['at right angles to the wall, away from it','at right angles to the ladder','straight up the wall'];

async function run(browser, layout) {
  const [width,height,colorScheme,reducedMotion] = layout;
  const touch = width <= 320;
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion, hasTouch: touch });
  page.setDefaultTimeout(7500);
  try {
    const {lessons} = await import('../../src/content/lessons.ts');
    const lesson = lessons['free-body'];
    const i = lesson.story.findIndex(s=>s.id==='wall');
    assert.ok(i >= 0);
    await page.addInitScript(({index, revision}) => localStorage.setItem('progress/v2/free-body', JSON.stringify({
      v:2, lessonId:'free-body', revision, updatedAt:1, state:{index,picks:{},outcomes:{},wrong:{},activeMs:100,lastAt:null,finished:false},
    })),{index:i,revision:lesson.progressRevision});
    await page.goto(new URL('/lesson/free-body?from=home',origin).href);
    await page.getByTestId('lesson-step-free-body-wall').waitFor();
    const skip = page.getByRole('button', { name: 'Skip the opening animation', exact: true });
    if (await skip.isVisible()) await skip.click();
    await page.evaluate(() => document.fonts.ready);
    const radio = name=>page.getByRole('radio',{name,exact:true});
    await radio(names[0]).waitFor();
    // Wait for the figure's pen to finish before checking the real rendered tips.
    await page.waitForFunction(label=>{
      const tips=Array.from(document.querySelector('[aria-label="'+label+'"]')?.parentElement.querySelectorAll('svg polygon[fill="none"]')??[]);
      return tips.length===3&&tips.every(tip=>{for(let node=tip;node?.closest('svg');node=node.parentElement){if(Number(getComputedStyle(node).opacity)<.98)return false;}return true;});
    },names[0]);
    await page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const measure=()=>page.evaluate(names=>{
      const target = name => document.querySelector('[aria-label="'+name+'"]');
      const svg=target(names[0]).parentElement.querySelector('svg');
      const pick=(x,y)=>document.elementFromPoint(x,y)?.closest('[role=radio]')?.getAttribute('aria-label')||null;
      const bounds=names.map(n=>{const r=target(n).getBoundingClientRect();return [r.x,r.y,r.width,r.height];});
      const points=[...svg.querySelectorAll('polygon[fill="none"]')].map(e=>{
        const [x,y]=e.getAttribute('points').split(' ')[0].split(',').map(Number);
        const point=new DOMPoint(x,y).matrixTransform(e.getScreenCTM());
        const neighbours=[-3,0,3].flatMap(dy=>[-3,0,3].map(dx=>pick(point.x+dx,point.y+dy)));
        return {x:point.x,y:point.y,neighbours};
      });
      return {bounds,points};
    },names);
    for (let i=0;i<names.length;i++) {
      // The picked-answer caption can wrap on a narrow phone. Read the
      // current drawing, not screen coordinates from before that tap.
      const coords=await measure();
      assert.equal(coords.points.length,names.length);
      const point=coords.points[i];
      assert.deepEqual(point.neighbours, Array(9).fill(names[i]), `${width}px arrow ${names[i]} sends its pictured tip to the wrong choice`);
      assert.ok(coords.bounds[i][2]>=44 && coords.bounds[i][3]>=44,'Tap target shrank below 44px');
      if (touch) await page.touchscreen.tap(point.x,point.y);
      else await page.mouse.click(point.x,point.y);
      await page.waitForFunction(label => document.querySelector('[aria-label="' + label + '"]')?.getAttribute('aria-checked') === 'true', names[i]);
      await page.waitForTimeout(130);
    }
    if (process.env.QA_SHOTS) await page.screenshot({path: process.env.QA_SHOTS+'/ladder-'+width+'.png'});
    await radio(names[0]).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(label => document.querySelector('[aria-label="' + label + '"]')?.getAttribute('aria-checked') === 'true', names[0]);
    const check = page.getByRole('button',{name:'Check',exact:true}).filter({visible:true});
    const turn = page.getByTestId('phone-page-next').getByRole('button')
      .or(page.getByRole('button',{name:'View next part',exact:true})).first();
    for (let part=0;part<6;part++) {
      await page.locator('body').ariaSnapshot();
      if (await check.isVisible()) break;
      if (await turn.isVisible()) await turn.click();
      await page.waitForTimeout(170);
    }
    await check.click();
    await page.getByText(/^Correct!?$/).first().waitFor();
    console.log('PASS',width,reducedMotion,'three pictured tips, 44px targets, keyboard, correct grade');
  } finally { await page.close(); }
}
(async()=>{
  const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try {for(const layout of [[280,568,'dark','reduce'],[320,568,'dark','reduce'],[390,844,'light','no-preference']])await run(b,layout);}
  finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
