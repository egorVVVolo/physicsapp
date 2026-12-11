const assert = require('node:assert/strict');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { questionIds } = require('../../src/content/types.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8506');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname));
const ids = ['motion','forces','momentum-moments','energy','fluids','materials'];
const labels = ['Motion','Forces','Momentum and moments','Energy','Fluids','Materials'];
const average = lessons['average-speed'].skillCheck.flatMap(questionIds);
const savedRun = { at: Date.now()-60000, ms: 46000, prediction: null, wrong: {}, feel: null,
  outcomes: { [average[0]]: 'independent', [average[1]]: 'revealed' },
  marks: { [average[0]]: [1,1], [average[1]]: [0,1] } };
const checked = { 'finished/v1': JSON.stringify(['average-speed','motion-workout']), 'runs/v1/average-speed': JSON.stringify([savedRun]) };
const stable = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

async function profile(browser, width, height, colorScheme, reducedMotion) {
  const page = await browser.newPage({ viewport: {width,height}, colorScheme, reducedMotion, hasTouch: width < 600, isMobile: width < 600 });
  const errors = []; page.on('pageerror', err => errors.push(err.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  const active = name => page.getByRole('heading', { name, exact: true });
  const frame = page.getByTestId('me-columns-frame');
  const results = () => active('Lesson results');
  const tab = page.getByRole('tab', {name:'Me',exact:true});
  // Measure the shell, not a loaded FontFace pixel from an earlier screen.
  async function fit(el) {
    await stable(page);
    const [r, nav] = await Promise.all([el.boundingBox(), tab.boundingBox()]);
    assert.ok(r && nav && r.x >= 0 && r.y + r.height <= nav.y + 1.5, 'Content fits above the tab bar: ' + JSON.stringify({r,nav}));
  }
  async function press(el) { if (width < 600) await el.tap(); else await el.click(); }
  try {
    await page.addInitScript(seed => {
      if (sessionStorage.getItem('me-redesign-fixture')) return;
      sessionStorage.setItem('me-redesign-fixture', '1');
      for (const [k,v] of Object.entries(seed)) localStorage.setItem(k,v);
    }, checked);
    await page.goto(new URL('/me',origin).href);
    await button('Settings').waitFor();
    await button('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
    const motion=page.getByTestId('me-topic-label-motion');
    const marker=page.getByTestId('me-column-art-motion');
    await motion.waitFor();
    assert.equal(await page.getByRole('button',{name:/of \d+ lessons done/}).count(),6);
    await fit(page.getByTestId('me-topic-label-materials'));
    if(process.env.ME_SHOTS) await page.screenshot({path:join(process.env.ME_SHOTS,`me-${width}-overview.png`)});
    const artBefore=await marker.boundingBox();
    const frameBefore=await frame.boundingBox();
    await marker.evaluate(node=>{
      window.meFlight={node,samples:[]}; const start=performance.now();
      const tick=()=>{ const r=node.getBoundingClientRect();
        window.meFlight.samples.push([r.x,r.y,r.width]);
        if (performance.now()-start<850) requestAnimationFrame(tick);
      }; requestAnimationFrame(tick);
    });
    await motion.press('Enter');
    await results().waitFor();
    await page.waitForFunction(()=>document.querySelector('[data-testid="me-columns-frame"]').getBoundingClientRect().height <= 58);
    assert.equal(new URL(page.url()).pathname,'/me');
    assert.equal(await marker.evaluate(node=>node===window.meFlight.node),true,'Column was remounted');
    const [artAfter,frameAfter]=await Promise.all([marker.boundingBox(),frame.boundingBox()]);
    assert.ok(artBefore.y-artAfter.y>20, 'The same artwork did not travel upward');
    assert.ok(frameAfter.height<frameBefore.height*.8);
    if(reducedMotion!=='reduce'){
      const ys=await page.evaluate(()=>window.meFlight.samples.map(s=>s[1]));
      assert.ok(new Set(ys.filter(y=>y < artBefore.y-3 && y>artAfter.y+3).map(Math.round)).size>=4,'Artwork jumped to its endpoint');
    }
    const cols=await page.getByRole('button',{name:/of \d+ lessons done/}).all();
    assert.equal(cols.length,6);
    let prev=-1;
    for(const col of cols) {
      const r=await col.boundingBox();
      assert.ok(r.width>=43.99 && r.height>=44 && r.x>=prev-.05 && r.x+r.width<=width+.01,JSON.stringify(r));
      prev=r.x+r.width;
    }
    const all = button(/^Show all 10 lessons/);
    await all.waitFor();
    await fit(all);
    if(process.env.ME_SHOTS) await page.screenshot({path:join(process.env.ME_SHOTS,`me-${width}-topic.png`)});
    await press(button(/^Average speed\b/));
    await page.getByText(/1\/2 marks.*50%/).first().waitFor();
    assert.match(await page.locator('body').innerText(),/1 (question|part) below full marks/);
    await page.getByText('Written explanations use self-assessment.',{exact:true}).waitFor();
    if (width === 390) {
      // Immediate Back used to race the router's hash event and leave two identical history entries.
      await page.goBack();
      await all.waitFor();
      await page.goForward();
      await page.getByText(/1\/2 marks.*50%/).first().waitFor();
    }
    await page.keyboard.press('Escape');
    await all.waitFor();
    await press(all);
    await button(/^Previous (page|lessons)/i).waitFor();
    for(let i=0;i<8 && !await button(/^Motion workout/).isVisible();i++) await press(button(/^Next (page|lessons)/i));
    const workout = button(/^Motion workout/);
    await workout.waitFor();
    await press(workout);
    await page.getByText('No score was saved for this attempt.',{exact:true}).waitFor();
    await page.keyboard.press('Escape');
    await workout.waitFor();
    await page.keyboard.press('Escape');
    await all.waitFor();
    await press(page.getByTestId('me-column-target-fluids'));
    await active('Fluids').waitFor();
    assert.equal(await button(/^Show all/).count(),0);
    await press(button('Close level'));
    await motion.waitFor();
    for (let i=0;i<ids.length;i++) {
      const id=ids[i], spot=page.getByTestId('me-column-target-'+id);
      await page.waitForFunction(()=>document.querySelector('[data-testid="me-columns-frame"]').getBoundingClientRect().height > 90);
      const box = await spot.boundingBox();
      assert.ok(box.width>=43.99 && box.height>=44);
      if (width < 600) await page.touchscreen.tap(box.x+box.width/2, box.y+box.height*.73);
      else await page.mouse.click(box.x+box.width/2, box.y+box.height*.73);
      await active(labels[i]).waitFor();
      await button('Close level').waitFor();
      await press(button('Close level'));
    }
    const unchanged = await page.evaluate(() => Object.fromEntries(['finished/v1','runs/v1/average-speed'].map(k=>[k, localStorage.getItem(k)])));
    assert.deepEqual(unchanged,checked);
    if (width === 390) {
      await page.goto(new URL('/me-detail?section=record&level=motion',origin).href);
      await active('Motion').waitFor();
      await results().waitFor();
      await page.goto(new URL('/me-detail?section=lessons&level=motion',origin).href);
      await button('Next page').waitFor();
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}×${height}: same six keys move, all touch bands, real marks, unscored record, detail/back and no writes`);
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH});
  try {
    for (const args of [[320,568,'dark','no-preference'], [390,844,'light','no-preference'], [1280,800,'dark','no-preference'], [320,568,'light','reduce']]) await profile(browser,...args);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exit(1);});
