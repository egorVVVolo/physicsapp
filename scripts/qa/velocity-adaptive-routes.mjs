// Run against a local Expo web export; all storage is disposable. No pilot or lesson
// checkpoint is seeded: the optional graph check is opened from the ordinary lesson.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chromium \
// node scripts/qa/velocity-adaptive-routes.mjs http://127.0.0.1:8240
// Optionally select one profile with QA_WIDTH=320 and one branch with QA_ROUTE=hint.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM});
const pilotKey = 'progress/pilot/velocity-adaptive/v1';
const lessonKey = 'progress/v2/velocity-graph';
const ordinary = '/lesson/velocity-graph';
const entryFields = ['Above zero', 'Below zero', 'Net displacement'];
const entry = ['+4', '−8', '−4'];

async function scenario(width, height, route) {
  const reduced = width === 320;
  const context = await browser.newContext({viewport:{width,height}, isMobile:true, hasTouch:true,
    colorScheme:reduced ? 'dark' : 'light', reducedMotion:reduced ? 'reduce' : 'no-preference'});
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  const active = page.locator(':not([inert], [inert] *)');
  const button = name => page.getByRole('button', {name,exact:true}).and(active);
  const label = name => page.getByText(name,{exact:true}).and(active);
  const field = name => page.getByRole('textbox',{name:name+' in metres',exact:true}).and(active);
  const tick = () => page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  // The graph and form may be on different pages. Navigate, don't force-click a hidden element.
  async function reach(target) {
    await tick();
    for(let pass=0; pass<2; pass++) {
      if(pass) {
        const previous=button('Previous part');
        for(let i=0;i<8 && await previous.isVisible() && await previous.isEnabled();i++) { await previous.tap(); await tick(); }
      }
      const next = page.getByTestId('phone-page-next').getByRole('button').and(active);
      for(let i=0;i<8 && !await target.isVisible() && await next.isVisible();i++) { await next.tap(); await tick(); }
      if(await target.isVisible()) return target;
    }
    await target.waitFor();
    return target;
  }
  const tap = async name => (await reach(button(name))).tap();
  const fill = async (names, values) => {
    for(let i=0; i<values.length; i++) await (await reach(field(names[i]))).fill(values[i]);
  };
  const pageReady = async () => {
    await page.evaluate(()=>document.fonts.ready);
    await button('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
    await tick();
  };
  const reopen = async () => {
    await page.reload({waitUntil:'domcontentloaded'});
    await button('Back to full lesson').waitFor(); // Wait for persisted pilot hydration before walking pages.
    await pageReady();
  };
  const fit = async target => {
    await reach(target);
    await tick();
    const [content, visible] = await target.evaluate(el=>{
      const body=el.closest('[data-testid="phone-page-body"]');
      if(!body) throw new Error('Expected the current learning surface');
      return [body.scrollHeight,body.clientHeight];
    });
    assert.ok(content <= visible + 2, `question requires scrolling: ${content}px content in ${visible}px`);
  };
  const readPilot = () => page.evaluate(k=>JSON.parse(localStorage.getItem(k)),pilotKey);
  const ordinaryStorage = () => page.evaluate(k=>Object.fromEntries(Object.entries(localStorage)
    .filter(([name])=>name!==k && name!=='prefs/v1')),pilotKey);

  try {
    await context.addInitScript(()=>localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false})));
    await page.goto(new URL(ordinary,origin).href);
    await button('Close the lesson').waitFor(); await pageReady();
    const untouched = await ordinaryStorage();
    await tap('Try a fast check'); await page.waitForURL(/\/pilot\/velocity-adaptive/);
    await tap('Start the check'); await fill(entryFields, [entry[0]]); await fit(field(entryFields[0]));
    // Interruption before submission must preserve the draft without counting it as evidence.
    await reopen();
    assert.equal(await (await reach(field(entryFields[0]))).inputValue(), entry[0]);
    assert.equal((await readPilot()).checkpoint.checkpoint, 'pending');

    if(route==='hint') {
      await tap('Show a hint');
      await fit(label('Use only one side of the zero line at a time. Include the flat part as a rectangle.'));
      assert.ok(await field('Net displacement').isVisible(), 'the hint belongs next to the editable response');
      await reopen();
      assert.equal((await readPilot()).checkpoint.hintUsed,true);
      assert.equal(await label('Show a hint').count(),0,'refresh cannot unsee a hint');
    }
    if(route!=='independent') {
      await fill(entryFields,[entry[0],'?',entry[2]]); await tap('Check answers');
      await fit(label('Check “Below zero”: enter a signed number. The unit is already provided.'));
      assert.ok(await field('Below zero').isVisible(),'show the field alongside its validation error');
      assert.equal((await readPilot()).checkpoint.checkpoint,'pending');
    }
    await fill(entryFields, [entry[0],route==='sign' ? '+8' : entry[1],entry[2]]);
    await tap('Check answers');
    const fast = route==='independent';
    await reach(label(fast ? 'Your three values match' : route==='sign' ? 'Keep the minus sign' : 'Put the parts together'));
    if(!fast) assert.equal(await label('Try a harder problem').count(),0);
    const original = (await readPilot()).checkpoint;
    assert.equal(original.checkpoint, fast ? 'ready' : 'support');
    assert.equal(original.reason, fast ? undefined : route==='sign' ? 'negative' : 'hint');
    if(route==='sign') {
      await tap('See a worked example'); await reach(label('Above zero'));
      await tap('Read below zero'); await reach(label('Below zero'));
      await tap('Add both contributions'); await reach(label('Net displacement'));
    }
    await tap(fast ? 'Try a harder problem' : 'Try a new graph');
    const names = fast ? ['A at 10 s','B at 10 s','A minus B'] : entryFields;
    const values = fast ? ['3','-4','7'] : ['5','-4','1'];
    await fill(names,values); await tap('Check answers');
    const result = fast ? 'At 10 s, A is 7 m east of B.' : 'The shuttle ends 1 m east of its start.';
    await reach(label(result));
    await tap('Show the calculation');
    await fit(label(fast ? 'Position of A' : 'Above zero'));
    await tap(fast ? 'Next: Position of B' : 'Next: Below zero');
    await fit(label(fast ? 'Position of B' : 'Below zero'));
    await tap(fast ? 'Next: A relative to B' : 'Next: Net displacement');
    await fit(label(fast ? 'A relative to B' : 'Net displacement'));
    await tap('Back to the result');
    await reopen(); await reach(label(result));
    assert.deepEqual((await readPilot()).checkpoint, original,'a fresh follow-up cannot change the first diagnostic');
    assert.equal((await readPilot()).followup.checkpoint,'ready');
    assert.equal(await button('Check answers').count(),0,'refresh cannot grade the completed follow-up again');
    await tap('Finish practice'); await page.waitForURL(/\/lesson\/velocity-graph/);
    await reach(button('Glide for one second'));
    assert.deepEqual(await ordinaryStorage(),untouched,'optional practice must not write ordinary progress, runs or review');

    // Take the regular route rather than seeding or deep-linking to the branch.
    await tap('Glide for one second');
    await tap('Try two more seconds'); await tap('4 m'); await tap('Check distance');
    await tap('Read the graph');
    await fit(button('Right'));
    assert.ok(await button('Check direction').isDisabled());
    const probeFigure=page.getByRole('img',{name:/height at 3 seconds.*2 metres per second/i});
    assert.ok(await probeFigure.isVisible());
    if(route!=='independent') {
      await tap(route==='sign' ? 'Left' : 'Stopped');
      assert.equal(await page.getByTestId('button-verdict').count(),0,'selection is not a checked verdict');
      await tap('Check direction');
      await fit(label(route==='sign' ? /dot below zero/ : /dot on the axis/));
      assert.equal(await button('Try again').getByTestId('button-verdict').innerText(),'Not quite');
      assert.equal(await page.getByText(/Still moving right/).count(),0);
      await tap('Try again');
    }
    if(process.env.QA_SHOTS) {
      await page.waitForTimeout(300);
      await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'-brake-'+route+'.png'});
    }
    await tap('Right');
    assert.equal(await page.getByTestId('button-verdict').count(),0,'selection is not a checked verdict');
    await tap('Check direction');
    await fit(label(/Still moving right/));
    assert.equal(await button('Why?').getByTestId('button-verdict').innerText(),'Correct');
    await tap('Why?'); await tap('See the area build');
    await tap('Build a trace');
    for(const seconds of [4,6]) { await tap('Plot 2 metres per second at '+seconds+' seconds'); await tap('Check point'); }
    await tap('2 s'); await tap('Check reversal'); await tap('Compare both directions');
    if(fast) {
      await tap('Skip the worked areas');
      await reach(button('Keep the worked areas'));
    } else {
      await fit(button('Right of start'));
      assert.ok(await page.getByRole('img', {name:/^Velocity in metres per second/}).isVisible(),
        'the ordinary prediction needs the velocity trace next to its choices');
      assert.equal(await label('Skip the worked areas').count(),0,'a supported entry must not unlock the shortcut');
    }
    if (route === 'sign') {
      await tap('At start'); await tap('Check prediction');
      await reach(label('Compare the areas on each side of zero.'));
      assert.equal(await label('Area above zero').count(),0,'A prediction hint must not reveal the worked areas');
      assert.equal(await label(/Where is it at 8\s+s\?/).count(),1);
    }
    await tap('Right of start'); await tap('Check prediction');
    if(!fast) { await tap('Find the return area'); await tap('Compare the totals'); }
    await reach(label('Compare the totals'));
    if(fast) {
      await tap('Show the worked areas'); await tap('Find the return area'); await tap('Compare the totals');
    }
    await tap('Try a stronger return');
    await tap('At the start');
    await tap('Overlay the new return');
    await tap('Check the reasoning');
    await page.getByTestId('lesson-step-velocity-graph-area-reasoning').waitFor();
    const state = await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).state,lessonKey);
    assert.deepEqual(state.outcomes,{});
    assert.deepEqual(state.marks ?? {},{});
    assert.deepEqual(errors,[]);
    console.log('PASS',width+'×'+height,route,'→ saved draft, correct branch, fresh problem, saved result, ordinary lesson, signed-area explanation → same ungraded checkpoint.');
  } finally { await context.close(); }
}

try {
  const profiles = [[320,568],[390,844]].filter(([width]) => !process.env.QA_WIDTH || width === Number(process.env.QA_WIDTH));
  const routes = ['independent','sign','hint'].filter(route => !process.env.QA_ROUTE || route === process.env.QA_ROUTE);
  assert.ok(profiles.length && routes.length, 'Use QA_WIDTH=320 or 390 and QA_ROUTE=independent, sign or hint.');
  for (const [width, height] of profiles) for (const route of routes) await scenario(width,height,route);
} finally { await browser.close(); }
