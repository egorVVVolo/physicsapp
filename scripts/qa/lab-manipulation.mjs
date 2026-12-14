// One causal manipulation per post-Motion lesson. Read the *rendered* apparatus,
// not the ruler or answer text: a slider that only changes a label fails here.
// Use an Expo web export from this same checkout; QA_SHOTS retains the evidence.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const examples = {
  'free-body': 'steeper', 'f-ma': 'pull', 'normal-reaction': 'slider', 'terminal-velocity': 'speeding',
  momentum: 'bounce', collisions: 'heavier', moments: 'angle', balance: 'seesaw',
  work: 'turn-pull', 'ke-gpe': 'test-track', conservation: 'drop-bench', power: 'gate-pair',
  'density-upthrust': 'deeper', viscosity: 'warm',
  hooke: 'zero-mark', young: 'press', 'material-graphs': 'unload-samples', 'strain-energy': 'mean-push',
};
assert.deepEqual(Object.keys(examples), course.levels.slice(1).flatMap(l => l.lessons.map(s => s.id)));
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8478');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const shots = process.env.QA_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const failures = [], results = [];
const filter = new RegExp(process.env.QA_FILTER || '.');

async function visit(id, step, viewport) {
  const lesson = lessons[id];
  const items = itemsOf(lesson);
  const index = items.findIndex(it => it.screen?.id === step);
  assert.ok(index >= 0);
  const screen = learnerScreen(id, items[index].screen);
  const estimate = screen.kind === 'estimate';
  const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true,
    colorScheme: viewport.width === 320 ? 'dark' : 'light', reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const tag = [id, step, viewport.width].join('-');
  const button = name => page.getByRole('button', { name, exact: true });
  const scene = page.locator('svg[viewBox^="0 0 340 "]:visible').first();
  const slider = page.locator('[aria-valuenow][aria-valuemax]:visible').first();
  const model = () => scene.evaluate(svg => Array.from(
    svg.querySelectorAll('path,line,rect,polyline,polygon,ellipse,circle,g'),
    el => Array.from(el.attributes).filter(a => a.name !== 'id' && !a.value.includes('url('))
      .map(a => a.name + '=' + a.value).join(' '),
  ).join('|'));
  const fit = async () => {
    await page.waitForTimeout(170);
    assert.equal(await page.getByTestId('phone-page-fallback').count(), 0, 'scroll fallback');
    const body = page.getByTestId('phone-page-body');
    if (await body.isVisible()) {
      const spill = await body.evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
      assert.ok(Math.max(...spill) <= 2, 'overflow ' + spill);
    }
  };
  const reveal = async target => {
    await fit();
    for (let part = 0; part < 4 && !await target.isVisible() && await button('Next part').isVisible(); part++) {
      await button('Next part').tap();
      await fit();
    }
    await target.waitFor();
  };
  page.on('pageerror', e => failures.push([tag, e.message]));
  try {
    await page.addInitScript(saved => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
    }, { v: 2, lessonId: id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await reveal(slider);
    const go = button(estimate ? 'Check' : 'Go to question');
    assert.ok(await go.isDisabled(), 'no action required');
    const start = await slider.getAttribute('aria-valuenow');
    const before = await model();
    await slider.press(start === await slider.getAttribute('aria-valuemax') ? 'Home' : 'End');
    await fit();
    const end = await slider.getAttribute('aria-valuenow');
    assert.notEqual(start, end);
    assert.ok(before !== await model(), 'apparatus did not change');
    assert.ok(await go.isEnabled(), 'action did not unlock next step');
    const { x, y, width, height } = await scene.boundingBox();
    assert.ok(width >= 220 && height >= 75 && x >= -1 && x + width <= viewport.width + 1
      && y >= -1 && y + height <= viewport.height + 1, 'apparatus out of view');
    if (shots) await page.screenshot({ path: join(shots, tag + '.png') });
    await go.tap();
    if (!estimate) {
      const opts = screen.question.options;
      const option = correct => page.getByRole('radio', {
        name: opts.find(o => !!o.correct === correct).label, exact: true,
      });
      await reveal(option(false));
      await option(false).tap();
      await fit();
      assert.ok(!await button('Continue').isVisible() || await button('Continue').isDisabled());
      await option(true).tap();
    }
    await reveal(button('Continue'));
    await button('Continue').tap();
    const next = items[index + 1].screen?.id ?? 'check-intro';
    await page.getByTestId('lesson-step-' + id + '-' + next).waitFor();
    const row = { tag, start, end, size: [width, height].map(Math.round), next };
    results.push(row);
    console.log(JSON.stringify(row));
  } catch (e) {
    failures.push([tag, e.message.slice(0, 300)]);
    console.error('FAIL', tag, e.message.slice(0, 220));
    if (shots) await page.screenshot({ path: join(shots, tag + '-failure.png') });
  } finally { await page.close(); }
}

try {
  for (const [id, step] of Object.entries(examples)) {
    if (filter.test(id)) for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
      await visit(id, step, viewport);
    }
  }
} finally { await browser.close(); }
assert.deepEqual(failures, []);
assert.ok(results.length > 0);
console.log(results.length + ' rendered manipulations and onward transitions verified');
