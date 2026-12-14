// Device-shaped geometry contract for the large lesson stage. Runs against
// an isolated local Expo export and never modifies a learner's saved attempt.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8530');
assert.equal(origin.hostname, '127.0.0.1');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const scenes = [
  ['free-body', 'steeper'], ['momentum', 'bounce'], ['work', 'ramp'],
  ['density-upthrust', 'deeper'], ['young', 'press'],
];
try {
  for (const [width, height] of [[320, 568], [390, 844]]) for (const [id, step] of scenes) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
      colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    try {
      const lesson = lessons[id];
      const index = itemsOf(lesson).findIndex(i => i.screen?.id === step);
      assert.ok(index >= 0);
      await page.addInitScript(saved => {
        localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
        localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
      }, { v: 2, lessonId: id, revision: lesson.progressRevision,
        state: { ...startState, index }, updatedAt: Date.now() });
      await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
      const screen = page.getByTestId('lesson-step-' + id + '-' + step);
      await screen.waitFor();
      await page.evaluate(() => document.fonts.ready);
      const ruler = screen.getByRole('slider');
      const nextPart = page.getByRole('button', { name: 'Next part', exact: true });
      for (let turn = 0; turn < 3 && !await ruler.isVisible() && await nextPart.isVisible(); turn++) {
        await nextPart.tap();
      }
      await ruler.waitFor();
      const svg = screen.locator('svg[viewBox^="0 0 340 "]:visible').first();
      await svg.waitFor();
      const box = await svg.boundingBox();
      assert.ok(box.width >= width - 12, `${id}/${step} uses only ${box.width}px of ${width}px`);
      assert.ok(box.x >= 1 && box.x + box.width <= width - 1, 'stage hugs the edge or overflows');
      assert.ok(box.height >= 115, 'scene too short to show apparatus clearly');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const current = await ruler.getAttribute('aria-valuenow');
      await ruler.press(current === await ruler.getAttribute('aria-valuemax') ? 'Home' : 'End');
      assert.notEqual(await ruler.getAttribute('aria-valuenow'), current, 'visually bigger ruler must still move');
      assert.deepEqual(errors, []);
      console.log(id, step, width, Math.round(box.width), Math.round(box.height));
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
