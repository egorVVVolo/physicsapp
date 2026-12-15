// Device-sized cross-tab smoke: choosing a catalog section must never pick a new Home lesson.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8094');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, height, colorScheme, reducedMotion) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const heading = name => page.getByRole('heading', { name, exact: true });
    const tab = name => page.getByRole('tab', { name, exact: true });
    const assertOnScreen = async (target, desc) => {
      await target.waitFor();
      const bounds = await target.boundingBox();
      assert.ok(bounds && bounds.x >= -1 && bounds.y >= -1 && bounds.x + bounds.width <= width + 1
        && bounds.y + bounds.height <= height + 1, desc + ' fits');
    };
    await page.goto(new URL('/', origin).href);
    await assertOnScreen(button('Skip to Home'), 'skip first experiment');
    await button('Skip to Home').tap();
    await heading('Average speed').waitFor();
    await button('Start').tap({ trial: true });
    assert.equal(await button('Start').count(), 1);
    await assertOnScreen(button(/^Study streak: 0 days$/i), 'streak control');

    await tab('Learn').tap();
    await heading('Learn').waitFor();
    await assertOnScreen(button('Open course map'), 'single course action');
    assert.equal(await button('Open course map').count(), 1);
    assert.equal(await page.getByText('6 topics · 28 lessons', { exact: true }).count(), 1);
    await button('Find a topic').tap();
    await heading('Topics').waitFor();

    const drum = page.getByTestId('learn-drum-scroll');
    await button(/^Forces(?:\b|,)/i).tap();
    await drum.getByRole('button', { name: /^Drawing the forces, locked$/i, pressed: true }).waitFor();
    const gated = button('Finish Motion to unlock');
    await assertOnScreen(gated, 'locked action');
    assert.equal(await gated.isDisabled(), true);
    assert.equal(await button('Start').count(), 0, 'locked map, no Start from hidden Home');
    await button('Back to all courses').tap();
    await heading('Learn').waitFor();

    await tab('Home').tap();
    await heading('Average speed').waitFor();
    await button('Start').tap();
    await page.waitForURL(url => url.pathname === '/lesson/average-speed');
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}×${height} ${colorScheme}: Learn and locked topic back to an unchanged, direct Home Start`);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    await run(browser, 320, 568, 'dark', 'reduce');
    await run(browser, 390, 844, 'light', 'no-preference');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
