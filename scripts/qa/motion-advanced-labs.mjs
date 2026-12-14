import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

// These are learning-only controls. None should record a mark or a prediction
// in the learner's assessed work, including on an incorrect first attempt.
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8550');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const profiles = [[320, 568, 'dark', 'reduce'], [390, 844, 'light', 'no-preference']];
const failures = [];
try {
  for (const [width, height, colorScheme, reducedMotion] of profiles) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
    page.on('pageerror', err => failures.push(err.message));
    page.setDefaultTimeout(4500);
    const button = name => page.getByRole('button', { name, exact: true });
    const tap = async name => { await button(name).tap(); await page.waitForTimeout(100); };
    const disabled = async name => assert.ok(await button(name).isDisabled(), name + ' should wait for the experiment');
    const plot = pattern => page.getByRole('img', { name: pattern }).waitFor();
    await page.addInitScript(seed => {
      const url = new URL(location.href);
      const lessonId = url.pathname.split('/').pop();
      const index = Number(url.searchParams.get('i'));
      // Record the app's audio requests without actually playing audio.
      globalThis.answerCues = [];
      HTMLMediaElement.prototype.play = async function () {
        const cue = this.src.match(/\/(correct|wrong)[.]/)?.[1];
        if (cue) globalThis.answerCues.push(cue);
      };
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: lessonId === 'another-seat', haptics: false }));
      localStorage.setItem('progress/v2/' + lessonId, JSON.stringify({
        v: 2, lessonId, updatedAt: Date.now(), state: { ...seed, index },
      }));
    }, startState);

    async function check(id, step, investigate) {
      const index = itemsOf(lessons[id]).findIndex(i => i.kind === 'screen' && i.screen.id === step);
      assert.ok(index >= 0);
      const tag = [width, id, step].join('-');
      const fit = async state => {
        await page.waitForTimeout(180);
        assert.equal(await button('Next part').isVisible(), false, tag + ' split at ' + state);
        const body = page.getByTestId('phone-page-body');
        assert.ok(await body.evaluate(b => b.scrollHeight <= b.clientHeight + 3 && b.scrollWidth <= b.clientWidth + 3));
        if (process.env.QA_SHOTS) await page.screenshot({ path: join(process.env.QA_SHOTS, tag + '-' + state + '.png') });
      };
      try {
        await page.goto(new URL('/lesson/' + id + '?i=' + index, origin).href);
        await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
        await button('Close the lesson').waitFor();
        await page.evaluate(() => document.fonts.ready);
        await fit('start');
        await investigate(fit);
        await fit('result');
        const state = await page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, 'progress/v2/' + id);
        assert.equal(state.index, index);
        for (const field of ['picks', 'wrong', 'outcomes']) assert.deepEqual(state[field], {});
        console.log('PASS', tag);
      } catch (e) {
        failures.push(tag + ': ' + e.message);
        console.error(tag, e.message);
      }
    }

    await check('another-seat', 'replay', async fit => {
      const film = page.getByRole('img', { name: /camera/i });
      const top = (await film.boundingBox()).y;
      await tap('2 m/s'); await tap('Play one second');
      if (reducedMotion !== 'reduce') await tap('Show final frame');
      await plot(/Gap 2 metres/);
      assert.ok(Math.abs((await film.boundingBox()).y - top) <= 1, 'film must stay put during playback');
      await tap('4 m/s'); await tap('Play one second');
      await button('Continue').waitFor();
      await disabled('Continue');
      await fit('platform');
      await tap('Carriage');
      await plot(/Carriage camera.*Gap 0 metres/);
      assert.equal(await page.getByText('−4 m/s', { exact: true }).count(), 2);
      const gap = await film.locator('svg text').filter({ hasText: /gap/ }).boundingBox();
      const lamp = await film.locator('svg g path').first().boundingBox();
      assert.ok(gap.x > lamp.x + lamp.width || gap.x + gap.width < lamp.x, 'gap must not overlap the lamp');
      assert.ok(await button('Continue').isEnabled());
      const replay = button('Replay');
      const controlsY = (await replay.boundingBox()).y;
      await tap('Replay');
      assert.ok(Math.abs((await replay.boundingBox()).y - controlsY) <= 1, 'replay must not move its own controls');
      await plot(/Carriage camera.*Gap 0 metres/);
      assert.deepEqual(await page.evaluate(() => globalThis.answerCues), ['wrong', 'correct'], 'only new attempts earn a verdict');
    });
    await check('constant-acceleration', 'measure', async fit => {
      await tap('2× as far'); await tap('Check prediction'); await fit('retry');
      await tap('4× as far'); await tap('Check prediction');
      await plot(/B stops after 16 metres/); await fit('same-brakes');
      await tap('Double B’s braking'); await plot(/B stops after 8 metres/);
      await fit('stronger-brakes');
      await tap('Reset brakes'); await plot(/B stops after 16 metres/);
    });
    await check('measuring-g', 'axis', async fit => {
      await disabled('Read the graph');
      await tap('Down positive'); await tap('Read the graph');
      await tap('Origin and A'); await tap('Check method'); await fit('retry');
      await tap('A and B'); await tap('Check method'); await fit('offset');
      await tap('Re-zero gauge');
      await plot(/0\.50 metres.*1\.50 metres.*rise is 1\.00 metre/);
      await fit('zeroed');
      await tap('Restore offset');
      await plot(/0\.60 metres.*1\.60 metres.*rise is 1\.00 metre/);
    });
    await check('adding-vectors', 'project', async fit => {
      await tap('North'); await tap('Check prediction'); await tap('East'); await tap('Check prediction');
      await disabled('Continue');
      await tap('60°'); await disabled('Continue'); await fit('opposite');
      await tap('45°'); await plot(/8\.49 newtons east and 8\.49 newtons north/);
      assert.ok(await button('Continue').isEnabled());
    });
    await check('one-clock', 'level', async () => { await tap('Same range'); });
    await check('one-clock', 'ledge', async fit => {
      await tap('Same range'); await tap('Step to the first landing'); await tap('Step to the next landing');
      await fit('ledge');
      await tap('Level ground');
      assert.equal(await page.getByText(/12\.71\s*m/).count(), 2);
      assert.equal(await page.getByText(/Not quite/).count(), 0);
      await fit('level');
      await tap('4 m ledge'); await page.getByText(/17\.69\s*m/).waitFor();
    });
    await check('motion-workout', 'brief', async fit => {
      await disabled('Continue'); await tap('Mean speed');
      await disabled('Continue'); await fit('retry');
      await tap('Mean velocity');
      assert.ok(await button('Continue').isEnabled());
      await page.getByText(/3\s*m\/s/).first().waitFor();
    });
    await page.close();
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
