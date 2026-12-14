// Run against a local Expo web export in disposable browser contexts.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome node scripts/qa/another-seat-camera.mjs http://127.0.0.1:8493
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { anotherSeat } from '../../src/content/motion/modelling.ts';
import { itemsOf } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8493');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const id = anotherSeat.id;
const items = itemsOf(anotherSeat);
const cameraIndex = items.findIndex(i => i.kind === 'screen' && i.screen.id === 'camera');
const replayIndex = items.findIndex(i => i.kind === 'screen' && i.screen.id === 'replay');
const passIndex = items.findIndex(i => i.kind === 'screen' && i.screen.id === 'overtake');
const ruleIndex = items.findIndex(i => i.kind === 'screen' && i.screen.id === 'rule');
assert.equal(ruleIndex, cameraIndex + 1);
assert.ok(passIndex > replayIndex && replayIndex > ruleIndex);

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
let checks = 0;
try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true,
      colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.setDefaultTimeout(7500);
    const button = name => page.getByRole('button', { name, exact: true });
    const text = copy => page.getByText(copy, { exact: true });
    const image = name => page.getByRole('img', { name });
    const turnPage = button('Next part');
    const press = async name => button(name).tap();
    const settle = async () => {
      const skip = button('Skip the opening animation');
      if (await skip.isVisible()) await skip.tap();
      await skip.waitFor({ state: 'hidden', timeout: 12000 });
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
      await page.waitForFunction(() => document.querySelector('[data-testid=phone-page-body]')?.checkVisibility({ opacityProperty: true }));
      await page.waitForTimeout(width === 320 ? 140 : 360);
    };
    await page.addInitScript(({ id, revision, index }) => {
      if (sessionStorage.getItem('camera-qa')) return;
      sessionStorage.setItem('camera-qa', '1');
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem('progress/v2/' + id, JSON.stringify({
        v: 2, lessonId: id, revision, updatedAt: Date.now(),
        state: { index, outcomes: {}, wrong: {}, picks: {}, finished: false, activeMs: 100, lastAt: null },
      }));
    }, { id, revision: anotherSeat.progressRevision, index:cameraIndex });
    async function inspect(label, ...locators) {
      await settle();
      const name = width + ' ' + label;
      if (process.env.QA_SHOTS) await page.screenshot({path:join(process.env.QA_SHOTS, 'another-seat-' + width + '-' + label + '.png')});
      const metrics = await page.evaluate(() => {
        const node = document.querySelector('[data-testid=phone-page-body]');
        return { width: document.documentElement.scrollWidth, scroll: node?.scrollHeight - node?.clientHeight,
          fallback: document.querySelectorAll('[data-testid=phone-page-fallback]').length };
      });
      assert.equal(metrics.width, width, name);
      assert.equal(metrics.fallback, 0, name + ' fallback');
      assert.ok(Number.isFinite(metrics.scroll) && metrics.scroll <= 2, name + ' can scroll vertically');
      for (const loc of locators) {
        assert.ok(await loc.isVisible(), name + ' not visible: ' + loc);
        const box = await loc.boundingBox();
        assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1
          && box.y >= 0 && box.y + box.height <= height, name + ' outside viewport: ' + loc);
      }
      assert.deepEqual(errors, [], name);
      checks++;
    }

    await page.goto(new URL('/lesson/' + id, origin).href);
    await button('Close the lesson').waitFor();
    await inspect('start', image(/^Platform camera\. At 0 seconds/), button('Play one second'));
    assert.doesNotMatch(await page.locator('body').innerText(),/west|walks back/i);
    await press('Play one second');
    await image(/^Platform camera\. At 1 second/).waitFor();
    await settle();
    // Traverse the old split once so the regression can be reproduced right
    // after changing camera, not just at the earlier platform scene.
    for (let part = 0; part < 4 && !await button('Switch to carriage').isVisible(); part++) {
      await settle();
      if (await turnPage.isVisible()) await turnPage.tap();
    }
    assert.equal(await button('Switch to carriage').isEnabled(), false);
    await inspect('predict', image(/Gap 3 metres/), button('West'), button('East'), button('Stay still'),
      text('+3 m/s'), text('0 m/s'), page.getByText(/Train: \+4 m\/s/));
    assert.equal(await text('−1 m/s').count(),0);
    for (const choice of ['West','East','Stay still']) {
      const area = await button(choice).boundingBox();
      assert.ok(area && area.width >= 44 && area.height >= 44, choice);
    }
    await press(width === 320 ? 'East' : 'West');
    await press('Switch to carriage');
    const carriage = image(/^Carriage camera\. At 1 second, passenger at 1 metre and lamp at 4 metres/);
    const platform = image(/^Platform camera\. At 1 second, passenger at 5 metres and lamp at 8 metres/);
    await inspect('carriage', carriage, text('−1 m/s'), text('−4 m/s'), text('−1 m in 1 s'), text('−4 m in 1 s'),
      button('Platform'), button('Carriage'), button('Replay'), button('Read the rule'), image(/Gap 3 metres/),
      page.getByText(width === 320 ? /East is the platform view/ : /West inside the train/));
    await press('Platform');
    await inspect('platform', platform, text('+3 m/s'), text('0 m/s'), text('+3 m in 1 s'), text('0 m in 1 s'));
    await press('Carriage');
    await press('Replay');
    await carriage.waitFor();
    await inspect('same-second-replayed', carriage, text('−1 m/s'), text('−4 m/s'), button('Read the rule'));
    for (const action of ['Platform','Carriage','Replay']) {
      const area = await button(action).boundingBox();
      assert.ok(area && area.width >= 44 && area.height >= 44, action);
    }

    await press('Read the rule');
    await button('Switch camera').waitFor();
    await inspect('first-worked', button('Switch camera'));
    const progress = await page.evaluate(id => JSON.parse(localStorage.getItem('progress/v2/' + id)), id);
    assert.equal(progress.state.index, ruleIndex);
    assert.deepEqual(progress.state.outcomes, {});
    assert.deepEqual(progress.state.picks, {});
    await press('Switch camera');
    await inspect('second-worked', button('Continue'));

    const restoreAt = async index => {
      await page.evaluate(({ id, index }) => {
        const key = 'progress/v2/' + id;
        const progress = JSON.parse(localStorage.getItem(key));
        progress.state.index = index;
        localStorage.setItem(key, JSON.stringify(progress));
      }, { id, index });
      await page.reload();
      await button('Close the lesson').waitFor();
      await settle();
    };
    // A speed choice without its film made the replay experiment blind.
    await restoreAt(replayIndex);
    await inspect('lamp-start', image(/^Platform camera.*Gap 0 metres/), button('2 m/s'),
      button('4 m/s'), button('5 m/s'), button('Play one second'));
    assert.equal(await button('Play one second').isEnabled(), false);
    for (const [speed, drift, reading] of [[2, /drifts east/, '+2 m/s'], [5, /drifts west/, '−1 m/s']]) {
      await press(speed + ' m/s');
      await press('Play one second');
      await image(/^Platform camera\. At 1 second/).waitFor();
      await inspect('lamp-' + speed, image(new RegExp('Gap ' + Math.abs(speed - 4) + ' metre')),
        text(reading), page.getByText(drift), button('4 m/s'), button('Run again'));
    }
    await press('4 m/s');
    await press('Play one second');
    await image(/^Platform camera\. At 1 second/).waitFor();
    await inspect('lamp-still', image(/^Platform camera.*Gap 0 metres/),
      button('Carriage'), button('Replay'), button('Change speed'), button('Continue'));
    assert.equal(await text('0 m/s').count(), 2);
    await press('Carriage');
    await inspect('lamp-west', image(/^Carriage camera.*Gap 0 metres/),
      page.getByText(/both move west/i), button('Platform'), button('Change speed'));
    assert.equal(await text('−4 m/s').count(), 2);
    await press('Change speed');
    await inspect('lamp-reset', image(/^Platform camera\. At 0 seconds/), button('Play one second'));
    assert.equal(await button('Play one second').isEnabled(), false);
    const replayProgress = await page.evaluate(id => JSON.parse(localStorage.getItem('progress/v2/' + id)), id);
    assert.deepEqual(replayProgress.state.outcomes, {});
    assert.deepEqual(replayProgress.state.picks, {});

    // On a restored skill check, the feedback panel reopens under the
    // very first body part. Both endpoints must still be visible there.
    await restoreAt(passIndex);
    const pass = image(/^Ground view.*front of the train.*rear of the train/);
    const input = page.getByRole('textbox', { name: 'Value and unit' });
    await pass.waitFor();
    await inspect('pass', pass, input, button('Check answer'));
    await input.fill('3 s');
    await press('Check answer');
    const panel = page.getByTestId('answer-feedback-panel');
    const miss = panel.getByText(/head-on/).last();
    await miss.waitFor();
    await page.reload();
    await miss.waitFor();
    await inspect('pass-checked', pass, miss, button('Continue'), button('Why?'));
    assert.equal(await panel.getByText(/= 6\s+s/).count(),0);
    await press('Why?');
    await page.getByTestId('answer-explanation').getByText(/= 6\s+s/).waitFor();
    await page.getByTestId('answer-explanation').getByRole('button', { name: 'Hide explanation', exact: true }).tap();
    const restored = await page.evaluate(id => JSON.parse(localStorage.getItem('progress/v2/' + id)), id);
    assert.equal(restored.state.outcomes.overtake, 'revealed');
    assert.equal(restored.state.wrong.overtake.length, 1);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('PASS Another-seat camera prediction, replay, worked rule and restored pass:', checks);
