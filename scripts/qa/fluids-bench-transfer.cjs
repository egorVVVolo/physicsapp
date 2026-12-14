// Local, isolated browser only. Resume at the existing ungraded reading step,
// then use real taps to compare the original and the changed apparatus.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { lessons } = require('../../src/content/lessons.ts');
const url = new URL(process.argv[2]);
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname));
const capture = process.env.QA_CAPTURE_DIR;
if (capture) mkdirSync(capture, { recursive: true });

const cases = [
  { id: 'density-upthrust', name: 'density', link: 'Cut a wax bar', submit: 'Cut and weigh',
    wrong: '300', right: '900', initial: /54 grams.*60 cubic/, final: /18 grams.*20 cubic/,
    retry: /What about volume/, before: 'Whole bar', after: 'One third', answer: /900/ },
  { id: 'viscosity', name: 'flow', link: 'Try a dye trail', submit: 'Release dye',
    wrong: 'Never', right: 'Yes, later', initial: /below the old trail/, final: /same point later/,
    retry: /Did the drops actually meet/, before: 'First drop', after: 'Both trails', answer: /different times/ },
];

async function test(browser, task, width, large) {
  const { id, name } = task;
  const { story, progressRevision } = lessons[id];
  const index = story.findIndex(s => s.id === name);
  assert.ok(index > 0);
  const height = width === 320 ? 568 : 844;
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  const button = name => page.getByRole('button', { name, exact: true });
  const radio = name => page.getByRole('radio', { name, exact: true });
  const settle = () => page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))));
  const captureAt = async state => {
    if (capture) await page.screenshot({ path: join(capture, [id, width, large ? 'large' : 'regular', state].join('-') + '.png') });
  };
  async function find(node) {
    await settle();
    for (let i = 0; i < 10 && !await node.isVisible(); i++) {
      const next = button('Next part');
      if (!await next.isVisible()) break;
      await next.tap(); await settle();
    }
    await node.waitFor();
    return node;
  }
  async function tap(node) {
    const b = await (await find(node)).boundingBox();
    assert.ok(b.height >= 44 && b.width >= 44, 'small tap target: ' + node);
    await node.tap(); await settle();
  }
  const reading = () => page.locator('svg[role="img"][aria-label]').getAttribute('aria-label');
  const progress = () => page.evaluate(id => JSON.parse(localStorage['progress/v2/' + id]).state, id);
  try {
    await page.addInitScript(({ id, index, revision }) => {
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem('progress/v2/' + id, JSON.stringify({ v: 2, lessonId: id, revision, updatedAt: Date.now(),
        state: { index, outcomes: {}, marks: {}, picks: {}, wrong: {}, activeMs: 100, lastAt: null, finished: false } }));
    }, { id, index, revision: progressRevision });
    await page.goto(new URL('/lesson/' + id + '?from=home', url).href);
    await page.getByTestId('lesson-step-' + id + '-' + name).waitFor();
    const skip = button('Skip the opening animation');
    if (await skip.isVisible()) await skip.tap();
    if (large) await page.addStyleTag({ content: 'div[dir="auto"],input{font-size:29px!important;line-height:39px!important}' });
    const first = await progress();
    if (name === 'density') await (await find(page.getByRole('textbox'))).fill('800');
    else await tap(radio('Crossing'));
    await tap(button('Check'));
    await tap(button(task.link));
    assert.match(await reading(), task.initial);
    await captureAt('before');
    await tap(radio(task.wrong));
    assert.match(await reading(), task.initial, 'selection leaked measurement');
    await tap(button(task.submit));
    assert.match(await reading(), task.final);
    await find(page.getByText(task.retry));
    assert.equal(await button(task.submit).isEnabled(), false);
    await captureAt('retry');
    if (large) {
      await tap(button('Show working'));
      await find(page.getByRole('heading', { name: /Worked answer/ }).first());
    } else {
      await tap(radio(task.right));
      assert.match(await reading(), task.initial, 'stale measurement after edit');
      assert.equal(await button('Show working').isVisible(), false);
      await tap(button(task.submit));
      await find(page.getByText(task.answer).first());
    }
    await tap(radio(task.before));
    assert.match(await reading(), task.initial);
    await tap(radio(task.after));
    assert.match(await reading(), task.final);
    await page.waitForTimeout(1000);
    await captureAt('after');
    const changed = await progress();
    for (const key of ['index', 'outcomes', 'marks', 'picks', 'wrong', 'finished']) assert.deepEqual(changed[key], first[key], key);
    await tap(button('Continue'));
    await page.getByTestId('lesson-step-' + id + '-' + story[index + 1].id).waitFor();
    assert.equal((await progress()).index, index + 1);
    assert.deepEqual(errors, []);
    console.log('PASS', name, width, large ? 'large, worked answer' : 'regular, retry');
  } catch (error) {
    console.error(name, width, large, await page.locator('body').innerText(), errors);
    throw error;
  } finally { await page.context().close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    for (const [width, large] of [[320, false], [390, false], [320, true]]) {
      for (const task of cases) await test(browser, task, width, large);
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
