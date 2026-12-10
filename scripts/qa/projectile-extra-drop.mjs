import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { projectiles as lesson } from '../../src/content/motion/projectile-lesson.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8550');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'use a disposable local browser');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'ledge');
const key = 'progress/v2/' + lesson.id;
assert.ok(index >= 0);
try {
  for (const [width, height, colorScheme, prediction, feedback] of [
    [320, 568, 'dark', 'Same range', /Not quite.*Equal range held for level ground/],
    [390, 844, 'light', '60°', /Not quite.*60° stays in the air longer overall/],
    [390, 844, 'light', '30°', /Correct.*landing points match your prediction/],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    await page.addInitScript(({ key, value }) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem(key, JSON.stringify(value));
    }, { key, value: { v: 2, lessonId: lesson.id, revision: lesson.progressRevision, updatedAt: Date.now(), state: { ...startState, index } } });
    const button = name => page.getByRole('button', { name, exact: true });
    const resultsImage = page.getByRole('img', { name: /extra drop only.*at different times.*0.48 seconds.*4.98 metres.*0.33 seconds.*2.00 metres/i });
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, key);
    async function fit() {
      const body = page.getByTestId('phone-page-body');
      await body.waitFor();
      await page.waitForFunction(() => {
        const node = document.querySelector('[data-testid="phone-page-body"]');
        return node && node.clientHeight > 0 && node.scrollHeight <= node.clientHeight + 3;
      });
    }
    async function visit(target) {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const back = page.getByTestId('phone-page-back');
      if (!await target.isVisible()) {
        for (let i = 0; i < 10 && await back.isVisible() && await back.isEnabled(); i++) {
          await fit();
          if (!await back.isEnabled()) break;
          await back.click();
        }
      }
      for (let i = 0; i < 12 && !await target.isVisible(); i++) {
        const next = page.getByTestId('phone-page-next').getByRole('button');
        if (await next.isVisible()) {
          await fit();
          await next.click();
        } else await page.waitForTimeout(100);
      }
      await target.waitFor();
      await fit();
    }
    const click = async name => { const b = button(name); await visit(b); await b.click(); };
    try {
      await page.goto(new URL('/lesson/one-clock', origin).href);
      await button('Close the lesson').waitFor();
      await visit(button('Step to the first landing'));
      assert.equal(await button('Step to the first landing').isEnabled(), false);
      assert.equal(await resultsImage.count(), 0);
      assert.equal(await page.getByText('30° goes farther, 60° lands later').count(), 0);
      const before = await read();
      await click(prediction);
      assert.equal(await resultsImage.count(), 0);
      await click('Step to the first landing');
      await visit(page.getByText('60°: still in the air', { exact: false }));
      await click('Step to the next landing');
      await visit(page.getByText(feedback));
      assert.equal(await resultsImage.count(), 0, 'extra evidence follows the observation');
      await click('Launch');
      await visit(page.getByRole('img', { name: /both balls start there/i }));
      await click('Both landed');
      await click('Read the explanation');
      await visit(resultsImage);
      await visit(page.getByText('0.48 s extra', { exact: true }));
      if (process.env.QA_SHOTS) {
        await page.screenshot({ path: join(process.env.QA_SHOTS, `extra-drop-${width}-${prediction.replace(/[^\w]+/g, '-')}.png`) });
      }
      await visit(page.getByText(/starts slower downward/));
      await click('Show calculation');
      await visit(page.getByText(/before release/));
      await click('Hide calculation');
      await visit(resultsImage);
      const after = await read();
      assert.equal(after.index, index);
      for (const field of ['picks', 'outcomes', 'wrong', 'marks']) assert.deepEqual(after[field], before[field]);
      await click('Continue');
      await visit(page.getByText(/train travels in a straight line/));
      assert.deepEqual(errors.filter(s => !s.includes('Minified React error #418')), []);
      console.log(`PASS ${width}×${height} ${colorScheme}: ${prediction} feedback, shared clock, replay, extra-drop evidence, calculation and Continue; unchanged grades`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
