// Local, isolated browser only. Resume at the existing ungraded reading step,
// then use real taps to compare the original and the changed apparatus.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { mkdirSync } = require('node:fs');
const { join } = require('node:path');
const { lessons } = require('../../src/content/lessons.ts');
const { itemsOf, startState } = require('../../src/session/logic.ts');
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
    // Sample the rendered readout. A single flash of the final 18 g while
    // the whole bar is on the scale isn't visible in a settled screenshot.
    const scale = name === 'density' && width === 390 && page.evaluate(async () => {
      const values = [];
      const start = performance.now();
      while (performance.now() - start < 5000) {
        const label = document.querySelector('svg[role="img"][aria-label] text')?.textContent;
        if (label && label !== values.at(-1)) values.push(label);
        if (label === '18 g') break;
        await new Promise(resolve => requestAnimationFrame(resolve));
      }
      return values;
    });
    await tap(radio(task.after));
    assert.match(await reading(), task.final);
    if (scale) assert.deepEqual(await scale, ['54 g', '…', '18 g']);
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

async function openViscosity(browser, step, small) {
  const page = await browser.newPage({ viewport: small ? { width: 320, height: 568 } : { width: 390, height: 844 },
    isMobile: true, hasTouch: true, reducedMotion: small ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(6000);
  const index = itemsOf(lessons.viscosity).findIndex(it => it.screen?.id === step);
  assert.ok(index > 0);
  await page.addInitScript(saved => localStorage.setItem('progress/v2/viscosity', JSON.stringify(saved)),
    { v: 2, lessonId: 'viscosity', revision: lessons.viscosity.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() });
  await page.goto(new URL('/lesson/viscosity?from=home', url).href);
  await page.getByTestId('lesson-step-viscosity-' + step).waitFor();
  return page;
}

async function checkWarm(browser) {
  const page = await openViscosity(browser, 'warm', true);
  try {
    await page.getByRole('button', { name: 'Go to question', exact: true }).waitFor();
    assert.ok(await page.getByRole('slider').isVisible(), 'temperature control left the first page');
    assert.ok(await page.locator('svg[viewBox^="0 0 340 "]:visible').first().isVisible(), 'missing tube');
    console.log('PASS warm: prompt, tube and slider together at 320');
  } finally { await page.context().close(); }
}

// The optional timing comparison used to run a private wall clock under
// the leave sheet. The pupil missed the lead change after choosing Keep going.
async function checkReplay(browser) {
  const page = await openViscosity(browser, 'viscosity-trace', false);
  const button = name => page.getByRole('button', { name, exact: true });
  const beads = page.locator('svg circle[r="1.8"]');
  const read = () => beads.evaluateAll(nodes => nodes.map(c => Number(c.getAttribute('cy'))));
  try {
    await button('Compare runs').tap();
    await button('Replay 4×').waitFor();
    const end = await read();
    assert.equal(end.length, 2);
    await button('Replay 4×').tap();
    await page.waitForTimeout(300);
    await button('Close the lesson').tap();
    await button('Keep going').waitFor();
    await page.waitForTimeout(200);
    const held = await read();
    assert.notDeepEqual(held, end);
    await page.waitForTimeout(850);
    assert.deepEqual(await read(), held, 'timing replay continued behind the leave sheet');
    await button('Keep going').tap();
    await page.waitForTimeout(500);
    const resumed = await read();
    assert.ok(resumed.every((y, i) => y > held[i] && y < end[i]), 'clock should resume at the paused gates');
    await page.waitForFunction(end => {
      const ys = Array.from(document.querySelectorAll('svg circle[r="1.8"]'), c => Number(c.getAttribute('cy')));
      return ys.length === end.length && ys.every((y, i) => y === end[i]);
    }, end);
    assert.deepEqual(await read(), end);
    console.log('PASS gate replay, leave sheet and resume');
  } finally { await page.context().close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await checkReplay(browser);
    await checkWarm(browser);
    for (const [width, large] of [[320, false], [390, false], [320, true]]) {
      for (const task of cases) await test(browser, task, width, large);
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
