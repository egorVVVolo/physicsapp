// Regress the static first paint AND the hydrated tree. Delay only the local JS bundle.
// node scripts/qa/launch-motion.cjs http://127.0.0.1:8240 [--baseline]
const assert = require('node:assert/strict');
const { chromium }=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin=new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname),'Use a disposable local export.');
const baseline=process.argv.includes('--baseline');
const label='Skip the opening animation';
const selector='[aria-label="'+label+'"]';

async function exercise(browser, path, mode, motion, action) {
  const reduced=motion==='reduce';
  const context=await browser.newContext({viewport:{width:390,height:844},colorScheme:mode,reducedMotion:motion});
  const page=await context.newPage(),found=[];
  page.on('pageerror',err=>found.push(err.message));
  page.on('console',msg=>{if(msg.type()==='error' && /hydration|#418|hydrate/i.test(msg.text()))found.push(msg.text())});
  let release;
  const gate=new Promise(resolve=>{release=resolve});
  try {
    await page.route(/\.js(?:\?|$)/,async route=>{await gate;await route.continue().catch(()=>{});});
    await page.goto(new URL(path,origin).toString(),{waitUntil:'commit'});
    const skip=page.locator(selector);
    await skip.waitFor({state:'attached'});
    const pre=await skip.isVisible();
    assert.equal(pre,baseline||!reduced,'static skip visibility '+[path,mode,motion]);
    if(reduced && !baseline) {
      assert.equal(await page.getByRole('button',{name:label}).count(),0,'hidden from accessibility tree');
      assert.equal(await skip.evaluate(el=>{el.focus();return document.activeElement===el}),false,'cannot steal focus');
    }
    await page.evaluate(sel=>{
      window.launchProbe={visibleFrames:0};
      function tick(){
        const el=document.querySelector(sel);
        if(el && el.getClientRects().length && getComputedStyle(el).visibility!=='hidden')window.launchProbe.visibleFrames++;
        if(!window.launchProbe.stop)requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    },selector);
    release();
    await page.waitForLoadState('domcontentloaded');
    if(action==='skip') {
      await page.waitForTimeout(140);
      await skip.focus();assert.equal(await skip.evaluate(el=>document.activeElement===el),true);
      await skip.press('Enter');
    }
    const start=Date.now();
    await skip.waitFor({state:'detached',timeout:8000});
    const doneMs=Date.now()-start;
    if(action==='skip')assert.ok(doneMs<1300,'keyboard skip should not wait for the full animation');
    if(action==='auto')assert.ok(doneMs>=850 && doneMs<6000,'unchanged automatic handoff: '+doneMs+' ms');
    await page.waitForTimeout(180);
    const frames=await page.evaluate(()=>{window.launchProbe.stop=true;return window.launchProbe.visibleFrames});
    if(reduced && !baseline)assert.equal(frames,0,'no visible intro frame');
    if(!reduced)assert.ok(frames>0,'regular intro still draws');
    if(baseline && reduced){
      assert.ok(found.some(e=>/#418|hydration/i.test(e)),found);
      for(const error of found)assert.match(error,/#418|hydration/i);
    }else assert.deepEqual(found,[],'no React hydration or page errors');
    if(path==='/') {
      await page.getByRole('tab',{name:'Learn',exact:true}).click();
      await page.getByRole('button',{name:/Open course map/}).waitFor();
    }
    console.log(JSON.stringify({path,mode,motion,action,staticOverlay:pre,visibleFrames:frames,doneMs,hydrationErrors:found.length}));
  } finally {release();await context.close();}
}

(async()=>{
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try {
    for(const mode of ['light','dark']){
      for(const path of ['/lesson/density-upthrust','/']){
        await exercise(browser,path,mode,'reduce','none');
        await exercise(browser,path,mode,'no-preference',path==='/'?'skip':'auto');
      }
    }
  }finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
