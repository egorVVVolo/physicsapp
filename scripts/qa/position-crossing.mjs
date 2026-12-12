import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { positionGraph as lesson } from '../../src/content/motion/observing.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8673');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
const index = itemsOf(lesson).findIndex(i => i.kind==='screen' && i.screen.kind==='challenge');
assert.ok(index>=0);
for (const [width,height] of [[320,568],[390,844]]) {
  const page = await browser.newPage({viewport:{width,height},colorScheme:width===320?'dark':'light',isMobile:true,hasTouch:true,
    reducedMotion:width===320?'reduce':'no-preference'});
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const key = 'progress/v2/'+lesson.id;
  const seed = {...startState,index,outcomes:{'stop-at-seven':'independent'},picks:{'sled-tangent':'4'},
    marks:{'sled-tangent':[1,2]},wrong:{'sled-tangent':['2 m/s']}};
  const btn = name => page.getByRole('button',{name,exact:true});
  const fit = async () => {
    const box=await page.getByTestId('phone-page-body').evaluate(n=>[n.scrollHeight,n.clientHeight,document.documentElement.scrollHeight,innerHeight]);
    assert.ok(box[0]<=box[1]+3 && box[2]<=box[3]+1, 'unexpected scrolling '+box.join(','));
    assert.equal(await page.getByTestId('phone-page-fallback').count(),0);
  };
  const settle = () => page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  async function reach(node) {
    await settle();
    const previous = btn('Previous part');
    if (!await node.isVisible()) {
      for(let i=0;i<8 && await previous.isVisible() && await previous.isEnabled();i++) { await previous.click(); await settle(); }
    }
    for(let i=0;i<12 && !await node.isVisible();i++) {
      const next = page.getByTestId('phone-page-next').getByRole('button').or(btn('View next part'));
      if (await next.isVisible()) { await next.click(); await settle(); } else await page.waitForTimeout(100);
    }
    await node.waitFor(); await fit();
    return node;
  }
  async function click(name) { await (await reach(btn(name))).click(); }
  async function point(t,x) { await (await reach(page.getByTestId('meeting-point-'+t+'-'+x))).click(); }
  const imageAt = n => page.getByRole('img',{name:new RegExp('^At '+n+' s:')});
  async function shot(tag) {
    if(process.env.QA_SHOTS) await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'-'+tag+'.png'});
  }
  try {
    await page.addInitScript(({key,lessonId,revision,seed})=>{
      if(sessionStorage.seeded)return;
      sessionStorage.seeded='1';
      localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
      localStorage.setItem('finished/v1',JSON.stringify(['average-speed','distance-direction']));
      localStorage.setItem('course/v1','mechanics-materials');
      localStorage.setItem(key,JSON.stringify({v:2,lessonId,revision,state:seed,updatedAt:Date.now()}));
    },{key,lessonId:lesson.id,revision:lesson.progressRevision,seed});
    await page.goto(origin.href);
    const learn=page.getByRole('tab',{name:'Learn',exact:true});
    await learn.waitFor(); await btn('Skip the opening animation').waitFor({state:'hidden',timeout:11000}); await learn.click();
    if(await btn('Open course map').isVisible())await btn('Open course map').click();
    await page.waitForURL(/\/learn(?:\?|$)/);
    // The drum renders every lesson title. Assert the selected one, not a
    // hidden neighbour or the heading from the old static course map.
    await page.locator('[data-testid="learn-puck-2"][aria-pressed=true]').waitFor();
    assert.equal((await page.getByTestId('learn-puck-title-2').innerText()).replace(/\s+/g,' '), 'Reading a position graph');
    // Home also keeps a mounted Continue behind Learn during the tab transition.
    // Wait for the map's own hit-testable button instead of clicking a hidden Home action.
    const resume = await page.waitForFunction(() => Array.from(document.querySelectorAll('button,[role=button]')).find(el=>{
      if(el.textContent.trim()!=='Continue' || el.closest('[inert]')) return false;
      const r=el.getBoundingClientRect(); return r.width>0 && el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }));
    await resume.asElement().click();
    await btn('Close the lesson').waitFor(); await page.evaluate(()=>document.fonts.ready);
    await point(6,4); await click('Place A');
    await page.getByText('A ends at a different position.', {exact:false}).waitFor();
    await point(6,6); await settle();
    assert(await page.getByTestId('meeting-point-6-6').isVisible(), 'editing a missed endpoint should not move the learner away from the graph');
    await click('Place A');
    await point(6,0); await click('Plot both lines');
    await point(2,-2); await click('Check answer');
    await page.getByRole('heading',{name:'Not quite'}).waitFor();
    assert.match(await imageAt(2).getAttribute('aria-label'), /A at −2 m, B at \+4 m/);
    await page.getByTestId('answer-feedback-panel').getByText(/mark is on A’s trace only/).last().waitFor();
    await reach(imageAt(2)); await shot('mark');
    await click('Why?'); await page.getByText('A point on a position graph', {exact:false}).last().waitFor();
    await btn('Back to lesson').click(); await click('Move my mark');
    await point(4,0); await click('Check answer'); await page.getByTestId('answer-feedback-panel').getByText(/Right time/).last().waitFor();
    await click('Move my mark'); await point(4,2); await click('Check answer');
    await reach(imageAt(4)); assert.equal(await imageAt(5).count(),0); assert.equal(await btn('Why?').count(),0); await shot('predict');
    await click(width===320?'Still side by side':'A is farther right'); await click('Check prediction');
    await page.getByRole('heading',{name:width===320?'Not quite':'Correct'}).waitFor(); await reach(imageAt(5));
    const positions = async time => imageAt(time).locator('g[transform^="translate("]').evaluateAll(nodes=>nodes.map(n=>+n.getAttribute('transform').match(/translate\(([\d.]+)/)[1]));
    const expectPositions = async (time, coords) => {
      for (let i=0;i<20;i++) {
        const actual=await positions(time);
        if(actual.length===coords.length&&actual.every((v,i)=>Math.abs(v-coords[i])<.1)) return;
        await page.waitForTimeout(70);
      }
      assert.fail('carrier drawing at '+time+' s: '+JSON.stringify(await positions(time)));
    };
    // Same physical ruler for both lanes: 39 + (x + 6) * 269 / 12.
    await expectPositions(5,[263.1667,195.9167]); assert(await btn('4 s').isVisible(), 'clock controls must stay beside the rail evidence'); await shot('separate');
    await click('4 s'); await reach(imageAt(4)); await expectPositions(4,[218.3333,218.3333]);
    await click('5 s'); await reach(imageAt(5)); await expectPositions(5,[263.1667,195.9167]);
    await click('Why?'); await page.getByText(/A is 3 m to the right of B/).last().waitFor(); await btn('Back to lesson').click();
    await click('Continue');
    await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)).state.finished,key);
    const state=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state,key);
    for(const k of ['outcomes','picks','wrong','marks']) assert.deepEqual(state[k],seed[k]);
    assert.deepEqual(errors,[]);
    console.log('PASS '+width+'×'+height+': Home → Learn → saved lesson; one-trace and height misses, second prediction, two physical snapshots, Why, unchanged saved grades.');
  } catch(e) {console.error((await page.locator('body').innerText()).slice(0,2000));await shot('failed');throw e;}
  finally {await page.close();}
}
await browser.close();
