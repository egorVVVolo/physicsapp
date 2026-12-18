// Run against a local Expo production export. Never scroll controls into view:
// the first compact frame must already show the evidence, question and choices.
const assert = require('node:assert/strict');
const { chromium, devices } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { open } = require('./material-player.cjs');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname), 'Use a local export');

async function compact(browser, lesson, key) {
  const ctx = await browser.newContext({...devices['iPhone SE'], viewport:{width:320,height:568},
    deviceScaleFactor:1, colorScheme:'dark', reducedMotion:'reduce'});
  try {
    const page = await ctx.newPage();
    await page.addInitScript(() => {
      const resize = () => {
        if (!document.documentElement) return;
        observer.disconnect();
        const style = document.createElement('style');
        style.textContent = 'html,body,#root,#root *{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}';
        document.documentElement.append(style);
      };
      const observer = new MutationObserver(resize);
      observer.observe(document,{subtree:true,childList:true});
      resize();
    });
    await open(page, origin, lesson, key, 'dark');
    const active = page.locator(':not([inert],[inert] *)');
    const check = page.getByRole('button',{name:'Check',exact:true}).and(active);
    assert.equal(await check.count(),1,'Check must be on the initial question page, not behind Next part');
    assert.ok(await check.isDisabled(), 'no answer selected');
    const footer = await check.boundingBox();
    assert.ok(footer && footer.y+footer.height<=568.5 && footer.height>=44);
    const image = page.getByRole('img',{name:lesson==='hooke'?/spring/i:/rubber-band/i}).and(active);
    const heading = page.getByRole('heading',{name:lesson==='hooke'?/pull/i:/work/i}).and(active);
    for(const loc of [image,heading]) {
      const b = await loc.boundingBox();
      assert.ok(b && b.y>=0 && b.y+b.height<=footer.y+1,'prompt and evidence must fit before Check');
    }
    const radios = page.getByRole('radio').and(active);
    assert.equal(await radios.count(),4);
    for (let i=0;i<4;i++) {
      const radio = radios.nth(i);
      const b = await radio.boundingBox();
      assert.ok(b && b.x>=0 && b.x+b.width<=320.5 && b.height>=44 &&
        b.y>=0 && b.y+b.height<=footer.y+1, 'unclipped 44px option '+i);
      const x=b.x+b.width/2, y=b.y+b.height/2;
      assert.ok(await radio.evaluate((el,[x,y])=>el.contains(document.elementFromPoint(x,y)),[x,y]));
      await page.touchscreen.tap(x,y);
      await page.waitForFunction(index=>[...document.querySelectorAll('[role=radio]')].filter(el=>!el.closest('[inert]'))[index]?.getAttribute('aria-checked')==='true',i);
      assert.ok(await check.isEnabled(), 'picking must not check the answer automatically');
    }
    const outcome=await page.evaluate(([lesson,key])=>JSON.parse(localStorage['progress/v2/'+lesson]).state.outcomes[key]??null,[lesson,key]);
    assert.equal(outcome,null);
    console.log('PASS',lesson,key,'four visible, hittable choices without scrolling or automatic grading');
  } finally { await ctx.close(); }
}

(async()=>{
  const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try { await compact(browser,'hooke','pull'); await compact(browser,'strain-energy','curve'); }
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
