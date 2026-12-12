// Local Expo export; all seeds and measurements live in a disposable browser context.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { direction } from '../../src/content/motion/direction.ts';
import { itemsOf } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8123');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const key = 'progress/v2/' + direction.id;
const items = itemsOf(direction).map(i => i.kind === 'screen' ? i.screen.id : i.kind);
assert.deepEqual(items, ['harbour-routes', 'endpoint-vector', 'positive-axis', 'compare-averages', 'turn',
  'recall-crossing', 'checkIntro', 'yard-distance', 'yard-velocity', 'vector-pair', 'challenge']);
assert.equal(direction.progressRevision, 2);
assert.equal(direction.resumeFrom.revision, 1);
assert.deepEqual(direction.resumeFrom.indices, [0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11]);

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
let count = 0;
try {
  for (const [width, height, revision, dark] of [[320, 568, 2, true], [390, 844, 1, false], [320, 568, 1, false], [390, 844, 2, true]]) {
    const page = await browser.newPage({
      viewport: { width, height }, hasTouch: true, isMobile: true,
      colorScheme: dark ? 'dark' : 'light', reducedMotion: dark ? 'reduce' : 'no-preference',
    });
    try {
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      const button = name => page.getByRole('button', { name, exact: true });
      const radio = name => page.getByRole('radio', { name, exact: true });
      const heading = name => page.getByRole('heading', { name, exact: true });
      const text = copy => page.getByText(copy, { exact: true });
      const plot = page.getByRole('img', { name: /^Displacement points east\./ });
      const nextPart = page.getByTestId('phone-page-next');
      const skip = button('Skip the opening animation');
      const settle = () => page.evaluate(() => document.fonts.ready.then(() =>
        new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))));
      async function ready() {
        await button('Close the lesson').waitFor();
        if (await skip.isVisible()) await skip.tap();
        await skip.waitFor({ state: 'hidden', timeout: 12000 });
        await settle();
      }
      const progress = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), key);
      const originalRun = JSON.stringify([{
        at: Date.now() - 600000, ms: 46000, prediction: null, wrong: {}, feel: null,
        outcomes: { 'yard-distance': 'independent', 'yard-velocity': 'assisted', 'vector-pair': 'revealed' },
        marks: { 'yard-distance': [1, 1], 'yard-velocity': [0, 1], 'vector-pair': [0, 1] },
      }]);
      const runKey = 'runs/v1/' + direction.id;
      const original = {
        index: items.indexOf('positive-axis'), outcomes: {}, wrong: {}, picks: {}, finished: false, activeMs: 100, lastAt: null,
      };
      await page.addInitScript(({key, revision, original, originalRun, runKey}) => {
        if (sessionStorage.getItem('distance-axis-seed')) return;
        sessionStorage.setItem('distance-axis-seed', '1');
        localStorage.setItem('prefs/v1', JSON.stringify({mode: 'system', sound: false, haptics: false}));
        localStorage.setItem(key, JSON.stringify({
          v: 2, revision, lessonId: 'distance-direction', state: original, updatedAt: Date.now(),
        }));
        localStorage.setItem(runKey, originalRun);
      }, {key, revision, original, originalRun, runKey});
      await page.goto(new URL('/lesson/' + direction.id, origin).href);
      await ready();

      // Baseline tries the old “Read the positions” before asserting: that
      // exact interaction used to open a title-only page at 320 × 568.
      const old = button('Read the positions');
      if (await old.isVisible()) { await old.tap(); await settle(); }
      assert.equal(await nextPart.isVisible(), false, width + ': axis reading must not produce a title-only page');
      assert.equal(await old.isVisible(), false, 'Show the coordinates without a reveal tap');

      async function audit(label, ...locators) {
        await settle();
        const layout = await page.getByTestId('phone-page-body').evaluate(node => ({
          width: document.documentElement.scrollWidth,
          overflow: node.scrollHeight - node.clientHeight,
          fallback: node.querySelectorAll('[data-testid=phone-page-fallback]').length,
        }));
        assert.equal(layout.width, width, label + ': horizontal fit');
        assert.equal(layout.fallback, 0, label + ': no fallback or skipped block');
        assert.ok(layout.overflow <= 2, label + ': no vertical scrolling');
        assert.equal(await nextPart.isVisible(), false, label + ': one screen');
        for (const locator of locators) {
          const box = await locator.boundingBox();
          assert.ok(box && box.x >= 0 && box.x + box.width <= width + 1
            && box.y >= 0 && box.y + box.height <= height, label + ': ' + locator);
        }
        assert.deepEqual(errors, [], label + ': no runtime errors');
        if (process.env.QA_SHOTS) {
          await page.screenshot({path:join(process.env.QA_SHOTS, 'distance-axis-' + width + '-r' + revision + '-' + label + '.png')});
        }
        count++;
      }

      await audit('initial-east', heading('Choose positive'), plot, text('+14 − (+2) = +12 m'), button('West is positive'));
      assert.equal(await button('Compare the averages').isEnabled(), false);
      const axisParts = () => plot.evaluate(el => [...el.querySelectorAll('path')].map(path => path.getAttribute('d')));
      const beforePath = await axisParts();
      assert.match(await plot.getAttribute('aria-label'), /East is positive\. Start \+2 metres\. Finish \+14 metres/);

      assert.equal(await button('East is positive').getAttribute('aria-pressed'), 'true');
      if (width === 390) await button('West is positive').press('Enter');
      else await button('West is positive').tap();
      assert.equal(await button('West is positive').getAttribute('aria-pressed'), 'true');
      await audit('flip-west', heading('Choose positive'), plot, text('−14 − (−2) = −12 m'),
        text('The sign changes. The jetty is still east.'), button('Compare the averages'));
      assert.match(await plot.getAttribute('aria-label'), /West is positive\. Start −2 metres\. Finish −14 metres/);
      const afterPath = await axisParts();
      assert.notEqual(afterPath[0], beforePath[0], 'Only the positive-axis head reverses');
      assert.equal(afterPath[1], beforePath[1], 'The actual displacement arrow must not reverse');
      for (const sub of [button('East is positive'), button('West is positive')]) {
        assert.ok((await sub.boundingBox()).height >= 44, '44pt controls');
      }

      await button('East is positive').tap();
      await audit('flip-back', plot, text('+14 − (+2) = +12 m'), button('Compare the averages'));
      assert.deepEqual(await axisParts(), beforePath);
      const onAxis = (await progress()).state;
      for (const k of ['index', 'outcomes', 'wrong', 'picks', 'finished']) assert.deepEqual(onAxis[k], original[k], k);
      assert.equal(onAxis.marks, undefined);

      await button('Compare the averages').tap();
      await heading('Two different averages').waitFor();
      assert.equal((await progress()).state.index, items.indexOf('compare-averages'));
      await page.reload();
      await ready();
      await heading('Two different averages').waitFor();
      assert.equal((await progress()).revision, 2);
      assert.equal((await progress()).state.index, items.indexOf('compare-averages'));
      assert.deepEqual((await progress()).state.outcomes, {});
      async function landing(position) {
        const boat = page.getByTestId('trial-landing-boat');
        await page.waitForFunction(([hull, east]) => {
          const svg = hull.ownerSVGElement;
          const relative = svg.getCTM().inverse().multiply(hull.getCTM());
          const [dock, jetty] = [...svg.querySelectorAll('line')].slice(1).map(l => Number(l.getAttribute('x1')));
          const expected = dock + east * (jetty - dock) / 12;
          return Math.abs(relative.e - expected) < .01 && Math.sign(relative.a)===Math.sign(east);
        }, [await boat.elementHandle(), position]);
        const label = await boat.evaluate(hull => hull.ownerSVGElement.querySelector('text').textContent);
        assert.doesNotMatch(label, /→|←/, 'a mathematical arrow must not contradict a westward trip');
      }
      const routeChoice = radio('5 m/s east');
      const reverseChoice = radio('3 m/s west');
      const velocityChoice = radio('3 m/s east');
      await audit('velocity-goal', routeChoice, reverseChoice, velocityChoice, button('Check'));
      assert.equal(await button('Check').isEnabled(), false);
      assert.equal(await text('12 m ÷ 4 s = 3 m/s east').count(), 0, 'No worked result before trying');
      await routeChoice.tap();await button('Check').tap();
      await landing(20);
      await audit('past-jetty', page.getByRole('img',{name:/20 m east.*8 m past the jetty/}),
        button('Try again'),button('Show calculation'));
      await button('Try again').tap();
      await reverseChoice.tap();await button('Check').tap();
      await landing(-12);
      await audit('wrong-side', page.getByRole('img',{name:/12 m west.*jetty.*12 m east/}),
        button('Try again'),button('Show calculation'));
      if (revision===1) await button('Show calculation').tap();
      else {
        await button('Try again').tap();
        await velocityChoice.tap();await button('Check').tap();
      }
      for (const k of ['outcomes','wrong','picks']) assert.deepEqual((await progress()).state[k], original[k], k);
      assert.equal((await progress()).state.marks, undefined);
      await audit('compare-averages', text('20 m ÷ 4 s = 5 m/s'), text('12 m ÷ 4 s = 3 m/s east'), button('Test the signs'), button('Try a return trip'));
      await button('Test the signs').tap();
      await audit('predict-sign', heading('Which sign changes?'), text('Same journey. Now take west as positive.'), radio('Speed'), radio('Velocity'));
      assert.equal(await button('Check').isEnabled(), false);
      assert.equal(await text('−3 m/s').count(), 0, 'No sign answer before prediction');
      await radio('Speed').tap();
      await button('Check').tap();
      await audit('miss-sign', text('Which average depends on a direction?'), radio('Velocity'));
      await radio('Velocity').tap();
      await button('Check').tap();
      await audit('sign-result', text('5 m/s'), text('−3 m/s'), text('Still 3 m/s east. With west positive, east gets a minus sign.'), button('Try a return trip'));
      assert.deepEqual((await progress()).state.outcomes, {});
      assert.equal((await progress()).state.marks, undefined);
      await button('Try a return trip').tap();
      await page.getByText(/A boat returns to its starting dock/).waitFor();
      assert.equal(await page.evaluate(k => localStorage.getItem(k), runKey), originalRun);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
} finally { await browser.close(); }
console.log('PASS Distance axis toggle, fixed physical arrow, single-screen fit and legacy/current checkpoint: ' + count);
