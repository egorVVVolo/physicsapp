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
  ['ledge', 320, 568, 'dark', 'Same range', 'Not quite'],
  ['ledge', 390, 844, 'light', '60°', 'Not quite'],
  ['ledge', 390, 844, 'light', '30°', 'Correct'],
  ['level', 320, 568, 'light', 'Same range', 'Correct'],
  ['level', 390, 844, 'dark', '60°', 'Not quite'],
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
      await fit();
      assert.equal(await page.getByTestId('phone-page-indicator').isVisible(), false, 'keep prediction together');
      for (const element of [
        page.getByRole('heading', { name: 'Which lands farther?', exact: true }),
        page.getByText(/12\s*m\/s each\. Ignore drag\./),
        page.getByRole('img', { name: /both balls start there/i }),
        ...['30°', 'Same range', '60°', 'First landing'].map(button),
      ]) assert.ok(await element.isVisible(), 'The whole prediction is visible without paging: ' + element);
      const opening = page.getByRole('img', { name: /both balls start there/i });
      const reference = opening.getByTestId('angle-flight-release');
      assert.equal(await reference.count(), ledge ? 1 : 0);
      if (ledge) {
        const floor = Number(await opening.getByTestId('angle-flight-ground').getAttribute('y1'));
        const release = Number(await reference.getAttribute('y1'));
        assert.equal(floor - release, 4 * 13, 'the dashed launch reference is 4 m above the floor on the plot');
      }
      assert.equal(await button('First landing').isEnabled(), false);
      assert.equal(await resultsImage.count(), 0);
      assert.equal(await page.getByRole('heading', { name: '30° goes farther', exact: true }).count(), 0);
      const before = await read();
      await click(prediction);
      const short = page.getByText(ledge ? /30°.*17\.69\s*m.*1\.70\s*s/ : /30°.*12\.71\s*m.*1\.22\s*s/);
      const tall = page.getByText(ledge ? /60°.*14\.71\s*m.*2\.45\s*s/ : /60°.*12\.71\s*m.*2\.12\s*s/);
      assert.equal(await tall.count(), 0, 'No final range/time before either landing');
      assert.equal(await resultsImage.count(), 0);
      await click('First landing');
      await visit(page.getByText('60° is still in the air', { exact: false }));
      const first = page.getByRole('img', { name: /30 degree ball has landed.*60 degree ball is still in the air/i });
      await visit(first);
      const viewBox = await first.locator('svg').getAttribute('viewBox');
      assert.equal(viewBox, '0 0 300 190');
      assert.equal(await tall.count(), 0, 'No result for the airborne ball');
      await click('Next landing');
      await fit();

      // It used to split the actual endpoints and their numerical comparison
      // between parts at 320. Check them *before* visiting another part.
      const last = page.getByRole('img', { name: /has landed.*has also landed/i });
      const takeaway = page.getByRole('heading', { name: ledge ? '30° goes farther' : 'Same range', exact: true });
      const verdict = button('Why?').getByTestId('button-verdict').getByText(feedback, { exact: true });
      assert.equal(await page.getByTestId('phone-page-indicator').isVisible(), false, width + ' final comparison must fit by the plot');
      for (const element of [last, short, tall, takeaway, verdict, button('Replay the flight'), button('Why?')]) {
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
      if (colorScheme === 'dark') {
        // Reduced motion opens the first still, with the same manual evidence.
        await visit(page.getByRole('img', { name: /both balls start there/i }));
        assert.equal(await button('Pause flight').count(), 0);
      } else {
        await click('Pause flight');
        await visit(button('Resume flight'));
        const steep = page.getByTestId('angle-flight-steep');
        const paused = await steep.getAttribute('cx');
        await page.waitForTimeout(150);
        assert.equal(await steep.getAttribute('cx'), paused, 'Pause must stop the actual SVG');
        await click('Resume flight');
        const frames = await page.evaluate(async () => {
          const samples = [];
          const readBall = id => {
            const ball = document.querySelector('[data-testid="angle-flight-' + id + '"]');
            if (!ball) throw Error('Missing ' + id + ' replay marker');
            return [+ball.getAttribute('cx'), +ball.getAttribute('cy')];
          };
          const until = performance.now() + 6000;
          while (performance.now() < until) {
            await new Promise(requestAnimationFrame);
            const [x1, y1] = readBall('shallow'), [x2, y2] = readBall('steep');
            samples.push([x1, y1, x2, y2]);
            if (x2 > 40 && Math.abs(y2 - 159) < 0.001) break;
          }
          return samples;
        });
        // Independent of the app model: read time from the upper ball's horizontal travel.
        // Axes 13 drawing units/metre, x=38 at launch. Gravity is 9.81 m/s² here.
        const depth = ledge ? 4 : 0, vy = 6 * Math.sqrt(3);
        const firstTime = (6 + Math.sqrt(36 + 2 * 9.81 * depth)) / 9.81;
        const heightAt = (u, t) => 159 - 13 * (depth + u * t - 4.905 * t * t);
        let previous = 0, airborne = 0, grounded = 0;
        for (const [x1, y1, x2, y2] of frames) {
          const t = (x2 - 38) / (13 * 6);
          assert.ok(t >= previous - 0.00001, 'The film never rewinds');
          const low = Math.min(t, firstTime);
          assert.ok(Math.abs(x1 - (38 + 13 * vy * low)) < 0.05 && Math.abs(y1 - heightAt(6,low)) < 0.05,
            '30° follows its parabola and stays at first impact');
          assert.ok(Math.abs(y2 - heightAt(vy,t)) < 0.05, '60° follows the same clock');
          if (t > previous) {
            if (t < firstTime) airborne++;
            else grounded++;
          }
          previous = t;
        }
        assert.ok(airborne > 7 && grounded > 4, 'Replay shows both stages in motion');
        assert.ok(Math.abs(frames.at(-1)[3] - 159) < 0.001, 'Both land');
      }
      await click('First landing');
      await visit(first);
      await click('Launch');
      await visit(page.getByRole('img', { name: /both balls start there/i }));
      await click('Both landed');
      await visit(last);
      await visit(takeaway);
      await click('Why?');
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
      else await visit(page.getByText(/Which rule no longer holds at landing/));
      await page.waitForFunction(({key, index}) => JSON.parse(localStorage.getItem(key)).state.index === index + 1, {key,index});
      await page.reload();
      if (ledge) await visit(page.getByText(/train travels in a straight line/));
      else await visit(page.getByText(/Which rule no longer holds at landing/));
      const saved = await read();
      assert.equal(saved.index, index + 1);
      for (const field of ['picks', 'outcomes', 'wrong', 'marks']) assert.deepEqual(saved[field], before[field]);
      assert.deepEqual(errors.filter(s => !s.includes('Minified React error #418')), []);
      console.log(`PASS ${step} · ${width}×${height} ${colorScheme}: ${prediction} feedback, shared clock, replay, calculation and saved checkpoint; unchanged grades`);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
