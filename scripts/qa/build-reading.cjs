// Verifies an untouched figure is not taken away by a delayed scroll. Run against
// a local static export: PREVIEW_ORIGIN=http://127.0.0.1:8081 node scripts/qa/build-reading.cjs
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:8081';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(new URL(origin).hostname),'local test artifact only');
const button = (page, name) => page.getByRole('button', { name, exact: true });
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const preference = mode => mode === 'reduce' ? 'dark' : 'light';

function seed(page, lesson, screen, mode, index, revision) {
  return page.addInitScript(({ lesson, screen, mode, index, revision }) => {
    localStorage.setItem('prefs/v1', JSON.stringify({mode,sound:false,haptics:false}));
    localStorage.setItem('progress/v2/'+lesson,JSON.stringify({v:2,lessonId:lesson,revision,updatedAt:1,state:{index,picks:{},outcomes:{},wrong:{},activeMs:100,lastAt:null,finished:false}}));
    localStorage.setItem('finished/v1', JSON.stringify([lesson]));
    localStorage.setItem('memory/v1', JSON.stringify({v:1,cards:{[lesson+'/'+screen]:{s:1,d:5,n:2,seen:'2026-01-01',lapses:1,last:'revealed'}},slips:[]}));
  }, { lesson, screen, mode, index, revision });
}
async function position(values) {
  return values.evaluate(node => {
    for(let p=node.parentElement;p;p=p.parentElement) {
      if(/^(scroll|auto)$/.test(getComputedStyle(p).overflowY)) {
        const panel=p.getBoundingClientRect(), row=node.getBoundingClientRect();
        return {y:p.scrollTop, max:p.scrollHeight-p.clientHeight,first:row.top-panel.top,visible:row.top+22<=panel.bottom};
      }
    }
    throw Error('Could not locate scrolling activity panel');
  });
}
async function run(b, entry, width, height, motion, kind, route) {
  const page=await b.newPage({viewport:{width,height},colorScheme:preference(motion),reducedMotion:motion});
  const {lesson,card}=entry;
  try {
    await seed(page,lesson,card.id,preference(motion),entry.index,entry.revision);
    await page.goto(new URL(route==='lesson'?'/lesson/'+lesson:'/practice/mistakes',origin).href);
    if(route==='lesson')await page.getByRole('button',{name:/^Continue(?: ·|$)/}).first().click();
    else await button(page,'Start review').click();
    const values=page.locator('[aria-label="Values"]');
    await values.waitFor({state:'attached',timeout:8000}).catch(async e=>{throw Error('Missing values on '+lesson+'/'+card.id+': '+(await page.locator('body').innerText()).slice(0,600),{cause:e})});
    await page.getByRole('button',{name:'Skip the opening animation'}).waitFor({state:'hidden',timeout:12000});
    const jump=button(page,'Choose values');
    const check=button(page,'Check');
    if (await page.getByTestId('phone-lesson-frame').count()) {
      // A reading page is not a swipe-to-reveal surface on phones. Inspect it
      // before and AFTER the old auto-follow delay; turning it must not place
      // or grade anything, and Choose values must still transfer keyboard focus.
      await page.evaluate(()=>document.fonts.ready); await pause(140);
      const label=() => page.getByTestId('phone-page-indicator').allTextContents();
      const initial=await label(); await pause(720);
      assert.deepEqual(await label(),initial,'untouched diagram/page advanced by itself');
      const body=page.getByTestId('phone-page-body');
      assert.equal(await body.evaluate(e=>e.scrollTop),0,'reading page self-scrolled');
      let jumpUsed=false;
      for(let part=0;part<10&&!await values.isVisible();part++){
        const next=page.getByTestId('phone-page-next').getByRole('button');
        const text=(await next.innerText()).trim();
        if(text==='Choose values') {
          assert.equal(kind,'figure','ordinary build got a diagram cue');
          jumpUsed=true;
        } else assert.equal(text,'Next part');
        await next.focus(); await page.keyboard.press('Enter'); await pause(75);
      }
      await values.waitFor();
      assert.equal(await page.locator('[aria-label$=", placed"]').count(),0,'a page turn changed the equation');
      const first=values.getByRole('button').first();
      if (jumpUsed) {
        assert.ok(await first.evaluate(e => e === document.activeElement), 'jump must focus a value');
        // Moving focus is not permission to remove this chip from the tab order.
        await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
        assert.ok(await first.evaluate(e => e === document.activeElement), 'first value unreachable on return');
      }
      await first.focus(); await page.keyboard.press('Enter');
      await page.waitForFunction(()=>document.querySelector('[aria-label$=", placed"]'));
      assert.equal(await jump.count(),0,'stale Choose values after intentional placement');
      assert.ok(await check.isDisabled(),'one placed value did not complete this multi-box equation');
      const y=await body.evaluate(e=>({h:e.clientHeight,v:e.scrollHeight,y:e.scrollTop}));
      assert.ok(y.v<=y.h+2 && !y.y, 'value selection should fit the phone: '+JSON.stringify(y));
      if(process.env.QA_SHOTS)await page.screenshot({path:process.env.QA_SHOTS+'/'+[lesson,card.id,width,motion,route].join('-')+'.png'});
      console.log('PASS',lesson,card.id,width,motion,kind,route,'paged keyboard build');
      return;
    }
    await pause(1500);
    const untouched=await position(values);
    if(width===320)assert.ok(untouched.max>0, 'Fixture must overflow to expose unwanted scroll');
    if(process.env.QA_SHOTS)await page.screenshot({path:process.env.QA_SHOTS+'/'+[lesson,card.id,width,motion,route].join('-')+'.png'});
    if(kind==='figure') {
      assert.equal(untouched.y,0,'Untouched diagram moved away');
      if(!untouched.visible) {
        assert.equal(await jump.count(),1,'Offscreen values lack a usable cue');
        await jump.focus(); await page.keyboard.press('Enter');
        await page.waitForFunction(()=>document.querySelector('[aria-label="Values"]')?.contains(document.activeElement));
        const first=await values.getByRole('button').first().getAttribute('aria-label');
        assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('aria-label')), first);
        assert.equal(await page.getByRole('button',{name: /, placed$/}).count(),0,'Jump placed a value');
        // Keyboard can operate the first value even when it is a plausible distractor.
        await page.keyboard.press('Enter');
        await page.getByRole('button',{name: /, placed$/}).first().waitFor();
        await pause(550);
        assert.ok((await position(values)).y>0,'Intentional placement did not follow');
        assert.equal(await jump.count(),0,'Stale reading cue after a placement');
      }else{
        assert.equal(await jump.count(),0,'Unnecessary cue while values are already visible');
        await values.getByRole('button').first().click();
        await page.getByRole('button',{name:/, placed$/}).first().waitFor();
      }
    } else {
      assert.equal(await jump.count(),0,'No-figure activity got a diagram cue');
      assert.ok(Math.abs(untouched.max-untouched.y)<1.1 && untouched.visible,'No-figure activity lost its ordinary scroll to the values');
      await values.getByRole('button').first().click();
      await page.getByRole('button',{name:/, placed$/}).first().waitFor();
    }
    assert.ok(await check.isDisabled(),'Viewing a diagram or choosing one value should not submit a multi-box answer');
    console.log('PASS',lesson,card.id,width,motion,kind,route,JSON.stringify(untouched));
  } finally {await page.close();}
}
(async()=>{
  const { lessons }=await import('../../src/content/lessons.ts');
  const { itemsOf }=await import('../../src/session/logic.ts');
  const all=Object.values(lessons).flatMap(l=>itemsOf(l).flatMap((step,index)=>step.kind==='screen'&&step.screen.kind==='build'&&!step.screen.choose&&Object.keys(step.screen.boxes).length>1?[{lesson:l.id,card:step.screen,index,revision:l.progressRevision}]:[]));
  const pick=(which,truth)=>{
    const defaultId=which==='FIGURE_CARD'?'terminal-velocity/peak':'f-ma/rocket';
    const id=process.env[which]||defaultId;
    const eligible = all.filter(e=>Boolean(e.card.fig||e.card.diagram)===truth);
    const candidate=eligible.find(e=>e.lesson+'/'+e.card.id===id);
    assert.ok(candidate,`Choose a ${truth?'figure':'no-figure'} lesson-id/card-id through ${which}`);
    return candidate;
  };
  const b=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM?{executablePath:process.env.PLAYWRIGHT_CHROMIUM}:{});
  try {for(const [width,height] of [[320,568],[390,844]])for(const motion of ['reduce','no-preference'])for(const route of ['lesson','practice']) {
    await run(b,pick('FIGURE_CARD',true),width,height,motion,'figure',route);
    await run(b,pick('NO_FIGURE_CARD',false),width,height,motion,'plain',route);
  }
  // The shared Frame still uses the original scroll affordance on large screens.
  // Check a genuinely off-screen row AND a fully visible row with no scroll event.
  for(const [width,height] of [[800,700],[950,900]]) {
    await run(b,pick('FIGURE_CARD',true),width,height,'reduce','figure','lesson');
    await run(b,pick('NO_FIGURE_CARD',false),width,height,'reduce','plain','lesson');
  }
  } finally {await b.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});

