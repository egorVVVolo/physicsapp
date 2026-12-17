// Run against a local static Expo export; each case uses an isolated progress profile.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8081/');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const tasks = [
  ['free-body', 'wall', /top of the ladder.*smooth wall|perfectly smooth wall/i,
    ['at right angles to the wall, away from it', 'at right angles to the ladder', 'straight up the wall'], 'perp'],
  ['normal-reaction', 'slowing', /Bo rises but slows.*comparing its length with W|Bo travels up but loses speed/i,
    ['shorter N arrow', 'equal N arrow', 'longer N arrow'], 'equal'],
];
const sizes = [[320, 568, 'reduce', 150], [390, 844, 'no-preference', 100], [1366, 800, 'reduce', 100]];

async function run([id, step, prompt, labels, miss], [width, height, reducedMotion, zoom]) {
  const touch = width <= 390;
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch, reducedMotion,
    colorScheme: zoom > 100 ? 'dark' : 'light' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  page.setDefaultTimeout(7500);
  const lesson = lessons[id], items = itemsOf(lesson), index = items.findIndex(x => x.screen?.id === step);
  const key = 'progress/v2/' + id;
  const next = items[index + 1].screen;
  const view = page.getByTestId(`lesson-step-${id}-${step}`);
  const heading = view.getByRole('heading', { name: prompt });
  const btn = name => view.getByRole('button', { name }).filter({ visible: true }).first();
  const choose = page.getByRole('radio', { name: labels[0], exact: true });
  const hit = async which => {
    await page.waitForFunction(label => [...(document.querySelector(`[aria-label="${label}"]`)?.parentElement?.querySelectorAll('svg polygon[fill="none"]') || [])]
      .some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; }), labels[0]);
    const points = await page.evaluate(names => {
      const target = document.querySelector(`[aria-label="${names[0]}"]`);
      return [...target.parentElement.querySelectorAll('svg polygon[fill="none"]')].slice(0, 3).map((arrow, i) => {
        const [x,y] = arrow.getAttribute('points').split(' ')[0].split(',').map(Number);
        const tip = new DOMPoint(x, y).matrixTransform(arrow.getScreenCTM());
        const n = names[i];
        const picked = document.elementFromPoint(tip.x, tip.y)?.closest('[role=radio]');
        const box = document.querySelector(`[aria-label="${n}"]`)?.getBoundingClientRect();
        return { x: tip.x, y: tip.y, label: picked?.getAttribute('aria-label'), width: box?.width, height: box?.height };
      });
    }, labels);
    assert.equal(points.length, labels.length);
    for (let i = 0; i < labels.length; i++) {
      if (!points[i].width) continue; // rejected radio has a new accessible name on retry
      assert.equal(points[i].label, labels[i]);
      assert.ok(points[i].width >= 44 && points[i].height >= 44);
    }
    if (touch) await page.touchscreen.tap(points[which].x, points[which].y);
    else {
      await view.getByRole('radio', { name: labels[which], exact: true }).focus();
      await page.keyboard.press('Space');
    }
  };
  try {
    await page.addInitScript(({key, saved, zoom}) => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage[key] = JSON.stringify(saved);
      if (zoom !== 100) document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = `html,body,#root,#root *{-webkit-text-size-adjust:${zoom}%!important;text-size-adjust:${zoom}%!important}`;
        document.head.append(style);
      }, { once: true });
    }, {key, zoom, saved: {v: 2, lessonId: id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() }});
    await page.goto(new URL(`lesson/${id}?from=learn`, origin).href);
    await view.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await choose.waitFor();
    assert.ok(await heading.isVisible(), 'arrows arrived before the question');
    if (zoom > 100) assert.equal(await heading.evaluate(e => getComputedStyle(e).webkitTextSizeAdjust), `${zoom}%`);
    assert.ok(await btn(/^Check$/).isVisible(), 'Check is on another part');
    assert.ok(await btn(/^Check$/).isDisabled(), 'an unselected answer is checkable');
    if (touch) {
      const bounds = await heading.boundingBox();
      assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height < height);
      assert.equal(await page.getByTestId('phone-page-fallback').count(), 0);
      assert.equal(await page.getByTestId('phone-page-indicator').count(), 0);
    }
    if (process.env.QA_SHOTS) await page.screenshot({path: join(process.env.QA_SHOTS, `${step}-${width}-prompt.png`)});
    const verdictOf = control => control.evaluate(e => document.getElementById(e.getAttribute('aria-describedby'))?.textContent);
    await hit(1);
    await btn(/^Check$/).click();
    const retry = btn(/^Try again$/i);
    await retry.waitFor();
    assert.equal(await verdictOf(retry), 'Not quite');
    await retry.click();
    await choose.waitFor();
    assert.ok(await heading.isVisible());
    await hit(0);
    await btn(/^Check$/).click();
    const cont = btn(/^Continue$/i);
    await cont.waitFor();
    assert.equal(await verdictOf(cont), 'Correct');
    if (process.env.QA_SHOTS) await page.screenshot({path: join(process.env.QA_SHOTS, `${step}-${width}-result.png`)});
    const record = await page.evaluate(k => JSON.parse(localStorage[k]).state, key);
    assert.equal(record.outcomes[step], 'assisted');
    assert.deepEqual(record.wrong[step], [miss]);
    const why = btn(/^Why\?$/);
    await why.click();
    const hide = touch ? page.getByRole('dialog').getByRole('button', { name: 'Hide explanation' }) : btn(/^Hide explanation$/);
    await hide.click();
    await cont.click();
    await page.getByTestId(`lesson-step-${id}-${next.id}`).waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS', id, step, width, zoom, 'cue, hit targets, retry, saved outcome, next');
  } finally { await page.close(); }
}
try {
  const results = await Promise.allSettled(tasks.flatMap(task => sizes.map(size => run(task, size))));
  const errors = results.filter(r => r.status === 'rejected').map(r => r.reason);
  if (errors.length) throw new AggregateError(errors);
} finally { await browser.close(); }
