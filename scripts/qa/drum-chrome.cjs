// Run against a local Expo web bundle with a disposable Playwright context.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8088');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const sizes = [[320, 568], [375, 667], [390, 844], [430, 932]];
const onScreen = (box, width, height) =>
  box && box.x >= -1 && box.y >= -1 && box.x + box.width <= width + 1 && box.y + box.height <= height + 1;
async function check(browser, [width, height], colorScheme, scenario) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme,
    reducedMotion: width === 320 ? 'reduce' : 'no-preference',
  });
  const errors = [];
  try {
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.addInitScript(ids => {
      localStorage.setItem('course/v1', 'mechanics-materials');
      localStorage.setItem('finished/v1', JSON.stringify(ids));
    }, scenario.done);
    await page.goto(new URL('/learn', origin).href);
    const title = page.getByTestId('learn-puck-title-'+scenario.index);
    const start = page.getByRole('button', { name: 'Start', exact: true });
    const drum = page.getByTestId('learn-drum-scroll');
    await page.getByRole('button', { name: 'Skip the opening animation' }).waitFor({ state: 'hidden', timeout: 12000 });
    await start.tap({ trial: true });
    await title.waitFor();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await start.count(), 1);
    assert.equal(await page.getByRole('button', { name: /of momentum$|^Momentum paused$/i }).count(), 0);
    assert.equal(await page.getByLabel(`${scenario.done.length} of 28 lessons done`).count(), 1);
    const titleBox = await title.boundingBox();
    assert.ok(onScreen(titleBox, width, height), 'the full title is on screen');
    assert.equal(await title.textContent(), scenario.title);
    const lines = await title.evaluate(el => Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
    assert.ok(lines <= 2 && lines >= 1);
    if (scenario.index === 1 && width <= 375) assert.equal(lines, 2, 'the long title wraps rather than shrinks');
    const action = await start.boundingBox();
    assert.ok(onScreen(action, width, height) && action.height >= 44);
    assert.equal(await page.getByText(scenario.title, { exact: true }).evaluateAll(nodes =>
      nodes.filter(node => {
        for (let el = node; el; el = el.parentElement) {
          if (+getComputedStyle(el).opacity < .01) return false;
        }
        return true;
      }).length
    ), 1, 'Only the row paints the focused title');
    assert.equal(await drum.getByRole('button', { pressed: true }).getAttribute('aria-label'), scenario.title + ', next lesson');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (process.env.QA_SHOTS)
      await page.screenshot({path: `${process.env.QA_SHOTS}/drum-${width}-${colorScheme}-${scenario.index}.png`});
    await start.tap();
    await page.waitForURL(url => url.pathname === '/lesson/' + scenario.id);
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}×${height} ${colorScheme}: ${scenario.title}: one title, one Start, correct route`);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    const first = { index: 0, id: 'average-speed', title: 'Average speed', done: [] };
    const distance = { index: 1, id: 'distance-direction', title: 'Distance, displacement and direction', done: ['average-speed'] };
    const velocity = { index: 3, id: 'velocity-graph', title: 'What a velocity graph tells you', done: ['average-speed','distance-direction','position-graph'] };
    for (const size of sizes) for (const scheme of ['light', 'dark']) await check(browser, size, scheme, first);
    await check(browser, sizes[0], 'dark', distance);
    await check(browser, sizes[1], 'light', velocity);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
