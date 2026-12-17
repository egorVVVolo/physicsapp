// Checks the rendered geometry before acting. Locator actions alone can scroll an obscured control into view.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { positionGraph as lesson } from '../../src/content/motion/observing.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8881/physicsapp/');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const key = 'progress/v2/' + lesson.id;
const checkpoint = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.kind === 'challenge');
const tangent = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'match-tangent');
assert.ok(checkpoint > tangent && tangent > 0);
const grade = { outcomes: { 'stop-at-seven': 'independent' }, wrong: { 'sled-tangent': ['2 m/s'] },
  marks: { 'sled-tangent': [1, 2] }, picks: { 'sled-tangent': '4' } };
const profiles = [
  { width: 320, height: 568, large: true, reduce: true, touch: true },
  { width: 320, height: 568, large: true, reduce: false, touch: true },
  { width: 390, height: 844, large: false, reduce: false, touch: true },
  { width: 1366, height: 768, large: false, reduce: true, touch: false },
];
let count = 0;
try {
  for (const profile of profiles) {
    const { width, height, large, reduce, touch } = profile;
    const tag = [width, reduce ? 'reduced' : 'motion'].join('-');
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
      colorScheme: reduce ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    page.setDefaultTimeout(7500);
    const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
    const heading = name => page.getByRole('heading', { name, exact: true }).filter({ visible: true });
    const test = name => page.getByTestId(name).filter({ visible: true });
    const plot = page.getByRole('img', { name: /^Position against time\. The marked point/ }).filter({ visible: true });
    const packet = () => page.evaluate(k => JSON.parse(localStorage[k]).state, key);
    const settle = async () => {
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      await page.waitForTimeout(reduce ? 180 : 420);
    };
    const shot = async name => {
      if (process.env.QA_SHOTS) await page.screenshot({ path: join(process.env.QA_SHOTS, tag + '-' + name + '.png') });
    };
    async function visible(target) {
      await target.waitFor();
      const box = await target.boundingBox();
      assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1 && box.y >= -1 && box.y + box.height <= height + 1,
        `outside viewport: ${target} ${JSON.stringify(box)}`);
      return box;
    }
    async function touchable(target) {
      const box = await visible(target);
      assert.ok(box.height >= 43.5 && box.width >= 43.5, 'target too small: ' + target);
      assert.ok(await target.evaluate(node => {
        const r = node.getBoundingClientRect();
        return [r.top + 2, r.top + r.height / 2, r.bottom - 2].every(y => node.contains(document.elementFromPoint(r.left + r.width / 2, y)));
      }), 'occluded: ' + target);
      return box;
    }
    async function act(target) {
      const box = await touchable(target);
      if (touch) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      else { await target.focus(); await target.press('Enter'); }
      await settle();
    }
    const pageTurns = () => test('phone-page-indicator').count();
    const guess = (t, x) => test('meeting-point-' + t + '-' + x);
    async function place(t, x, commands) {
      if (touch) {
        const box = await visible(guess(t, x));
        const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
        assert.ok(await test('meeting-plot').evaluate((node, coords) => node === document.elementFromPoint(coords.x, coords.y), at));
        await page.touchscreen.tap(at.x, at.y);
      } else for (const command of commands) await act(btn(command));
      await settle();
    }
    const at = async (time, a, b) => {
      const evidence = test('meeting-evidence-graph');
      await visible(evidence);
      assert.match(await evidence.getAttribute('aria-label'), new RegExp(`At ${time} s: ${a}; ${b}\\.`));
      assert.equal(await test('meeting-time-readout').innerText(), `${time} s`);
      await visible(test('meeting-evidence-rail'));
      const x = 43 + time / 6 * 256;
      assert.ok(Math.abs(Number(await evidence.getByTestId('meeting-clock-line').getAttribute('x1')) - x) < .02);
      for (const [name, position] of [['A', -6 + 2 * time], ['B', 6 - time]]) {
        const point = evidence.getByTestId('meeting-graph-cart-' + name);
        assert.ok(Math.abs(Number(await point.getAttribute('cx')) - x) < .02);
        assert.ok(Math.abs(Number(await point.getAttribute('cy')) - (108 - (position + 6) / 12 * 82)) < .02);
        const cart = await test('meeting-evidence-rail').getByTestId('meeting-rail-cart-' + name).getAttribute('transform');
        assert.ok(Math.abs(Number(cart.match(/^translate\(([-.\d]+)/)[1]) - (43 + (position + 6) / 12 * 256)) < .02);
      }
    };
    try {
      await page.addInitScript(({ key, lessonId, revision, start, grade, large }) => {
        const index = Number(new URLSearchParams(location.search).get('qa-stage'));
        if (!sessionStorage.getItem('position-i34/' + index)) {
          sessionStorage.setItem('position-i34/' + index, '1');
          localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
          localStorage.setItem(key, JSON.stringify({ v: 2, lessonId, revision, updatedAt: Date.now(), state: { ...start, ...grade, index } }));
        }
        if (large) document.addEventListener('DOMContentLoaded', () => {
          const styles = document.createElement('style');
          styles.textContent = '[dir=auto]{font-size:29px!important;line-height:37px!important}';
          document.head.append(styles);
        }, { once: true });
      }, { key, lessonId: lesson.id, revision: lesson.progressRevision, start: startState, grade, large });
      const open = async index => {
        const url = new URL('lesson/' + lesson.id, origin);
        url.searchParams.set('qa-stage', index);
        await page.goto(url.href);
        await btn('Close the lesson').waitFor();
        await btn('Skip the opening animation').waitFor({ state: 'hidden' });
        await settle();
      };
      await open(tangent);
      await visible(heading('Read an instant'));
      await visible(plot);
      await touchable(btn('Turn down'));
      await touchable(btn('Check line'));
      assert.equal(await pageTurns(), 0);
      await shot('tangent-open');
      await act(btn('Check line'));
      assert.equal(await btn('Check line').getByTestId('button-verdict').innerText(), 'Not quite');
      await visible(plot);
      await touchable(btn('Show me'));
      await touchable(btn('Turn down'));
      await shot('tangent-retry');
      // Starting slope −1: eight quarter-turns reaches the true slope −3.
      for (let i = 0; i < 8; i++) await act(btn('Turn down'));
      await act(btn('Check line'));
      await page.getByRole('img', { name: /solid tangent passes through/ }).waitFor();
      assert.deepEqual((await packet()).outcomes, grade.outcomes);
      count++;

      await open(checkpoint);
      await place(6, 4, ['Higher', 'Higher']);
      await act(btn('Place A'));
      assert.equal(await btn('Place A').getByTestId('button-verdict').innerText(), 'Not quite');
      await touchable(btn('Place A'));
      await visible(test('meeting-plot'));
      await shot('endpoint-retry');
      await place(6, 6, ['Higher']);
      await act(btn('Place A'));
      await place(6, 0, ['Higher', 'Lower']);
      await act(btn('Plot both lines'));
      await place(2, -2, ['Later', 'Lower']);
      await act(btn('Check answer'));
      await at(2, 'A at −2 m', 'B at \\+4 m');
      await act(btn('Move my mark'));
      await place(4, 2, ['Later', 'Higher', 'Higher']);
      await act(btn('Check answer'));
      assert.equal(await test('meeting-time-readout').innerText(), '4 s');
      await act(btn('Still side by side'));
      await act(btn('Check prediction'));
      await at(5, 'A at \\+4 m', 'B at \\+1 m');
      assert.equal(await btn('Continue').getByTestId('button-verdict').innerText(), 'Not quite');
      await touchable(btn('4 s'));
      await touchable(btn('5 s'));
      assert.equal(await pageTurns(), 0);
      await shot('forecast-checked');
      await act(btn('4 s'));
      await at(4, 'A at \\+2 m', 'B at \\+2 m');
      await act(btn('5 s'));
      await at(5, 'A at \\+4 m', 'B at \\+1 m');
      await act(btn('Why?'));
      await page.getByRole('dialog', { name: 'Why?' }).getByText(/A is at \+4 m and B at \+1 m/).waitFor();
      const old = await packet();
      assert.deepEqual(old.outcomes, grade.outcomes);
      assert.deepEqual(old.wrong, grade.wrong);
      assert.deepEqual(old.marks, grade.marks);
      assert.equal(old.picks['sled-tangent'], '4');
      await page.reload();
      await settle();
      await at(5, 'A at \\+4 m', 'B at \\+1 m');
      assert.deepEqual((await packet()).picks, old.picks);
      assert.deepEqual(errors, []);
      count++;
      console.log('PASS', tag, 'tangent controls; endpoints; meeting; forecast graph/rulers; Why; retained grade and draft');
    } catch (error) {
      await shot('failed');
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
console.log('PASS Position graph continuity routes:', count);
