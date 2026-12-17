// Use a local Expo web export and disposable browser contexts.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome node scripts/qa/position-instructions.mjs http://127.0.0.1:8493
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { positionGraph } from '../../src/content/motion/observing.ts';
import { itemsOf } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8493');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const id = positionGraph.id;
const items = itemsOf(positionGraph);
assert.deepEqual(items.map(i => i.kind === 'screen' ? i.screen.id : i.kind), [
  'plot-positions', 'read-slope', 'turn', 'match-tangent', 'same-height-log', 'westbound-reader',
  'checkIntro', 'stop-at-seven', 'sled-tangent', 'turn-or-cross', 'challenge',
]);
assert.equal(positionGraph.progressRevision, 3);

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
let checks = 0;
try {
  for (const [width, height, reduced, large] of [[320, 568, true], [320, 568, false], [390, 844, false], [320, 568, true, true]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: !!large,
      colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: reduced ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    const button = name => page.getByRole('button', { name, exact: true });
    const text = copy => page.getByText(copy, { exact: true });
    const press = async name => button(name).tap();
    const plot = page.getByRole('img', { name: /^Plotted positions/ });
    await page.addInitScript(({ id, revision }) => {
      const index = new URLSearchParams(location.search).get('qa-index');
      // Seed once, so reload tests the actual saved session.
      if (index === null || sessionStorage.getItem('seed/' + index)) return;
      sessionStorage.setItem('seed/' + index, '1');
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem('progress/v2/' + id, JSON.stringify({
        v: 2, lessonId: id, revision, updatedAt: Date.now(),
        state: { index: Number(index), outcomes: {}, wrong: {}, picks: {}, finished: false, activeMs: 100, lastAt: null },
      }));
    }, { id, revision: positionGraph.progressRevision });
    async function settle() {
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      await page.waitForTimeout(120);
    }
    async function open(index) {
      const url = new URL('lesson/' + id, origin);
      url.searchParams.set('qa-index', index);
      await page.goto(url.href, { timeout: 45000 });
      await button('Close the lesson').waitFor();
      const skip = button('Skip the opening animation');
      if (await skip.isVisible()) await skip.tap();
      await skip.waitFor({ state: 'hidden', timeout: 12000 });
      await settle();
    }
    async function audit(label, ...locators) {
      await settle();
      const name = width + ' ' + label;
      const metrics = await page.evaluate(() => {
        const node = document.querySelector('[data-testid=phone-page-body]');
        return { width: document.documentElement.scrollWidth, scroll: node?.scrollHeight - node?.clientHeight,
          fallback: document.querySelectorAll('[data-testid=phone-page-fallback]').length };
      });
      assert.equal(metrics.width, width, name);
      assert.equal(metrics.fallback, 0, name + ' fallback');
      assert.ok(Number.isFinite(metrics.scroll) && metrics.scroll <= 2, name + ' can scroll vertically');
      for (const loc of locators) {
        assert.ok(await loc.isVisible(), name + ' ' + loc);
        const box = await loc.boundingBox();
        assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1
          && box.y >= 0 && box.y + box.height <= height, name + ' bounds ' + loc);
      }
      assert.deepEqual(errors, [], name);
      const suffix = width === 320 && !reduced ? '-motion' : '';
      if (process.env.QA_SHOTS) await page.screenshot({path:join(process.env.QA_SHOTS, 'position-instructions-' + width + suffix + '-' + label + '.png')});
      checks++;
    }

    if (large) {
      // A synthetic tap scrolls hidden choices into view. Test the actual hit
      // targets before touching them, including the first frame after retry.
      await page.route(/lesson\/position-graph\?qa-index=1/, async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace('</head>', '<style>*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}</style></head>');
        await route.fulfill({ response, body });
      });
      await open(1);
      const choices = ['2 m', '4 m', '10 m'].map(button);
      for (const phase of ['slope-large', 'slope-large-retry']) {
        await audit(phase, plot, ...choices);
        for (const choice of choices) assert.ok(await choice.evaluate(node => {
          const r = node.getBoundingClientRect();
          return r.height >= 44 && [r.top+2, r.top+r.height/2, r.bottom-2]
            .every(y => node.contains(document.elementFromPoint(r.left+r.width/2, y)));
        }), phase + ' covered choice: ' + choice);
        if (phase === 'slope-large') {
          await press('10 m');
          await press('Check');
          await press('Try again');
        }
      }
      // The verdict can use two lines at enlarged text; the evidence must
      // still fit above it and remain actionable without accidental scrolling.
      await page.route(/lesson\/position-graph\?qa-index=0/, async route => {
        const response = await route.fetch();
        const body = (await response.text()).replace('</head>', '<style>[dir=auto]{font-size:29px!important;line-height:37px!important}</style></head>');
        await route.fulfill({ response, body });
      });
      await open(0);
      await press('Record the start');
      await press('Watch the carrier');
      await button('Plot 2 m at 2 s').waitFor();
      await press('Plot 2 m at 2 s');
      await press('Check point');
      const retryBadge = button('Check point').getByTestId('button-verdict');
      await retryBadge.waitFor();
      assert.equal(await retryBadge.innerText(), 'Not quite');
      await audit('point-large-miss', plot, text('Right time. Check the pointer.'), retryBadge, button('Plot 6 m at 2 s'));
      await press('Plot 6 m at 2 s');
      await press('Check point');
      await press('Plot 10 m at 4 s');
      await press('Check point');
      const next = button('Read the slope');
      const correctBadge = next.getByTestId('button-verdict');
      await correctBadge.waitFor();
      assert.equal(await correctBadge.innerText(), 'Correct');
      await audit('plot-large-correct', plot, correctBadge, next);
      await page.close();
      continue;
    }
    await open(0);
    await audit('intro', button('Record the start'));
    await press('Record the start');
    await audit('worked-reading', plot, text('At 0 s, the dot sits at 2 m.'));
    await press('Watch the carrier');
    await button('Plot 6 m at 2 s').waitFor();
    await audit('read-both-axes', plot, text('Tap where time and position meet.'), button('Plot 6 m at 2 s'), button('Check point'));
    await press('Plot 2 m at 2 s');
    await press('Check point');
    await audit('try-again-point', plot, text('Right time. Check the pointer.'), button('Plot 6 m at 2 s'));
    await press('Plot 6 m at 2 s');
    await press('Check point');
    await audit('predict', plot, text('Same velocity. Plot 4 s.'), button('Plot 10 m at 4 s'));
    await press('Plot 10 m at 4 s');
    await press('Check point');
    await button('Read the slope').waitFor({state:'visible'});
    await button('Read the slope').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await audit('plot-complete', plot, text('Straight line: steady velocity.'));
    await press('Read the slope');
    await text('Read the slope').waitFor();
    await press('10 m');
    await press('Check');
    await audit('slope-height', plot, page.getByText(/10 m is the end/));
    assert.match(await plot.getAttribute('aria-label'), /compare the starting and ending heights/i);
    await press('Try again');
    assert.doesNotMatch(await plot.getAttribute('aria-label'), /compare the starting and ending heights/i);
    await press('2 m');
    await press('Check');
    await audit('slope-time', plot, page.getByText(/2 s is time/));
    assert.match(await plot.getAttribute('aria-label'), /horizontal span.*seconds/i);
    await press('Try again');
    await press('4 m');
    await press('Check');
    await audit('slope-change', plot, page.getByText(/Slope gives average velocity/));

    await open(2);
    await audit('find-stop', plot, text('Tap the part where it stays still.'), button('2 to 4 seconds'), button('Check'));
    await press('0 to 2 seconds');
    await press('Check');
    if (!reduced) {
      await text('Follow the ring and pointer.').waitFor();
      assert.equal(await button('Try again').count(), 0, 'verdict before playback ended');
      assert.ok(await button('Replaying…').isDisabled());
    }
    await button('Try again').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await audit('try-again-stop', plot, text('2 m to 6 m. Find a flat line.'));
    await press('Try again');
    await press('2 to 4 seconds');
    await press('Check');
    await button('After the stop').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await audit('stop-explained', plot, text('Flat at 6 m. No motion.'));
    await press('After the stop');
    await audit('read-direction', plot, text('After the stop, does position rise or fall?'), button('Falls'));
    await press('Falls');
    await press('Check');
    await button('Try a tangent').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await audit('direction-explained', plot, text('Falling line: negative velocity.'));
    // The carrier on the rail and the graph cursor share this clock. When
    // the replay completes the cursor must reach the same 6 s, 2 m dot.
    const coordinates = await plot.evaluate(node => {
      const cursor = node.querySelector('circle[r="8"]');
      const endpoint = [...node.querySelectorAll('circle[r="5.5"]')].at(-1);
      if (!cursor || !endpoint) throw Error('Missing playback cursor or plotted end point');
      const xy = dot => ['cx', 'cy'].map(axis => Number(dot.getAttribute(axis)));
      return { cursor: xy(cursor), endpoint: xy(endpoint) };
    });
    for (const axis of [0, 1]) {
      assert.ok(Math.abs(coordinates.cursor[axis] - coordinates.endpoint[axis]) <= 0.1,
        width + (reduced ? ' reduced' : ' normal') + ' playback misses the 6 s, 2 m point: ' + JSON.stringify(coordinates));
    }
    await press('Try a tangent');
    await text('Read an instant').waitFor();
    const progress = await page.evaluate(id => JSON.parse(localStorage.getItem('progress/v2/' + id)), id);
    assert.equal(progress.revision, positionGraph.progressRevision);
    assert.equal(progress.state.index, 3);
    assert.deepEqual(progress.state.outcomes, {});
    assert.deepEqual(progress.state.picks, {});
    await audit('match-slope', text('Read an instant'), button('Turn down'), button('Check line'));
    await press('Check line');
    await audit('line-hint', button('Turn down'), button('Show me'), button('Check line'));
    await press('Show me');
    const tangent = page.getByRole('img', { name: /solid tangent passes through/ });
    await tangent.waitFor();
    const velocity = page.getByRole('textbox', { name: 'Velocity at 2 seconds in metres per second' });
    assert.equal(await velocity.count(), 1, 'No velocity entry: the worked tangent can be revealed without an attempt');
    await audit('choose-two-tangent-points', tangent, velocity, button('Check velocity'), button('Change sign'));
    assert.equal(await button('Check velocity').isEnabled(), false);
    assert.equal(await button('Show slope').count(), 0);
    assert.equal(await button('Why?').count(), 0);
    assert.equal(await tangent.locator('[stroke-dasharray="6 4"]').count(), 0);
    await velocity.fill('3 m/s');
    assert.ok(await button('Check velocity').isDisabled());
    await audit('editable-units', velocity, page.getByText('Enter a number only. The unit is already shown.'));
    await velocity.fill('-4');
    await press('Check velocity');
    await button('Try again').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await audit('wrong-secant', tangent, page.getByText(/dashed line gives the average/).last(), button('Why?'));
    assert.equal(await tangent.locator('[stroke-dasharray="6 4"]').count(), 1);
    assert.equal(await tangent.locator('[stroke-dasharray="4 4"]').count(), 0, 'remove the competing dashed triangle');
    assert.equal(await page.getByText('= −3 m/s', {exact:true}).count(), 0);
    await press('Try again');
    assert.equal(await velocity.inputValue(), '-4');
    assert.ok(await button('Skip practice').isVisible());
    await velocity.fill('3');
    await press('Check velocity');
    await button('Try again').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await audit('wrong-sign', tangent, page.getByText(/The tangent falls/).last(), button('Why?'));
    await press('Why?');
    const why = page.getByRole('dialog',{ name: 'Why?' });
    await why.getByText('= −3 m/s', {exact:true}).waitFor();
    await why.getByRole('button', {name:'Hide explanation'}).click();
    await press('Try again');
    await press('Change sign');
    assert.equal(await velocity.inputValue(), '-3');
    await press('Check velocity');
    await button('Continue').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await audit('slope-comparison', tangent, button('Continue'), button('Why?'));
    const after = await page.evaluate(id => JSON.parse(localStorage.getItem('progress/v2/' + id)).state, id);
    assert.equal(after.index, 3);
    assert.deepEqual(after.outcomes, {});
    assert.deepEqual(after.wrong, {});
    assert.deepEqual(after.picks, {});
    await page.reload();
    await button('Skip the opening animation').waitFor({state:'hidden',timeout:12000});
    await text('Read an instant').waitFor();
    // Independently match the line, without opening the calibrated-line hint.
    const handle = page.locator('[aria-label="Turn the line"]');
    await handle.focus();
    for (let turn = 0; turn < 8; turn++) await page.keyboard.press('ArrowDown');
    await press('Check line');
    await velocity.waitFor();
    assert.equal(await velocity.inputValue(), '');
    await velocity.fill('−9');
    await press('Check velocity');
    await button('Try again').and(page.locator(':not([aria-disabled=true])')).waitFor();
    await audit('change-not-gradient', tangent, page.getByText(/That is a change in position/).last());
    await press('Try again');
    await press('Skip practice');
    await page.getByText(/A lift passes the same floor twice/).waitFor();
    const skipped = await page.evaluate(id => JSON.parse(localStorage.getItem('progress/v2/' + id)).state, id);
    assert.deepEqual(skipped.outcomes, {});
    assert.deepEqual(skipped.wrong, {});
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('PASS Position graph instructions beside live tasks, no fallback, correct and wrong paths, saved step resumes:', checks);
