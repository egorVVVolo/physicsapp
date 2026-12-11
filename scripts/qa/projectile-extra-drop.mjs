import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { projectiles as lesson } from '../../src/content/motion/projectile-lesson.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8550');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname), 'use a disposable local browser');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const key = 'progress/v2/' + lesson.id;
const items = itemsOf(lesson);
const checks = [
  ['ledge', 320, 568, 'dark', 'Same range', /Not quite.*The ground is lower/],
  ['ledge', 390, 844, 'light', '60°', /Not quite.*60° lands closer/],
  ['ledge', 390, 844, 'light', '30°', /Correct prediction/],
  ['level', 320, 568, 'light', 'Same range', /Correct prediction/],
  ['level', 390, 844, 'dark', '60°', /Not quite.*They land at the same spot/],
];
try {
  for (const [step, width, height, colorScheme, prediction, feedback] of checks) {
    const index = items.findIndex(i => i.kind === 'screen' && i.screen.id === step);
    assert.ok(index >= 0);
    const ledge = step === 'ledge';
    const page = await browser.newPage({ viewport: { width, height }, colorScheme, hasTouch: true,
      isMobile: true, reducedMotion: colorScheme === 'dark' ? 'reduce' : 'no-preference' });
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
      const short = page.getByText(ledge ? /30°.*17\.69\s*m.*1\.70\s*s/ : /30°.*12\.71\s*m.*1\.22\s*s/);
      const tall = page.getByText(ledge ? /60°.*14\.71\s*m.*2\.45\s*s/ : /60°.*12\.71\s*m.*2\.12\s*s/);
      assert.equal(await tall.count(), 0, 'No final range/time before either landing');
      assert.equal(await resultsImage.count(), 0);
      await click('Step to the first landing');
      await visit(page.getByText('60°: still in the air', { exact: false }));
      const first = page.getByRole('img', { name: /30 degree ball has landed.*60 degree ball is still in the air/i });
      await visit(first);
      const viewBox = await first.locator('svg').getAttribute('viewBox');
      assert.equal(viewBox, '0 0 300 190');
      assert.equal(await tall.count(), 0, 'No result for the airborne ball');
      await click('Step to the next landing');
      await fit();

      // It used to split the actual endpoints and their numerical comparison
      // between parts at 320. Check them *before* visiting another part.
      const last = page.getByRole('img', { name: /has landed.*has also landed/i });
      const heading = page.getByRole('heading', { name: 'Both landed', exact: true });
      const takeaway = page.getByText(ledge ? '30° goes farther, 60° lands later' : 'Same range, different times', { exact: true });
      assert.equal(await page.getByTestId('phone-page-indicator').isVisible(), false, width + ' final comparison must fit by the plot');
      for (const element of [last, short, tall, heading, takeaway, page.getByText(feedback), button('Replay the flight'), button('Read the explanation')]) {
        assert.ok(await element.isVisible(), 'Both landings and their meaning fit: ' + element);
        const box = await element.boundingBox();
        assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1 && box.y >= 0 && box.y + box.height <= height);
      }
      assert.equal(await last.locator('svg').getAttribute('viewBox'), viewBox);
      assert.deepEqual(await last.locator('svg > circle').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('cy')))), [159,159]);
      const positions = await last.locator('svg > circle').evaluateAll(nodes => nodes.map(n => Number(n.getAttribute('cx'))));
      assert.equal(positions.length, 2);
      assert.ok(ledge ? positions[0] > positions[1] : Math.abs(positions[0] - positions[1]) < 0.001);
      assert.equal(await resultsImage.count(), 0, 'Extra evidence follows the observation');
      assert.equal(await button('Launch').count(), 0, 'Replay controls are secondary until requested');
      if (process.env.QA_SHOTS) {
        // Capture the settled comparison, not the first frame of Frame's entry motion.
        await page.waitForFunction(() => {
          const replay = [...document.querySelectorAll('button')].find(el => el.innerText === 'Replay the flight');
          if (!replay) return false;
          for (let el = replay; el; el = el.parentElement) {
            if (Number(getComputedStyle(el).opacity) < 0.99) return false;
          }
          return true;
        });
        await page.screenshot({path:join(process.env.QA_SHOTS, `flight-${step}-${width}-both-landed.png`)});
      }
      await click('Replay the flight');
      await visit(page.getByRole('img', { name: /both balls start there/i }));
      await click('First landing');
      await visit(first);
      await click('Launch');
      await visit(page.getByRole('img', { name: /both balls start there/i }));
      await click('Both landed');
      await visit(last);
      await visit(takeaway);
      await click('Read the explanation');
      if (ledge) {
        await visit(resultsImage);
        await visit(page.getByText('0.48 s extra', { exact: true }));
        await visit(page.getByText(/pass launch height on the way down/));
      } else {
        await visit(page.getByRole('math', { name: /^Range equals twice/ }));
      }
      await click('Show calculation');
      if (ledge) await visit(page.getByText(/before release/));
      else await visit(page.getByRole('math', { name: /^Time is zero at release/ }));
      await click('Hide calculation');
      if (ledge) await visit(resultsImage);
      else await visit(page.getByRole('math', { name: /^Range equals twice/ }));
      const after = await read();
      assert.equal(after.index, index);
      for (const field of ['picks', 'outcomes', 'wrong', 'marks']) assert.deepEqual(after[field], before[field]);
      await click('Continue');
      if (ledge) await visit(page.getByText(/train travels in a straight line/));
      else await visit(page.getByText(/Which equal-range assumption has changed/));
      await page.waitForFunction(({key, index}) => JSON.parse(localStorage.getItem(key)).state.index === index + 1, {key,index});
      await page.reload();
      if (ledge) await visit(page.getByText(/train travels in a straight line/));
      else await visit(page.getByText(/Which equal-range assumption has changed/));
      const saved = await read();
      assert.equal(saved.index, index + 1);
      for (const field of ['picks', 'outcomes', 'wrong', 'marks']) assert.deepEqual(saved[field], before[field]);
      assert.deepEqual(errors.filter(s => !s.includes('Minified React error #418')), []);
      console.log(`PASS ${step} · ${width}×${height} ${colorScheme}: ${prediction} feedback, shared clock, replay, calculation and saved checkpoint; unchanged grades`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
