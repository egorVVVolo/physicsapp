// Home → ungraded prediction → evidence → lesson. Only a disposable local export.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240/');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname) && ['/', '/physicsapp/'].includes(origin.pathname));
const key = 'first-flight/v1', guide = 'app-tour/v2';
const welcome = 'See how Physicsapp works';
const records = page => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)));
const role = (p, type, name) => p.getByRole(type, { name, exact: true })
  .and(p.locator(':not([inert], [inert] *)')).filter({ visible: true });
const button = (p, name) => role(p, 'button', name);
const heading = (p, name) => role(p, 'heading', name);
const question = 'Which lands first?', result = 'They land together.';
const choices = { drop: 'Dropped ball', launch: 'Launched ball', tie: 'Together' };

async function check(browser, width, height, colorScheme, reducedMotion, choice) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  context.setDefaultTimeout(30000);
  const errors = [];
  context.on('page', p => p.on('pageerror', e => errors.push(e.message)));
  const page = await context.newPage();
  const tap = async name => {
    const target = button(page, name);
    await target.waitFor();
    const box = await target.boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44 && box.y + box.height <= height && box.x >= 0
      && box.y >= 0 && box.x + box.width <= width, name + ': ' + JSON.stringify(box));
    await target.tap();
  };
  const landing = async () => {
    await button(page, 'Replay').waitFor();
    await page.waitForFunction(() => document.querySelector('[data-testid="first-flight-replay"]')?.getAttribute('aria-disabled') !== 'true');
    const scene = page.getByTestId('first-flight-scene');
    const [drop, launch, rig] = await Promise.all(['first-flight-ball-drop', 'first-flight-ball-launch', 'first-flight-scene']
      .map(id => page.getByTestId(id).boundingBox()));
    assert.ok(await scene.isVisible() && drop && launch && rig);
    assert.ok(Math.abs(drop.y - launch.y) < 1 && drop.y + drop.height > rig.y + rig.height * .8, 'simultaneous landing');
    return launch.x - drop.x;
  };
  const demo = async () => {
    await tap('App guide');
    await tap('Ball-drop demo');
  };
  try {
    await page.goto(origin.href);
    await heading(page, welcome).waitFor();
    assert.deepEqual(await records(page), {}, 'the invitation must not write anything');
    await tap('Skip to Home');
    await demo();
    await heading(page, question).waitFor();
    assert.equal(await button(page, 'Skip the opening animation').count(), 0);
    assert.equal(await heading(page, result).count(), 0);
    assert.deepEqual(await records(page), { [guide]: 'done' }, 'viewing the demo must not write study data');
    for (const name of Object.values(choices)) assert.equal(await button(page, name).count(), 1);
    const start = await page.getByTestId('first-flight-ball-launch').boundingBox();
    const held = await page.getByTestId('first-flight-ball-drop').boundingBox();
    const initial = await page.getByTestId('first-flight-scene').boundingBox();
    assert.ok(start && held && initial && Math.abs(start.y - held.y) < 1, 'release from one height');
    await tap(choices[choice]);
    await tap('Check');
    if (choice !== 'tie') {
      await tap('Try again');
      assert.deepEqual(await records(page), { [guide]: 'done' }, 'the first hint must not count as a prediction');
      await tap(choices[choice]);
      await tap('Check');
    }
    await page.waitForFunction(([k, value]) => localStorage.getItem(k) === value, [key, choice]);
    if (choice === 'launch') {
      await page.reload(); // interruption before the animation finishes
      await demo();
    }
    await heading(page, result).waitFor();
    const normal = await landing();
    await tap('Why?');
    await page.getByTestId('answer-explanation').getByRole('button', { name: 'Hide explanation' }).tap();
    await tap('Replay');
    if (reducedMotion === 'reduce') {
      await tap('Next frame');
      await tap('Next frame');
    }
    await tap('Launch faster');
    await button(page, 'Launch slower').waitFor();
    const faster = await landing();
    const offset = start.x - held.x;
    assert.ok(normal > offset && Math.abs(faster - offset - 2 * (normal - offset)) < 1, 'double range, same vertical fall');
    const end = await page.getByTestId('first-flight-scene').boundingBox();
    assert.ok(end && Math.abs(end.y - initial.y) < 1 && Math.abs(end.height - initial.height) < 1, 'stationary rig');
    assert.deepEqual(await records(page), { [key]: choice, [guide]: 'done' }, 'no progress, profile or streak for watching');
    await role(page, 'tab', 'Practice').tap();
    await button(page, 'Try 1 question').waitFor();
    await role(page, 'tab', 'Home').tap();
    await demo();
    await heading(page, result).waitFor();
    await page.reload();
    await demo();
    await heading(page, result).waitFor();
    // The sample may still be settling. Test repeated activation only when usable.
    await button(page, 'Start first lesson').click({ trial: true });
    await button(page, 'Start first lesson').evaluate(el => { el.click(); el.click(); });
    await page.waitForURL(u => u.pathname === origin.pathname + 'lesson/average-speed');
    await button(page, 'Cart B').waitFor();
    assert.deepEqual(await records(page), { [key]: 'done', [guide]: 'done' });
    await button(page, 'Close the lesson').tap();
    await page.waitForURL(u => u.pathname === origin.pathname || u.pathname + '/' === origin.pathname);
    await button(page, 'Start').waitFor();
    await page.reload();
    await heading(page, 'Average speed').waitFor();
    assert.equal(await heading(page, question).count(), 0);
    assert.deepEqual(errors, []);
    console.log('PASS', width, colorScheme, reducedMotion, choice, 'replay, faster launch, restore, one lesson, no marks');
  } finally { await context.close(); }
}

