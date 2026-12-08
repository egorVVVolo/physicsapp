// Run against an exported Expo app. No remote sites, learner text or external services.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8500');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const captureDir = process.env.TUTOR_AFTERIMAGE_SCREENSHOTS;
if(captureDir) await mkdir(captureDir,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});

// A fast splash can start *and finish* beneath the old global opening overlay. Poll the
// rendered hit target, not just DOM existence, and observe before the SPA mounts.
function instrument() {
  localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false}));
  const log = window.__tutorIntro = {episodes:[], active:false};
  const sample = t => {
    const el = document.querySelector('[data-testid="tutor-intro"]');
    const skip = el?.querySelector('[aria-label="Skip intro"]');
    const r = skip?.getBoundingClientRect();
    const displayed=Boolean(el && r?.width && r.height && !el.closest('[aria-hidden="true"]') && getComputedStyle(el).visibility!=='hidden');
    if(displayed){
      if(!log.active) { const art=document.querySelector('[data-testid="tutor-afterimage-art"]'); log.episodes.push({start:t,end:null,actionable:0,positions:[],art}); }
      const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      if(top && skip.contains(top)){
        const ep=log.episodes.at(-1); ep.actionable++;
        // Sample actual lens travel inside the SVG, not ancestor translation/fading.
        const matrix=document.querySelector('[data-testid="tutor-exposure-2"]')?.transform?.baseVal;
        if(matrix?.numberOfItems){ const x=Math.round(matrix.getItem(0).matrix.e); if(!ep.positions.includes(x)) ep.positions.push(x); }
      }
    } else if(log.active) log.episodes.at(-1).end=t;
    log.active=displayed;
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const tab=(page,name)=>page.getByRole('tab',{name,exact:true});
const quiet=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const history=page=>page.evaluate(()=>window.__tutorIntro.episodes.map(({art,...ep})=>ep));
async function snapshot(page,name){if(captureDir) await page.screenshot({path:join(captureDir,`${name}.png`),timeout:5000});}
async function fitActions(page,names) {
  for(const name of names){
    const el=button(page,name);await el.waitFor();
    const hit=await el.evaluate(node=>{
      const r=node.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,sw:innerWidth,sh:innerHeight,
        atCenter:node.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
    });
    assert.ok(hit.atCenter && hit.x>=-1 && hit.y>=-1 && hit.x+hit.w<=hit.sw+1 && hit.y+hit.h<=hit.sh+1,`${name} clipped or covered: ${JSON.stringify(hit)}`);
    assert.ok(hit.w>=43.5 && hit.h>=43.5,`Small target: ${name}: ${hit.w} × ${hit.h}`);
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth+1 && document.documentElement.scrollHeight <= innerHeight+1),'Screen requires scrolling');
  const pitch = await page.evaluate(() => {
    const intro = Array.from(document.querySelectorAll('[data-testid="tutor-afterimage"] div')).find(
      n => n.textContent === 'Find the next step in a Motion problem.',
    );
    const action = Array.from(document.querySelectorAll('[role="button"]')).find(
      n => n.textContent === 'Try the braking example',
    );
    return intro && action ? action.getBoundingClientRect().top - intro.getBoundingClientRect().bottom : null;
  });
  assert.ok(pitch !== null && pitch >= 6 && pitch <= 36, `Primary action is detached from the introduction: ${pitch}px`);
}
async function settled(page) {
  await button(page,'Use my own question').waitFor(); await page.evaluate(()=>document.fonts.ready);
  await page.getByTestId('tutor-intro').waitFor({state:'hidden',timeout:3300}); await quiet(page);
}
async function normal(width,height,entry) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'no-preference',colorScheme:width===320?'light':'dark'});
  try {
    page.setDefaultTimeout(6500);
    const failures=[];page.on('pageerror',e=>failures.push(e.message));
    await page.addInitScript(instrument);
    if(entry==='tab'){
      await page.goto(new URL('/learn',origin).href);
      // Global intro is expected on Learn; don't hide it in the test.
      await button(page,'Skip the opening animation').waitFor({state:'hidden',timeout:12000});
      await tab(page,'Tutor').click();
    } else await page.goto(new URL('/tutor',origin).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__tutorIntro?.episodes.some(e=>e.actionable>0),undefined,{timeout:7500});
    if(captureDir && entry==='direct') {
      await page.waitForFunction(()=>window.__tutorIntro.episodes[0].positions.length>=4);
      await snapshot(page,`${width}-opening`);
    }
    await settled(page);
    const episodes=await history(page);assert.equal(episodes.length,1,`${entry}: single automatic entrance`);
    const [{start,end,actionable,positions}]=episodes;
    assert.ok(end!==null && end-start >= 1320 && end-start <= 1900,`Automatic entrance did not settle on time: ${end-start}ms`);
    assert.equal(await page.evaluate(()=>{
      const art=document.querySelector('[data-testid="tutor-afterimage-art"]');
      const surface=art?.parentElement;
      const style=surface && getComputedStyle(surface);
      return art === window.__tutorIntro.episodes[0].art &&
        style?.backgroundColor==='rgba(0, 0, 0, 0)' &&
        parseFloat(style.borderTopWidth)===0 && parseFloat(style.borderTopLeftRadius)===0 &&
        !!art.querySelector('radialGradient');
    }), true, 'Landing framed or replaced the optical scene instead of keeping it on the page');
    assert.ok(actionable>=2,'Skip target was not operable during entrance');
    assert.ok(Math.max(...positions)-Math.min(...positions)>22 && positions.length>=4,`Static splash, not an animated entrance: ${positions}`);
    await fitActions(page,['Replay intro','Use my own question','Try the braking example']);await snapshot(page,`${width}-${entry}-landing`);
    await tab(page,'Learn').click(); await page.waitForURL(/\/learn\/?$/);
    await tab(page,'Tutor').click(); await page.waitForURL(/\/tutor\/?$/);
    await button(page,'Replay intro').waitFor();await quiet(page);assert.equal((await history(page)).length,1,'Intro replayed on tab return');
    await button(page,'Replay intro').click();
    await page.waitForFunction(()=>window.__tutorIntro.episodes.length===2 && window.__tutorIntro.episodes[1].actionable>0);
    const skip=button(page,'Skip intro');await skip.focus();await skip.press('Enter',{timeout:800});await settled(page);
    const manual=(await history(page))[1];assert.ok(manual.end-manual.start < 850,`Skip waited for timeout: ${manual.end-manual.start}ms`);
    assert.equal(await button(page,'Replay intro').evaluate(n=>n===document.activeElement),true,'Keyboard skip lost focus');
    await fitActions(page,['Try the braking example','Use my own question']);
    await button(page,'Use my own question').click();const editor=page.getByRole('textbox',{name:'Your Motion question'});
    await editor.fill('TEST_OPTICAL_DRAFT A toy cart moves east.');await button(page,'Continue to Tutor').click();
    await button(page,'I’m stuck').click();await page.getByTestId('tutor-cue').waitFor();
    assert.equal(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage,location.href]).includes('TEST_OPTICAL_DRAFT')),false);
    await button(page,'Edit question').click();assert.match(await editor.inputValue(),/TEST_OPTICAL_DRAFT/);
    await button(page,'Discard draft').click();await button(page,'Try the braking example').waitFor();
    await button(page,'Try the braking example').click();
    await button(page,'Close example').click();
    await quiet(page);assert.equal((await history(page)).length,2,'Resetting a case replayed the intro');assert.deepEqual(failures,[]);
    console.log(`PASS ${width}×${height} ${entry}: visible first entry (${Math.round(end-start)}ms, ${positions.length} lens positions), return, keyboard replay/skip, CTAs, private draft.`);
  } finally {await page.close();}
}
async function reduced(width,height) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',colorScheme:width===320?'dark':'light'});
  try {
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(instrument);await page.goto(new URL('/tutor',origin).href);await settled(page);
    await fitActions(page,['Use my own question','Try the braking example']);
    assert.equal(await button(page,'Replay intro').isVisible(),false,'Motion-only replay offered under reduced motion');
    await snapshot(page,`${width}-reduced-landing`);
    await button(page,'Try the braking example').click();await button(page,'I’m stuck').click();
    await page.getByTestId('tutor-cue').waitFor();await page.getByTestId('tutor-motion-print').waitFor();
    assert.equal((await history(page)).length,0,'Reduced-motion user saw a flashing entrance');
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}×${height} reduced motion: no intro flash, no motion-only control, example and hint reachable.`);
  } finally {await page.close();}
}
try {for(const [w,h] of [[320,568],[390,844],[768,640],[1280,800]]){await normal(w,h,'direct');await normal(w,h,'tab');await reduced(w,h);}}
finally {await browser.close();}
