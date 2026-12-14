// Feed a local Expo web export to this test. Each selector should be stable
// under changing the full plot, checking, making a mistake and trying again.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { levelIdOf } from '../../src/content/course.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8478');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const failures = [];
let checks = 0;

async function visit(lesson, index, { screen, phase }, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(6000);
  const key = 'progress/v2/' + lesson.id;
  const tag = [width, lesson.id, screen.id].join('-');
  const button = name => page.getByRole('button', { name, exact: true });
  const tabs = page.getByRole('radiogroup', { name: 'Pick a graph' }).getByRole('radio');
  page.on('pageerror', e => failures.push([tag, e.message]));
  const settle = async () => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(330);
  };
  const fit = async stage => {
    await settle();
    const body = page.getByTestId('phone-page-body');
    if (await body.isVisible()) {
      const layout = await body.evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
      assert.ok(Math.max(...layout) <= 2, stage + ' overflow ' + layout);
    }
    assert.equal(await page.getByTestId('phone-page-fallback').count(), 0, stage + ' scroll');
  };
  const showPicker = async () => {
    for (let part = 0; part < 4 && !await tabs.first().isVisible(); part++) {
      await page.getByTestId('phone-page-next').getByRole('button').or(button('View next part')).tap();
      await settle();
    }
    await tabs.first().waitFor();
    assert.equal(await tabs.count(), 3);
    assert.equal(await tabs.locator('svg').count(), 3);
    assert.ok(await button('Check').isDisabled());
  };
  const bounds = () => tabs.evaluateAll(ts => ts.map(t => {
    const { x, y, width, height } = t.getBoundingClientRect();
    return [x, y, width, height].map(Math.round);
  }));
  const choose = async id => {
    const radio = page.getByRole('radio', { name: 'Graph ' + id, exact: true });
    await radio.tap();
    assert.equal(await radio.getAttribute('aria-checked'), 'true');
  };
  try {
    await page.addInitScript(({ key, value }) => {
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem(key, JSON.stringify(value));
    }, { key, value: { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() } });
    await page.goto(new URL('/lesson/' + lesson.id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + lesson.id + '-' + screen.id).waitFor();
    const skip = button('Skip the opening animation');
    if (await skip.isVisible()) await skip.tap();
    await settle();
    await showPicker();
    const initial = await bounds();
    assert.ok(initial.every(([x, y, w, h]) => w >= 44 && h >= 44 && x >= 0 && y >= 0 && x + w <= width && y + h <= height));
    const trace = lesson.id === 'viscosity' && screen.id === 'vt-graph';
    const at = ms => page.getByRole('radio', { name: new RegExp('^Read at ' + ms + ' ms:') });
    if (trace) {
      for (const ms of [1, 6, 3]) {
        await at(ms).tap();
        assert.equal(await at(ms).getAttribute('aria-checked'), 'true');
        assert.ok(await button('Check').isDisabled(), 'moving the cursor selected an answer');
      }
    }
    for (const { id } of screen.graphs) {
      await choose(id);
      if (trace) assert.equal(await at(3).getAttribute('aria-checked'), 'true');
      await fit(id);
      assert.deepEqual(await bounds(), initial, id + ' shifted selector');
    }
    if (process.env.QA_SHOTS) await page.screenshot({ path: join(process.env.QA_SHOTS, tag + '.png') });
    const retry = width === 320 && phase === 'story';
    if (retry) {
      await choose(screen.graphs.find(g => !g.correct).id);
      await button('Check').tap();
      await button('Try again').waitFor();
      await fit('hint');
      assert.equal(await button('Why?').count(), 0);
      await button('Try again').tap();
      await settle();
      await showPicker();
    }
    await choose(screen.graphs.find(g => g.correct).id);
    await button('Check').tap();
    await button('Continue').waitFor();
    await fit('verdict');
    const before = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, key);
    assert.equal(before.outcomes[screen.id], retry ? 'assisted' : 'independent');
    // A short explanation fits inline. Only the longer ones need a separate Why? panel.
    if (await button('Why?').isVisible()) {
      await button('Why?').tap();
      await page.getByTestId('answer-explanation').waitFor();
    } else {
      await page.getByText('Correct!', { exact: true }).waitFor();
    }
    checks++;
  } catch (e) {
    failures.push([tag, e.message]);
    console.error(tag, e.message);
    if (process.env.QA_SHOTS) await page.screenshot({ path: join(process.env.QA_SHOTS, tag + '-failure.png') });
  } finally { await page.close(); }
}

try {
  let picks = 0;
  for (const lesson of Object.values(lessons)) {
    if (levelIdOf(lesson.id) === 'motion') continue;
    for (const [index, item] of itemsOf(lesson).entries()) {
      if (item.screen?.kind !== 'graphPick') continue;
      picks++;
      await Promise.all([visit(lesson, index, item, 320, 568), visit(lesson, index, item, 390, 844)]);
    }
  }
  console.log({ picks, checks, failures });
  assert.equal(picks, 11);
  assert.equal(failures.length, 0);
  assert.equal(checks, picks * 2);
} finally { await browser.close(); }
