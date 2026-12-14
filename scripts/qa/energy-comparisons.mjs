// Make a false prediction before comparing the two setups. The learner's
// original slider reading and the last contrast must survive the round trip.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { comparison, reading } from '../../src/lesson/energy/comparison.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8478');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const shots = process.env.QA_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const failures = [];
const normalize = text => text.replace(/\s+/g, ' ');
const tests = ['work', 'ke-gpe', 'conservation', 'power'];
const profiles = [{ width: 320, height: 568 }, { width: 390, height: 844 }];

async function run(id, viewport) {
  const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true,
    colorScheme: viewport.width === 320 ? 'dark' : 'light',
    reducedMotion: viewport.width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(7500);
  const items = itemsOf(lessons[id]);
  const index = items.findIndex(it => it.screen?.kind === 'explore' && comparison(it.screen));
  const screen = learnerScreen(id, items[index].screen);
  const rig = comparison(screen);
  const tag = [id, viewport.width].join('-');
  const screenshot = async kind => {
    if (shots) await page.screenshot({ path: join(shots, tag + '-' + kind + '.png') });
  };
  const button = name => page.getByRole('button', { name, exact: true });
  const radio = name => page.getByRole('radio', { name, exact: true });
  const fit = async () => {
    await page.waitForTimeout(170);
    assert.equal(await page.getByTestId('phone-page-fallback').count(), 0, 'scroll fallback');
    const body = page.getByTestId('phone-page-body');
    if (await body.isVisible()) {
      const spill = await body.evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
      assert.ok(Math.max(...spill) <= 2, 'overflow ' + spill);
    }
  };
  const reach = async target => {
    await fit();
    for (let n = 0; n < 5 && !await target.isVisible() && await button('Next part').isVisible(); n++) {
      await button('Next part').tap();
      await fit();
    }
    await target.waitFor();
  };
  const instrument = page.getByTestId('energy-pair');
  const slider = page.locator('[aria-valuenow][aria-valuemax]:visible').first();
  page.on('pageerror', e => failures.push([tag, e.message]));
  try {
    await page.addInitScript(saved => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
    }, { v: 2, lessonId: id, revision: lessons[id].progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + screen.id).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await reach(slider);
    await slider.press('End');
    const value = Number(await slider.getAttribute('aria-valuenow'));
    assert.equal(value, screen.slider.max);
    await screenshot('trial');
    await button('Go to question').tap();
    const wrong = screen.question.options.find(o => !o.correct);
    const right = screen.question.options.find(o => o.correct);
    await reach(radio(wrong.label));
    await radio(wrong.label).tap();
    await fit();
    assert.equal(await instrument.count(), 0);
    await screenshot('hint');
    await reach(radio(right.label));
    await radio(right.label).tap();
    await instrument.waitFor();
    await fit();
    await screenshot('pair');
    const labels = new Set(), drawings = new Set();
    const frame = await instrument.boundingBox();
    for (const [i, stop] of rig.stops.entries()) {
      if (i === 1) await radio(rig.stops[0]).press('ArrowRight');
      else await radio(stop).tap();
      await fit();
      assert.equal(await radio(stop).getAttribute('aria-checked'), 'true');
      assert.deepEqual(await instrument.boundingBox(), frame, 'moving measurement area');
      const label = await instrument.getAttribute('aria-label');
      assert.ok(label && !/undefined|NaN/.test(label));
      labels.add(label);
      drawings.add(await instrument.evaluate(el => Array.from(el.querySelectorAll('rect,path,circle,g'),
        shape => ['d', 'width', 'height', 'cy', 'x', 'transform'].map(k => shape.getAttribute(k))).flat().join('|')));
      await screenshot(i);
    }
    assert.equal(labels.size, 3);
    assert.equal(drawings.size, 3);
    await button('Why?').press('Enter');
    const why = page.getByTestId('answer-explanation');
    await why.waitFor();
    assert.ok(normalize(await why.innerText()).includes(normalize(reading(rig, value))));
    await page.keyboard.press('Escape');
    await why.waitFor({ state: 'hidden' });
    await reach(button('Back to the model'));
    await button('Back to the model').tap();
    await reach(slider);
    assert.equal(Number(await slider.getAttribute('aria-valuenow')), value);
    await button('Return to comparison').tap();
    await instrument.waitFor();
    await fit();
    assert.equal(await radio(rig.stops[2]).getAttribute('aria-checked'), 'true');
    await reach(button('Continue'));
    await button('Continue').tap();
    await page.getByTestId('lesson-step-' + id + '-' + items[index + 1].screen.id).waitFor();
    console.log('OK', tag);
  } catch (e) {
    failures.push([tag, e.message.slice(0, 320)]);
    console.error('FAIL', tag, e.message.slice(0, 320));
    await screenshot('failure');
  } finally { await page.close(); }
}

try {
  for (const id of tests) for (const viewport of profiles) await run(id, viewport);
} finally { await browser.close(); }
assert.deepEqual(failures, []);
