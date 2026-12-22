// Run against a local Expo production export, never an existing learner profile.
// PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM may point to a local Playwright installation.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8955/physicsapp/');
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const cases = [
  { id: 'two-clocks', goodPrediction: 0, setting: '4 s', lens: 'Whole trip', reading: '12 s', first: 0, corrected: 1 },
  { id: 'turning-point', goodPrediction: 2, setting: '12 m east', lens: 'Distance', reading: '22 m', first: 1, corrected: 2 },
];
const key = 'fieldwork/casebook/v1';
async function learner(browser, width, lesson) {
  const phone = width === 390;
  const context = await browser.newContext({ viewport: { width, height: phone ? 844 : 720 }, isMobile: phone, hasTouch: phone, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(7500);
    const exposed = page.locator(':not([inert], [inert] *)');
    const active = x => x.and(exposed).filter({visible:true}).first();
    const id = name => active(page.getByTestId(name));
    const role = (type, name) => active(page.getByRole(type, { name, exact: typeof name === 'string' }));
    const button = name => role('button', name);
    const settle = () => page.evaluate(async () => { await document.fonts.ready; for(let i=0;i<4;i++) await new Promise(requestAnimationFrame); });
    async function press(loc) {
      await loc.waitFor(); await loc.and(page.locator(':not([aria-disabled=true])')).waitFor();
      if(phone) await loc.tap(); else { await loc.focus(); await page.keyboard.press('Enter'); }
      await settle();
    }
    const progress = () => page.evaluate(k => Object.entries(localStorage).filter(([name]) => name !== k).sort(), key);
    const track = () => page.evaluate(([k,c]) => JSON.parse(localStorage[k]).book[c], [key,lesson.id]);
    await page.goto(origin.href);
    await press(id('app-tour-skip')); await press(role('tab','Practice')); await id('revise-screen').waitFor();
    const entry=id('fieldwork-entry'), more=button(/^More(?: practice options)?$/i);
    await entry.or(more).first().waitFor();
    if (!await entry.isVisible()) await press(more);
    await press(id('fieldwork-entry')); await id('case-'+lesson.id).waitFor();
    const otherProgress=await progress();
    await press(id('case-'+lesson.id)); assert(await button('Test prediction').isDisabled());
    await press(id('field-option-'+lesson.goodPrediction)); await press(button('Test prediction'));
    await press(button(lesson.setting)); await press(button(lesson.lens));
    const meter = id('field-instrument'); assert((await meter.innerText()).split('\n').includes(lesson.reading));
    await page.reload(); await meter.waitFor();
    assert.equal(await button(lesson.setting).getAttribute('aria-pressed'),'true');
    assert((await meter.innerText()).split('\n').includes(lesson.reading));
    if(phone) await press(button(/^(?:Review measurements|Readings)$/i));
    await press(button('Try a new problem')); assert(await button('Check answer').isDisabled());
    await press(id('field-option-'+lesson.first)); await press(button('Check answer'));
    await active(page.getByText('Not quite',{exact:true})).waitFor();
    assert.equal((await track()).firstTransfer,lesson.first);
    await press(button('Try again')); await press(id('field-option-'+lesson.corrected)); await press(button('Check answer'));
    await active(page.getByText('Correct',{exact:true})).waitFor();
    const after=await track(); assert.equal(after.firstTransfer,lesson.first); assert.equal(after.transfer,lesson.corrected);
    assert.deepEqual(await progress(),otherProgress); assert.deepEqual(errors,[]);
    console.log('PASS',width,lesson.id,lesson.reading,'reload; correction preserved first response; no course records changed');
  } finally { await context.close(); }
}
(async () => {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined});
  try { for(const width of [390,1250]) for(const lesson of cases) await learner(browser,width,lesson); }
  finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
