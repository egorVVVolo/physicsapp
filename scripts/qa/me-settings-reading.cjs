// Expects a local static Expo export and disposable browser profiles.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { join } = require('node:path');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8517');
if (!origin.pathname.endsWith('/')) origin.pathname += '/';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const fixture = {
  'finished/v1': '["average-speed"]',
  'prefs/v1': JSON.stringify({mode:'system', sound:false, haptics:false}),
  'profile/v1': JSON.stringify({exam:'2027-05', onboarded:true}),
  'runs/v1/average-speed': JSON.stringify([{at:Date.UTC(2026,11,16),ms:73000,
    outcomes:{'photo-speed-si':'revealed','inspection-window':'independent'},marks:{'photo-speed-si':[0,1],'inspection-window':[1,1]},
    wrong:{},feel:null,prediction:null}]),
};
async function read(browser, width, height, colorScheme, scale) {
  const page = await browser.newPage({ viewport: {width,height}, colorScheme, reducedMotion:'reduce', isMobile:width<600, hasTouch:width<600 });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()}: ${r.url()}`); });
  page.setDefaultTimeout(7500);
  await page.addInitScript(snapshot => {
    if (sessionStorage.readingFixture) return;
    sessionStorage.readingFixture = '1';
    for (const [k,v] of Object.entries(snapshot)) localStorage.setItem(k,v);
  }, fixture);
  const settle = () => page.evaluate(() => document.fonts.ready.then(() =>
    new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  const active = query => query.and(page.locator(':not([inert], [inert] *)')).filter({visible:true});
  const role = (role,name) => active(page.getByRole(role,{name,exact:typeof name==='string'}));
  const size = el => el.evaluate(e => parseFloat(getComputedStyle(e).fontSize));
  const text = value => active(page.getByText(value,{exact:true}));
  const shot = mark => process.env.READING_SHOTS && page.screenshot({path:join(process.env.READING_SHOTS,`${width}-${mark}.png`)});
  const fit = async (control, tabbed = false) => {
    await control.scrollIntoViewIfNeeded(); await settle();
    const [r, tab] = await Promise.all([control.boundingBox(), tabbed ? role('tab','Me').boundingBox() : null]);
    assert.ok(r.width >= 43.9 && r.height >= 43.9 && r.x >= -1 && r.y >= -1 && r.x + r.width <= width + 1
      && r.y + r.height <= (tab ? tab.y : height) + 1, JSON.stringify(r));
    assert.ok(await control.evaluate(e => {
      const r=e.getBoundingClientRect();
      return e.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
    }), 'not reachable');
  };
  // Approximate 150% browser text-only scaling, keeping the override through a Me overflow remount.
  const zoom = testId => page.addStyleTag({content: `
    [data-testid="${testId}"] [dir="auto"] { font-size: 24px !important; line-height: 32px !important; }
    [data-testid="${testId}"] [role="heading"][dir="auto"] { font-size: 36px !important; line-height: 44px !important; }
  `});
  const hasHorizontalSpill = () => page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  try {
    await page.goto(new URL('me',origin).href);
    const motion = active(page.getByTestId('me-topic-label-motion'));
    const materials = active(page.getByTestId('me-topic-label-materials'));
    await motion.waitFor();
    if (scale) {
      await zoom('me-overview-body'); await settle();
      const longLabel = materials.getByText('Materials',{exact:true});
      await longLabel.waitFor();
      assert.ok(await longLabel.evaluate(e=>e.getBoundingClientRect().height <= 33),'Materials stays on one line when enlarged');
    }
    if (width >= 880) {
      assert.equal(await size(motion.getByText('Motion',{exact:true})),19);
      assert.equal(await size(motion.getByText('1/10',{exact:true})),17);
    }
    await fit(materials,true);
    if (width>=880) {
      const session = role('button',/^Exam session/);
      const [area, tab] = await Promise.all([session.boundingBox(), role('tab','Me').boundingBox()]);
      assert.ok(area.y + area.height <= tab.y + 1,'Exam session fits below the enlarged keys');
    }
    await shot('me');
    await materials.press('Enter');
    await role('heading','Materials').waitFor();
    await role('button','Close level').press('Enter');
    await materials.and(page.locator(':focus')).waitFor();
    await fit(motion,true);
    await motion.press('Enter');
    const result = active(page.getByTestId('me-result-average-speed'));
    await fit(result,true);
    if(width>=880) assert.equal(await size(result.getByText('Average speed',{exact:true})),20);
    const overviewHash = new URL(page.url()).hash;
    await result.press('Enter');
    await text('Last completed attempt').waitFor();
    await text('Final questions: 1/2 marks · 50%').waitFor();
    assert.notEqual(new URL(page.url()).hash,overviewHash);
    await page.goBack();
    await result.waitFor();
    assert.equal(new URL(page.url()).hash,overviewHash);
    await role('button','Close level').click();
    await role('button','Settings').click();
    const sound = role('switch','Sound');
    const vibration = role('switch','Vibration');
    await sound.waitFor();
    if (width>=880) {
      assert.equal(await size(text('On supported phones')),18);
      assert.equal(await size(text('Vibration')),20);
    }
    if (scale) await zoom('settings-scroll');
    for (const control of [sound,vibration,role('radio','System'),role('radio','Light'),role('radio','Dark'),
      role('button',/^Exam session/),role('button',/^Reset progress/)]) await fit(control);
    assert.equal(await hasHorizontalSpill(),false);
    await shot('settings-scrolled');
    await fit(sound);
    await shot('settings');
    await sound.focus();await page.keyboard.press('Space');
    assert.equal(await sound.getAttribute('aria-checked'),'true');
    await role('radio','Dark').focus();await page.keyboard.press('Space');
    assert.equal(await role('radio','Dark').getAttribute('aria-checked'),'true');
    await page.waitForFunction(() => JSON.parse(localStorage['prefs/v1']).mode === 'dark');
    await fit(vibration);
    assert.equal(await vibration.getAttribute('aria-checked'),'false');
    const reset = role('button',/^Reset progress/);
    await fit(reset); await reset.press('Enter');
    const confirmation = role('dialog','Reset progress?');
    await confirmation.waitFor();
    await fit(confirmation.getByRole('button',{name:'Keep progress',exact:true}));
    await page.keyboard.press('Escape');
    await reset.and(page.locator(':focus')).waitFor();
    for (const k of Object.keys(fixture).filter(k=>k!=='prefs/v1')) {
      assert.equal(await page.evaluate(k=>localStorage.getItem(k),k),fixture[k]);
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${width}×${height}${scale?' at 150%':''}: Me topic/detail/hash/focus, Settings switches and theme, no geometry or history errors`);
  } finally { await page.close(); }
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM});
  try { for (const dimensions of [[1366,768,'light',false],[1024,600,'dark',false],[320,568,'dark',true]]) await read(browser,...dimensions); }
  finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
