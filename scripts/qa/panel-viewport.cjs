// Run against a local Expo static export, using an installed Playwright development browser.
const assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const origin=new URL(process.argv[2]||'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
async function exercise(browser,width,motion,path) {
  const page=await browser.newPage({viewport:{width,height:width===320?568:844},reducedMotion:motion});
  try {
    const tangent=path==='/lesson/position-graph';
    if(tangent) await page.addInitScript(()=>localStorage.setItem('progress/v2/position-graph', JSON.stringify({
      v:2, lessonId:'position-graph', revision:2, updatedAt:1, state:{index:3,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null}
    })));
    await page.goto(new URL(path,origin).href,{waitUntil:'domcontentloaded'});
    if(path==='/lesson/f-ma') await page.getByRole('button',{name:'Start',exact:true}).click();
    const practice=path.startsWith('/practice');
    const exit=page.getByRole('button',{name:practice?'Leave the practice':'Close the lesson',exact:true});
    await exit.waitFor();
    const samples=await page.evaluate(()=>new Promise(resolve=>{
      const trace=[];
      const t=performance.now();
      function frame(){
        trace.push(document.documentElement.scrollWidth);
        if(performance.now()-t<700) requestAnimationFrame(frame); else resolve(trace);
      } frame();
    }));
    assert.equal(Math.max(...samples),width,`${path} at ${width}px, motion=${motion}: document width during entrance`);
    await page.evaluate(()=>window.scrollTo(45,0));
    assert.equal(await page.evaluate(()=>window.scrollX),0,'Page moved sideways');
    const skip=page.getByRole('button',{name:'Skip the opening animation'});await skip.waitFor({state:'hidden',timeout:12000});
    if(practice){
      const input=page.getByRole('textbox').first();
      await input.fill('3 m/s');assert.equal(await input.inputValue(),'3 m/s');
      assert.equal(await input.evaluate(e=>document.activeElement===e),true,'Focused field lost focus');
      const check=page.getByRole('button',{name:'Check answer',exact:true});
      await check.click();await page.getByText('Correct · 1/1',{exact:true}).first().waitFor();
    }else if(tangent){
      const handle=page.getByLabel('Turn the line',{exact:true}); await handle.focus();
      const before=await handle.getAttribute('aria-valuenow');
      await handle.press('ArrowUp'); await page.waitForFunction(old=>document.querySelector('[aria-label="Turn the line"]').getAttribute('aria-valuenow')!==old,before);
      assert.ok(await handle.evaluate(e=>document.activeElement===e),'Graph handle lost focus');
      const rect=await handle.boundingBox(); assert.ok(rect && rect.x>=0 && rect.x+rect.width<=width,'Handle clipped');
    }else{
      await exit.focus();
      assert.equal(await exit.evaluate(e=>document.activeElement===e),true,'Close no longer focusable');
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    console.log('PASS',width,motion,path);
  } finally { await page.close(); }
}
(async()=>{
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try {
    for(const width of [320,390]) for(const motion of ['no-preference','reduce'])
      for(const path of ['/lesson/another-seat','/lesson/f-ma','/practice/transfer-elapsed','/lesson/position-graph'])
        await exercise(browser,width,motion,path);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
