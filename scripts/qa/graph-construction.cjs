// Run against a local Expo web export in fresh, isolated browser profiles.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8955/physicsapp/');
assert(['127.0.0.1','localhost','[::1]'].includes(origin.hostname));
const graphKey = 'fieldwork/graph-workbench/v1';

async function walk(browser, width, which) {
  const phone = width === 390;
  const ctx = await browser.newContext({viewport:{width,height:phone?844:720},hasTouch:phone,isMobile:phone,reducedMotion:'reduce'});
  try {
    const p = await ctx.newPage(), errors=[];
    p.on('pageerror', e => errors.push(e.message));
    p.setDefaultTimeout(7500);
    const exposed = p.locator(':not([inert], [inert] *)');
    const active = loc => loc.and(exposed).filter({visible:true}).first();
    const id = name => active(p.getByTestId(name));
    const role = (r,name) => active(p.getByRole(r,{name,exact:typeof name==='string'}));
    const stable = () => p.evaluate(async()=>{ await document.fonts.ready; for(let i=0;i<3;i++)await new Promise(requestAnimationFrame); });
    async function press(loc) {
      await loc.waitFor(); await loc.and(p.locator(':not([aria-disabled=true])')).waitFor();
      if(phone)await loc.tap(); else { await loc.focus(); await p.keyboard.press('Enter'); }
      await stable();
    }
    const hit = name=>press(id(name));
    const repeat = async(name,count)=>{for(let i=0;i<count;i++)await hit(name);};
    const protectedRecords = () => p.evaluate(k=>Object.entries(localStorage).filter(([name])=>name!==k).sort(),graphKey);
    await p.goto(origin.href);
    await hit('app-tour-skip'); await press(role('tab','Practice')); await id('revise-screen').waitFor();
    const more=role('button',/^More(?: practice options)?$/i);
    await id('fieldwork-entry').or(more).first().waitFor();
    if(!await id('fieldwork-entry').isVisible())await press(more);
    await hit('fieldwork-entry'); await hit('graph-shelf'); await id('case-'+which).waitFor();
    const before = await protectedRecords();
    await hit('case-'+which); await hit('graph-alt'); await hit('graph-cursor-plus');
    await hit('graph-primary');
    const stage = which==='stage-light';
    // Make a distinct edit that is deliberately insufficient; retry must retain it.
    await hit(stage?'graph-riseEnd-plus':'graph-start-plus');
    await hit('graph-primary'); await hit('graph-primary');
    await id(stage?'graph-brakeStart-minus':'graph-end-minus').waitFor();
    await p.reload(); await id(stage?'graph-brakeStart-minus':'graph-end-minus').waitFor();
    if(stage)await hit('graph-brakeStart-minus');
    else {await repeat('graph-start-plus',5);await repeat('graph-end-minus',2);}
    await hit('graph-primary'); await hit('graph-primary');
    const inverse=stage?'mark':'length';
    await id('graph-'+inverse+'-plus').waitFor();
    await repeat('graph-'+inverse+'-plus',stage?9:7);
    await hit('graph-primary'); await hit('graph-primary');
    await id('case-'+which).waitFor();
    assert.deepEqual(await protectedRecords(),before); assert.deepEqual(errors,[]);
    console.log('PASS',width,which,'incorrect edit → retained retry after reload → correct construction and inverse problem; no course records changed');
  } finally { await ctx.close(); }
}
(async()=>{const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined});
  try { for(const w of [390,1250])for(const id of ['stage-light','rail-sensors'])await walk(browser,w,id); }
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
