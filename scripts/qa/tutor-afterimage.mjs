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
      n => n.getAttribute('data-testid') === 'tutor-purpose',
    );
    const action = Array.from(document.querySelectorAll('[role="button"]')).find(
      n => n.textContent === 'Try Step Clinic',
    );
    return intro && action ? action.getBoundingClientRect().top - intro.getBoundingClientRect().bottom : null;
  });
  assert.ok(pitch !== null && pitch >= 6 && pitch <= 36, `Primary action is detached from the introduction: ${pitch}px`);
}
async function settled(page) {
  await button(page,'Self-check a question').waitFor(); await page.evaluate(()=>document.fonts.ready);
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
      await tab(page,'Practice').click();
      await page.getByRole('button',{name:/^Tutor\b/}).click();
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
    await fitActions(page,['Back','Try Step Clinic','Self-check a question','Braking example','Not now']);
    await snapshot(page,`${width}-${entry}-landing`);
    assert.equal(await button(page,'Replay intro').count(),0);
    assert.equal(await page.getByRole('tab').count(),0);
    assert.match(await page.getByTestId('tutor-purpose').innerText(),/first wrong step/i);
    assert.doesNotMatch(await page.locator('body').innerText(),/Get unstuck|Scripted preview|AI or uploads/);
    await button(page,'Not now').click();
    await page.waitForURL(/\/revise\/?$/);
    await page.getByRole('button',{name:/^Tutor\b/}).click();
    await settled(page);
    assert.equal((await history(page)).length,1,'Intro replayed on return');
    await page.reload(); await settled(page);
    assert.equal((await history(page)).length,0,'Intro replayed after reload');
    assert.equal(await page.evaluate(()=>localStorage.getItem('tutor/example/v1')),null);
    await fitActions(page,['Back','Try Step Clinic','Self-check a question','Braking example']);
    assert.deepEqual(failures,[]);
    console.log(`PASS ${width}×${height} ${entry}: visible first entry (${Math.round(end-start)}ms, ${positions.length} lens positions), Back, restored visit, CTAs.`);
  } finally {await page.close();}
}
async function reduced(width,height) {
  const page=await browser.newPage({viewport:{width,height},reducedMotion:'reduce',colorScheme:width===320?'dark':'light'});
  try {
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(instrument);await page.goto(new URL('/tutor',origin).href);await settled(page);
    await fitActions(page,['Try Step Clinic','Self-check a question','Braking example']);
    assert.equal(await button(page,'Skip intro').isVisible(),false);
    await snapshot(page,`${width}-reduced-landing`);
    await button(page,'Braking example').click();
    await page.getByTestId('tutor-motion-print').waitFor();
    assert.equal((await history(page)).length,0,'Reduced-motion user saw a flashing entrance');
    await button(page,'Back').click();
    await button(page,'Braking example').waitFor();
    assert.equal(await page.evaluate(()=>localStorage.getItem('tutor/example/v1')),'1');
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}×${height} reduced motion: no intro flash, no motion-only control, example and return reachable.`);
  } finally {await page.close();}
}
async function enlarged() {
  const page=await browser.newPage({viewport:{width:320,height:568},colorScheme:'dark',reducedMotion:'reduce'});
  try {
    await page.addInitScript(instrument);
    await page.goto(new URL('/tutor',origin).href); await settled(page);
    // Stress real wrapping, independently of RN's native font-scale setting.
    await page.addStyleTag({content:'div[dir=auto],span[dir=auto]{font-size:29px!important;line-height:39px!important}'});
    await quiet(page);
    await fitActions(page,['Back','Try Step Clinic','Self-check a question','Braking example','Not now']);
    const lens=await page.getByTestId('tutor-afterimage-art').boundingBox();
    const purpose=await page.getByTestId('tutor-purpose').boundingBox();
    const title=await page.getByRole('heading',{name:'Check your reasoning'}).boundingBox();
    assert.ok(lens && title && purpose && lens.height>=60 && lens.y+lens.height<=title.y && title.y+title.height<=purpose.y,'Lens or words clipped at larger type');
    await snapshot(page,'320-enlarged');
    console.log('PASS 320×568 dark, enlarged text: optics, purpose and both routes fit.');
  } finally {await page.close();}
}
async function skipKeyboard() {
  const page=await browser.newPage({viewport:{width:375,height:667}, reducedMotion:'no-preference'});
  try {
    await page.addInitScript(instrument);
    await page.goto(new URL('/tutor',origin).href,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>window.__tutorIntro?.episodes.some(e=>e.actionable>0));
    const skip=button(page,'Skip intro');
    await skip.focus();
    assert.equal(await button(page,'Try Step Clinic').count(),0, 'Action reachable behind opening');
    await skip.press('Enter',{timeout:800}); await settled(page);
    const [manual]=await history(page);
    assert.ok(manual.end-manual.start < 1000,`Skip waited for timeout: ${manual.end-manual.start}ms`);
    assert.equal(await button(page,'Try Step Clinic').evaluate(n=>n===document.activeElement),true,'Keyboard skip lost focus');
    assert.equal(await page.evaluate(()=>localStorage.getItem('tutor/example/v1')),null);
    console.log('PASS 375×667: keyboard skip, hidden actions, visible focus.');
  } finally { await page.close(); }
}
try {await skipKeyboard();await enlarged();for(const [w,h] of [[320,568],[390,844],[768,640],[1280,800]]){await normal(w,h,'direct');await normal(w,h,'tab');await reduced(w,h);}}
finally {await browser.close();}
