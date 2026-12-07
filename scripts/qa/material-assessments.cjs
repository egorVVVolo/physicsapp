// Exercise measured evidence in the real lesson player. Requires a local Expo web export and Playwright.
// node scripts/qa/material-assessments.cjs http://127.0.0.1:8240
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname), 'Use a local export; this test seeds disposable progress.');

const questions = [
  { lesson:'hooke', id:'side-by-side', image:/Two identical vertical spring/, forbidden:/1\.5 newton|1\.5 cm/, picks:['1.5 N','100 N m⁻¹'], exam:true },
  { lesson:'strain-energy', id:'band', image:/Force against extension/, forbidden:/triangle|area|three times/, picks:['3 times as much'], radio:true },
  { lesson:'young', id:'halved', image:/Unloaded samples/, forbidden:/stress|strain|extension|modulus/, picks:['The stress, the strain and the Young modulus'], radio:true },
  { lesson:'material-graphs', id:'breaking', image:/End-on view of a circular copper wire/, forbidden:/radius|area|0\.30/, picks:['3.40 × 10⁸ Pa','0.00060 m'] },
  { lesson:'strain-energy', id:'curve', image:/Rubber-band loading graph/, forbidden:/area|shad/, picks:['The area under the curve, by counting squares'], radio:true, reveal:true },
];

async function seed(context, lesson, index, mode) {
  await context.addInitScript(({ lesson,index,mode }) => {
    if (sessionStorage.materialFixture) return;
    sessionStorage.materialFixture = '1';
    localStorage.setItem('prefs/v1',JSON.stringify({ mode, sound:false, haptics:false }));
    localStorage.setItem('progress/v2/'+lesson,JSON.stringify({v:2,lessonId:lesson,updatedAt:1,state:{
      index,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null,
    }}));
  }, { lesson,index,mode });
}

async function exercise(browser, q, index, width, height, mode, motion) {
  const ctx=await browser.newContext({...devices['iPhone SE'],viewport:{width,height},colorScheme:mode,reducedMotion:motion,deviceScaleFactor:1});
  try {
    await seed(ctx,q.lesson,index,mode);
    const page=await ctx.newPage(), errors=[];
    page.on('pageerror', e=>errors.push(e.message));
    await page.goto(new URL('/lesson/'+q.lesson,origin).toString(),{waitUntil:'domcontentloaded'});
    const cover=page.getByRole('button',{name:/^Continue ·/});
    await cover.waitFor();
    await page.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'detached'});
    // The known root-shell #418 can predate the cover in an older export. Do not ignore any errors in the exercise.
    const bootErrors=errors.splice(0);
    for(const error of bootErrors) assert.match(error,/Minified React error #418/);
    if(bootErrors.length) console.warn('Root hydration warning, before entering',q.lesson,q.id);
    await cover.click();
    const diagram=page.getByRole('img',{name:q.image});
    const check=page.getByRole('button',{name:'Check',exact:true});
    await diagram.waitFor(); await check.waitFor(); await page.evaluate(()=>document.fonts.ready);
    // The normal player may scroll 700 ms after entry; test the settled position, not a transient frame.
    await page.waitForTimeout(1400);
    assert.ok(await check.isDisabled());
    const b=await diagram.boundingBox(), footer=await check.boundingBox();
    assert.ok(b.width>190 && b.x>=0 && b.x+b.width<=width+1 && b.y>=0 && b.y+b.height<=footer.y+1,JSON.stringify({b,footer,width,q:q.id}));
    assert.ok(footer.height>=44 && footer.y+footer.height<=height+1);
    const description=await diagram.getAttribute('aria-label');
    assert.doesNotMatch(description,q.forbidden);
    if(q.reveal) {
      assert.match(description,/line is curved/);
      assert.equal(await page.getByText('each square: 2 cm × 1 N = 0.02 J').count(),0);
    }
    for(const name of q.picks) await page.getByRole(q.radio?'radio':'button',{name,exact:true}).click();
    await check.click();
    if(q.exam) {
      await page.getByRole('button',{name:'Next part'}).click();
      for(const name of ['3.0 N','0.015 m']) await page.getByRole('button',{name,exact:true}).click();
      await check.click();
      await page.waitForFunction(()=>JSON.parse(localStorage.getItem('progress/v2/hooke')).state.marks['side-by-side.b']?.[0]===1);
      const marks=await page.evaluate(()=>JSON.parse(localStorage.getItem('progress/v2/hooke')).state.marks);
      assert.deepEqual(marks['side-by-side.a'],[2,2]); assert.deepEqual(marks['side-by-side.b'],[1,1]);
    } else {
      await page.waitForFunction(({lesson,id})=>JSON.parse(localStorage.getItem('progress/v2/'+lesson)).state.outcomes[id]==='independent',{lesson:q.lesson,id:q.id});
    }
    if(q.reveal) {
      await page.getByText('each square: 2 cm × 1 N = 0.02 J',{exact:true}).waitFor();
      assert.match(await diagram.getAttribute('aria-label'),/is shaded/);
    }
    assert.deepEqual(errors,[]); console.log('PASS',width,q.lesson,q.id);
  } finally { await ctx.close(); }
}

(async()=>{
  const { lessons }=await import('../../src/content/lessons.ts');
  const { itemsOf }=await import('../../src/session/logic.ts');
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try {
    for(const profile of [[320,568,'dark','reduce'],[390,844,'light','no-preference']]) {
      for(const q of questions) {
        const index=itemsOf(lessons[q.lesson]).findIndex(item=>item.screen?.id===q.id);
        assert.notEqual(index,-1); await exercise(browser,q,index,...profile);
      }
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