async function skip(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  context.setDefaultTimeout(30000);
  try {
    const a = await context.newPage(), b = await context.newPage();
    for (const p of [a, b]) {
      await p.goto(origin.href);
      await heading(p, welcome).waitFor();
    }
    await button(a, 'Skip to Home').press('Enter');
    for (const p of [a, b]) {
      await heading(p, 'Average speed').waitFor();
      assert.equal(await button(p, 'Skip the opening animation').count(), 0, 'skip must not trigger a second intro');
      assert.deepEqual(await records(p), { [guide]: 'done' });
      await p.reload();
      await button(p, 'Start').waitFor();
    }
    await button(a, 'App guide').press('Enter');
    await heading(a, welcome).waitFor();
    await a.keyboard.press('Escape');
    await button(a, 'App guide').waitFor();
    console.log('PASS keyboard skip, second tab, restart, replay, Escape');
  } finally { await context.close(); }
}

// A full device must still be able to free space through Settings.
async function resetUnderQuota(browser) {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(30000);
  try {
    await page.addInitScript(k => {
      localStorage.setItem(k, 'drop');
      localStorage.setItem('finished/v1', '["average-speed"]');
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(name, value) {
        if (this === localStorage && name === k) throw new DOMException('Full', 'QuotaExceededError');
        return set.call(this, name, value);
      };
    }, key);
    await page.goto(new URL('settings', origin).href);
    await page.getByRole('button', { name: /^Reset progress/ }).tap();
    await button(page, 'Reset').tap();
    await page.getByText('Progress reset.', { exact: true }).waitFor();
    assert.deepEqual(await records(page), {}, 'a failed marker write must neither retain a prediction nor block reset');
    console.log('PASS Settings reset with first-flight quota denial');
  } finally { await page.context().close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await check(browser, 320, 568, 'dark', 'reduce', 'drop');
    await check(browser, 390, 844, 'light', 'no-preference', 'launch');
    await check(browser, 320, 568, 'light', 'no-preference', 'tie');
    await skip(browser);
    await resetUnderQuota(browser);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
