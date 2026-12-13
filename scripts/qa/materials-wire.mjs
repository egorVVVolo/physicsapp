// Check the recorded dial and both controls together, including at large type.
// Run against a local Expo web export; all progress lives in disposable contexts.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
//   node scripts/qa/materials-wire.mjs http://127.0.0.1:8671
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { applyWire, parseWireDraft, writeWireDraft } from '../../src/lesson/materials/wire-draft.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8671');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const id = 'strain-energy', key = 'wire-test', storage = 'progress/v2/' + id, lesson = lessons[id];
const index = itemsOf(lesson).findIndex(item => item.screen?.id === key);
assert.ok(index > 0);
const loading = ['3', '200'].flatMap(raw => [{ raw }, 'check', 'next']).reduce(applyWire, parseWireDraft());
const released = [{ raw: '35' }, 'check', 'next', { raw: 'need' }, 'check', 'next',
  'take', 'take', 'answer'].reduce(applyWire, loading);

async function run(browser, d, width, height, large) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  try {
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const seed = { ...startState, index, picks: { [key]: writeWireDraft(d) } };
    await page.addInitScript(([k, v]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v));
    }, [storage, { v: 2, lessonId: id, revision: lesson.progressRevision, state: seed, updatedAt: 1704200000000 }]);
    const b = name => page.getByRole('button', { name, exact: true });
    const state = () => page.evaluate(([k, q]) => JSON.parse(JSON.parse(localStorage[k]).state.picks[q]), [storage, key]);
    const settle = async () => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500); };
    const ready = async () => {
      await page.getByTestId('lesson-step-' + id + '-' + key).waitFor({ state: 'attached' });
      if (large) await page.addStyleTag({ content: 'div[dir="auto"],input{font-size:29px!important;line-height:39px!important}' });
      await settle();
    };
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href); await ready();
    const strip = d.stage === 'win', unit = strip ? 'strip' : 'reading';
    const pane = await page.getByTestId('phone-page-body').boundingBox();
    for (const name of ['Previous ', 'Next ']) {
      const box = await b(name + unit).boundingBox();
      assert.ok(box && box.width >= 44 && box.height >= 44 && box.y >= pane.y &&
        box.y + box.height <= pane.y + pane.height + 1, name + unit + ' must fit with the plot');
    }
    await b((strip ? 'Next ' : 'Previous ') + unit).tap(); await settle();
    assert.equal((await state()).index, d.index + (strip ? 1 : -1));
    const input = page.getByRole('textbox', { name: strip ? /Work supplied, in millijoules/ : /exact difference in millimetres/ });
    const next = page.getByTestId('phone-page-next').getByRole('button');
    for (let i = 0; i < 6 && !await input.isVisible() && await next.isVisible(); i++) {
      await next.tap(); await settle();
    }
    await input.fill(strip ? '.035' : '0.60'); await input.blur(); await settle();
    await b('Check').tap(); await settle();
    if (strip) assert.match(await page.locator('body').innerText(), /millijoule/);
    const saved = await state();
    assert.equal(saved.mode, strip ? 'miss' : 'hit');
    await page.reload(); await ready();
    assert.deepEqual(await state(), saved);
    assert.deepEqual(errors, []);
    console.log('PASS', { stage: d.stage, width, height, large });
  } finally { await page.close(); }
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
try {
  for (const [w, h, large] of [[320, 568, true], [320, 568, false], [390, 844, false]]) {
    for (const d of [released, loading]) await run(browser, d, w, h, large);
  }
} finally { await browser.close(); }
