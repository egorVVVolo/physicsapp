// Actual touch targets and keyboard actions, not locator clicks that can scroll hidden controls into view.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { writeDropLabDraft } from '../../src/session/drop-lab-draft.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8891/physicsapp/');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const lesson = lessons['measuring-g'];
const key = 'progress/v2/' + lesson.id;
const apex = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'apex');
const axis = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === 'axis');
assert.equal(axis, apex + 1);
const experiment = writeDropLabDraft({ heights: [.2, .8], selectedHeight: .8, plotted: false });
const oldGrade = { outcomes: { downward: 'independent' }, wrong: { fit: ['4.9'] }, picks: { experiment } };
const profiles = [
  { width: 320, height: 568, large: true, reduce: true, touch: true },
  { width: 320, height: 568, large: true, reduce: false, touch: true },
  { width: 390, height: 844, large: false, reduce: false, touch: true },
  { width: 1366, height: 768, large: false, reduce: true, touch: false },
];
let count = 0;
try {
  for (const { width, height, large, reduce, touch } of profiles) {
    const tag = [width, reduce ? 'reduced' : 'motion'].join('-');
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
      colorScheme: reduce ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    page.setDefaultTimeout(7500);
    const btn = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
    const graphic = name => page.getByRole('img', { name }).filter({ visible: true });
    const test = name => page.getByTestId(name).filter({ visible: true });
    const packet = () => page.evaluate(k => JSON.parse(localStorage[k]).state, key);
    const settle = async () => {
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      await page.waitForTimeout(reduce ? 140 : 360);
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
    async function noPagesIfSmall() {
      if (large) assert.equal(await test('phone-page-indicator').count(), 0);
    }
    async function arrowPath(image) {
      return await image.locator('svg path').last().getAttribute('d');
    }
    async function oldGradeUnchanged() {
      const state = await packet();
      for (const [k,v] of Object.entries(oldGrade)) assert.deepEqual(state[k], v);
    }
    try {
      await page.addInitScript(({ key, lessonId, revision, start, oldGrade, large, apex }) => {
        if (!sessionStorage.getItem('free-fall-i35')) {
          sessionStorage.setItem('free-fall-i35', '1');
          localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
          localStorage.setItem(key, JSON.stringify({ v: 2, lessonId, revision, updatedAt: Date.now(), state: { ...start, ...oldGrade, index: apex } }));
        }
        if (large) document.addEventListener('DOMContentLoaded', () => {
          const styles = document.createElement('style');
          styles.textContent = '[dir=auto]{font-size:29px!important;line-height:37px!important}';
          document.head.append(styles);
        }, { once: true });
      }, { key, lessonId: lesson.id, revision: lesson.progressRevision, start: startState, oldGrade, large, apex });
      await page.goto(new URL('lesson/measuring-g', origin).href);
      await btn('Close the lesson').waitFor();
      await btn('Skip the opening animation').waitFor({ state: 'hidden' });
      await settle();
      const top = graphic(/^Highest point/);
      await visible(top);
      await visible(page.getByText(/which way (?:is (?:its )?acceleration|does it accelerate)/i).filter({ visible: true }));
      for (const label of ['Up', 'Zero', 'Down']) await touchable(btn(label));
      await visible(btn('Check prediction'));
      assert.equal(await btn('Check prediction').isEnabled(), false);
      await noPagesIfSmall();
      // Neither the picture nor the prompt reveals the assessed sign or next step's 1 s answer.
      assert.doesNotMatch(await top.getAttribute('aria-label'), /acceleration points down|\b1 seconds?/i);
      await act(btn('Zero'));
      await act(btn('Check prediction'));
      assert.equal(await btn('Check prediction').getByTestId('button-verdict').innerText(), 'Not quite');
      await visible(page.getByText(/Which force is still acting/i));
      await visible(top);
      await act(btn('Down'));
      await act(btn('Check prediction'));
      const reading = test('free-fall-signed-readings');
      await visible(reading);
      assert.match(await reading.innerText(), /(?:^|\s)0\s*m\/s\b/);
      assert.match(await reading.innerText(), /−9\.81\s*m\/s²/);
      assert.match(await top.getAttribute('aria-label'), /Velocity is zero\. Acceleration points down/);
      const anchor = (await arrowPath(top)).match(/^M220 (\d+(?:\.\d+)?)V(\d+(?:\.\d+)?)/);
      assert.equal(Number(anchor[2])-Number(anchor[1]), 68);
      assert.equal(await btn('View before and after').isEnabled(), false);
      await shot('apex');
      await act(btn('After'));
      const after = graphic(/0.25 seconds after.*Velocity points down.*Acceleration points down/);
      await visible(after);
      assert.match(await reading.innerText(), /−2\.45\s*m\/s\b/);
      assert.match(await reading.innerText(), /−9\.81\s*m\/s²/);
      assert.equal(await btn('View before and after').isEnabled(), false);
      await act(btn('Before'));
      const before = graphic(/0.25 seconds before.*Velocity points up.*Acceleration points down/);
      await visible(before);
      assert.match(await reading.innerText(), /\+2\.45\s*m\/s\b/);
      assert.match(await reading.innerText(), /−9\.81\s*m\/s²/);
      await touchable(btn('Continue'));
      await noPagesIfSmall();
      await shot('before');
      await oldGradeUnchanged();
      count++;

      await act(btn('Continue'));
      const beforeFlip = graphic(/Highest point.*Up is positive.*Acceleration points down.*a = −g/);
      const beforeArrow = await arrowPath(beforeFlip);
      await act(btn('Down positive'));
      const afterFlip = graphic(/Highest point.*Down is positive.*Acceleration points down.*a = \+g/);
      assert.equal(await arrowPath(afterFlip), beforeArrow, 'only the signed component should change');
      await visible(page.getByText(/Still down: a = \+g|Only its sign flips/));
      await touchable(btn('Read the graph'));
      await noPagesIfSmall();
      await shot('axis');
      await act(btn('Read the graph'));
      const fitted = test('cp1-practice-plot');
      await visible(fitted);
      assert.match(await fitted.getAttribute('aria-label'), /at zero, the height gauge reads 0\.10 metres/i);
      await act(btn('Origin and A'));
      await act(btn('Check method'));
      assert.equal(await btn('Check method').getByTestId('button-verdict').innerText(), 'Not quite');
      await visible(fitted);
      await visible(page.getByText(/dotted line.*fit/i));
      assert.equal(await fitted.getByTestId('cp1-origin-guide').count(), 1);
      await touchable(btn('A and B'));
      await noPagesIfSmall();
      await act(btn('A and B'));
      await act(btn('Check method'));
      assert.equal(await btn('Find g').getByTestId('button-verdict').innerText(), 'Correct');
      assert.match(await fitted.getAttribute('aria-label'), /rise is 1\.00 metre and its run is 0\.20 seconds squared/);
      const path = await fitted.getByTestId('cp1-pair-guide').getAttribute('d');
      const readout = page.getByLabel(/Gradient equals 1\.00 metres divided by 0\.20 seconds squared, equals 5\.0/);
      await visible(readout);
      await touchable(btn('Re-zero gauge'));
      await noPagesIfSmall();
      await act(btn('Re-zero gauge'));
      assert.match(await fitted.getAttribute('aria-label'), /at zero, the height gauge reads 0\.00 metres/i);
      assert.match(await fitted.getAttribute('aria-label'), /rise is 1\.00 metre and its run is 0\.20 seconds squared/);
      const translated = await fitted.getByTestId('cp1-pair-guide').getAttribute('d');
      const xy = s => s.replace(/[MHV]/g, ' ').trim().split(/\s+/).map(Number);
      const [x0, y0, x1, y1] = xy(path), [X0, Y0, X1, Y1] = xy(translated);
      assert.deepEqual([x0, x1], [X0, X1]);
      assert.ok(Math.abs((y0 - y1) - (Y0 - Y1)) < .01 && Y0 > y0, 'subtracting the offset must only translate the triangle');
      await visible(readout);
      await shot('rezeroed');
      await act(btn('Restore offset'));
      assert.equal(await fitted.getByTestId('cp1-pair-guide').getAttribute('d'), path);
      await act(btn('Find g'));
      await visible(page.getByLabel(/g equals two times 5\.0.*10 metres per second squared/));
      await act(btn('Continue'));
      await page.waitForFunction(({ k, next }) => JSON.parse(localStorage[k]).state.index === next, { k: key, next: axis + 1 });
      await oldGradeUnchanged();
      const final = await packet();
      assert.equal(final.index, axis + 1);
      await page.reload();
      await btn('Close the lesson').waitFor();
      await oldGradeUnchanged();
      assert.equal((await packet()).index, final.index);
      assert.deepEqual(errors, []);
      count++;
      console.log('PASS', tag, 'apex signs; gated Before/After; axis flip; fit and translated triangle; preserved grade/drop draft');
    } catch (error) {
      await shot('failed');
      throw error;
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
console.log('PASS Free fall continuity routes:', count);
