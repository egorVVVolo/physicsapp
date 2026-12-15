// A failed read is neither a new course nor permission to overwrite saved work.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const lesson = require('../../src/content/lessons.ts').lessons['free-body'];
const { readyRefs } = require('../../src/session/progress.ts');
const { itemsOf } = require('../../src/session/logic.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8094');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const motion = JSON.stringify(readyRefs.filter(r => r.levelId === 'motion').map(r => r.r.id));
const forceDraft = JSON.stringify({ v: 2, lessonId: lesson.id, revision: lesson.progressRevision, updatedAt: Date.now(),
  state: { index: 1, finished: false, outcomes: {}, wrong: {}, picks: {} } });
const registered = 'finished/v1';
const progress = 'progress/v2/free-body';

// Home and the lesson perform separate device reads. A draft can be readable
// at the first one and temporarily unavailable by the time Continue is tapped.
async function lessonRead(browser) {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true,
    reducedMotion: 'reduce', colorScheme: 'dark' });
  const button = name => page.getByRole('button', { name, exact: true });
  page.setDefaultTimeout(9000);
  try {
    await page.addInitScript(({ progress, motion, forceDraft }) => {
      localStorage.setItem('finished/v1', motion);
      localStorage.setItem(progress, forceDraft);
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (this === localStorage && key === progress && window.failNext) {
          window.failNext = false;
          throw new DOMException('Unavailable at launch', 'SecurityError');
        }
        return read.call(this, key);
      };
    }, { progress, motion, forceDraft });
    await page.goto(origin.href);
    for (const action of ['Back', 'Try again']) {
      await button('Continue').waitFor();
      await page.evaluate(() => { window.failNext = true; });
      await button('Continue').tap();
      await page.waitForURL(/\/lesson\/free-body/);
      const failed = page.getByRole('heading', { name: "Couldn't load progress" });
      await failed.or(page.getByTestId('lesson-step-free-body-intro')).first().waitFor();
      assert.equal(await failed.count(), 1, 'Do not present a fresh lesson when the second read failed');
      assert.equal(await page.getByTestId('lesson-step-free-body-intro').count(), 0);
      assert.equal(await page.evaluate(k => localStorage.getItem(k), progress), forceDraft);
      await button(action).tap();
      if (action === 'Back') await page.waitForURL(origin.href);
    }
    await page.getByTestId('lesson-step-free-body-hook').waitFor();
    assert.equal(await page.evaluate(k => localStorage.getItem(k), progress), forceDraft);
    console.log('PASS lesson second read denied → Back and retry → exact draft');
  } finally { await page.close(); }
}

async function optionalRunDenied(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  try {
    await page.addInitScript(({ progress, motion, forceDraft }) => {
      localStorage.setItem('finished/v1', motion);
      localStorage.setItem(progress, forceDraft);
      const read = Storage.prototype.getItem;
      Storage.prototype.getItem = function (key) {
        if (this === localStorage && key === 'runs/v1/average-speed')
          throw new DOMException('Optional history unavailable', 'SecurityError');
        return read.call(this, key);
      };
    }, { progress, motion, forceDraft });
    await page.goto(origin.href);
    await page.getByRole('button', { name: 'Continue', exact: true }).tap({ timeout: 9000 });
    await page.getByTestId('lesson-step-free-body-hook').waitFor();
    assert.equal(await page.evaluate(k => localStorage.getItem(k), progress), forceDraft);
    console.log('PASS denied run in the same batch → exact saved Forces step');
  } finally { await page.context().close(); }
}

async function exercise(browser, scenario) {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce', colorScheme: 'dark' });
  try {
    await page.addInitScript(({ key, data, broken }) => {
      for (const [name, value] of Object.entries(data)) localStorage.setItem(name, value);
      if (broken) localStorage.setItem(key, broken);
      window.blockProgressRead = !broken;
      const getItem = Storage.prototype.getItem;
      Storage.prototype.getItem = function (name) {
        if (this === localStorage && name === key && window.blockProgressRead) throw new DOMException('Read unavailable in this test', 'SecurityError');
        return getItem.call(this, name);
      };
    }, scenario);
    await page.goto(origin.href);
    await page.getByRole('heading', { name: "Couldn't load progress" }).waitFor({ timeout: 9000 });
    assert.equal(await page.getByRole('button', { name: /^(Start|Continue|Open practice)$/ }).count(), 0);
    assert.equal(await page.evaluate(key => {
      window.blockProgressRead = false;
      return localStorage.getItem(key);
    }, scenario.key), scenario.broken || scenario.data[scenario.key], 'Do not replace data on a read error');
    if (scenario.broken) await page.evaluate(({ key, data }) => localStorage.setItem(key, data[key]), scenario);
    await page.getByRole('button', { name: 'Try again', exact: true }).click({ trial: true });
    await page.getByRole('button', { name: 'Try again', exact: true }).click();
    await page.getByRole('heading', { name: lesson.title, exact: true }).waitFor({ timeout: 8000 });
    assert.equal(await page.getByRole('button', { name: scenario.action, exact: true }).count(), 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('finished/v1')), motion);
    console.log('PASS', scenario.key, scenario.broken ? 'malformed' : 'denied', '→', scenario.action);
  } catch (err) {
    console.error(scenario.key, await page.locator('body').innerText());
    throw err;
  } finally { await page.close(); }
}

(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await lessonRead(b);
    await optionalRunDenied(b);
    await exercise(b, { key: registered, data: { [registered]: motion }, action: 'Start' });
    await exercise(b, { key: progress, data: { [registered]: motion, [progress]: forceDraft }, action: 'Continue' });
    await exercise(b, { key: registered, data: { [registered]: motion }, broken: '{invalid', action: 'Start' });
    await exercise(b, { key: progress, data: { [registered]: motion, [progress]: forceDraft }, broken: '{}', action: 'Continue' });
    for (const invalid of [{ picks: undefined }, { index: itemsOf(lesson).length }, { marks: { calc: { value: 1 } } }]) {
      const broken = JSON.parse(forceDraft);
      Object.assign(broken.state, invalid);
      await exercise(b, { key: progress, data: { [registered]: motion, [progress]: forceDraft },
        broken: JSON.stringify(broken), action: 'Continue' });
    }
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
