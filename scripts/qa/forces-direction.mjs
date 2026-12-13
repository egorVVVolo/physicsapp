// A calculation or a correction must appear when requested, not behind Next part.
// Serve an Expo web export locally; all progress stays in disposable contexts.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
//   node scripts/qa/forces-direction.mjs http://127.0.0.1:8671
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8671');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const id = 'f-ma', key = 'force-direction', lesson = lessons[id], storage = 'progress/v2/' + id;
const index = itemsOf(lesson).findIndex(item => item.screen?.id === key);
assert.ok(index > 0);
const before = { ...startState, index, picks: { hook: 'more' },
  outcomes: { puck: 'independent', 'tow.a': 'assisted' }, marks: { 'tow.a': [1, 2] } };

async function run(browser, width, height, large = false) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  try {
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(7500);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.addInitScript(([k, seed]) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem(k, JSON.stringify(seed));
    }, [storage, { v: 2, lessonId: id, revision: lesson.progressRevision, state: before, updatedAt: 1704200000000 }]);
    const b = name => page.getByRole('button', { name, exact: true });
    const field = name => page.getByRole('textbox', { name, exact: true });
    const next = page.getByTestId('phone-page-next').getByRole('button'), back = page.getByTestId('phone-page-back');
    const state = () => page.evaluate(k => JSON.parse(localStorage[k]).state, storage);
    const settle = async () => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(width === 320 ? 150 : 480);
    };
    const ready = async () => {
      await page.getByTestId('lesson-step-' + id + '-' + key).waitFor({ state: 'attached' });
      if (large) await page.addStyleTag({ content: 'div[dir="auto"],input{font-size:29px!important;line-height:39px!important}' });
      await settle();
    };
    const tap = async control => { await control.tap(); await settle(); };
    async function seek(control) {
      if (await control.isVisible()) return control;
      for (let i = 0; i < 10 && await back.isVisible() && await back.isEnabled(); i++) await tap(back);
      for (let i = 0; i < 10 && !await control.isVisible() && await next.isVisible(); i++) await tap(next);
      assert.ok(await control.isVisible(), 'Missing ' + control);
      return control;
    }
    const hit = async name => tap(await seek(b(name)));
    const visible = async pattern => assert.match((await page.locator('body').innerText()).replace(/\s+/gu, ' '), pattern);
    const entry = async (label, text) => {
      const input = await seek(field(label));
      await input.fill(text); await input.blur(); await settle();
    };
    const reload = async () => {
      const saved = await state();
      await page.reload(); await ready();
      for (const k of ['index', 'picks', 'outcomes', 'marks', 'wrong']) assert.deepEqual((await state())[k], saved[k]);
    };

    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href); await ready();
    await hit('−8 N'); await hit('Check resultant');
    await visible(/opposite|subtract/i);
    await hit('−4 N'); await hit('Check resultant'); await hit('Left'); await reload();
    await hit('See 0.5 s'); await visible(/Still moving right|You chose left/i);
    for (const shot of ['0.5', '1.5', '2.5']) {
      if (shot !== '0.5') await hit('See ' + shot + ' s');
      await hit('Show the calculation');
      await visible(/ΣF =/);
      await hit('Hide the calculation');
    }
    await hit('Try another cart');
    const a = 'Signed acceleration in m/s²', v = 'Signed velocity at 2 s in m/s', t = 'Turning time in s';
    await entry(a, '−1,5'); await entry(v, '0.75'); await entry(t, '2.5');
    await hit('Check my result');
    await visible(/leftward cable/i);
    if (!large) assert.ok(await field(a).isVisible(), 'The correction must stay beside the erroneous acceleration');
    await reload();
    await visible(/leftward cable/i);
    await hit('Change acceleration sign');
    await hit('Check my result'); await visible(/initial velocity/i);
    await hit('Change velocity sign'); await reload();
    assert.match(await (await seek(field(v))).inputValue(), /^[−-]0\.75$/);
    await entry(t, '2'); await hit('Check my result'); await visible(/cart turns/i);
    if (!large) {
      assert.ok(await b('Check my result').isVisible(), 'The pupil should not have a final page with only Skip');
      assert.ok(await field(t).isVisible());
    }
    await entry(t, '2.5'); await hit('Check my result'); await hit('Show the calculation');
    await visible(/second cart/i); await hit('Hide the calculation'); await hit('Finish challenge');
    await page.waitForFunction(k => JSON.parse(localStorage[k]).state.finished, storage);
    const done = await state();
    for (const k of ['outcomes', 'marks', 'wrong']) assert.deepEqual(done[k], before[k]);
    assert.deepEqual(errors, []);
    console.log('PASS', { width, height, large });
  } finally { await context.close(); }
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
try {
  await run(browser, 320, 568);
  await run(browser, 390, 844);
  await run(browser, 320, 568, true);
} finally { await browser.close(); }
