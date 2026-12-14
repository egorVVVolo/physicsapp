// Device-shaped web regression. Watch beyond the old loop boundary, not just
// the first painted frame. Run against a local Expo web export.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { momentumDisplay } from '../../src/content/momentum-display.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8143');
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const issues = [];

async function visit(id, width, height, reduce, step = 'intro') {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: reduce ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(5000);
  const label = [id, step, width, reduce ? 'still' : 'motion'].join(' ');
  const button = name => page.getByRole('button', { name, exact: true });
  const diagram = page.locator('svg[viewBox^="0 0 340 "]').first();
  // Follow the mass printed on each trolley, independent of bodywork geometry.
  const reading = async () => {
    const positions = await diagram.evaluate(svg => Array.from(svg.querySelectorAll('text'))
      .filter(node => /\d\s*kg$/u.test(node.textContent))
      .map(node => node.getBoundingClientRect().x - svg.getBoundingClientRect().x));
    assert.equal(positions.length, 2, 'missing a trolley');
    return positions;
  };
  const progress = () => page.evaluate(key => {
    const state = JSON.parse(localStorage[key] || '{}').state || {};
    return [state.index ?? 0, state.picks ?? {}, state.wrong ?? {}, state.outcomes ?? {}, state.marks ?? {}];
  }, 'progress/v2/' + id);
  page.on('pageerror', e => issues.push(label + ': ' + e.message));
  try {
    const lesson = lessons[id];
    const index = itemsOf(lesson).findIndex(item => item.screen?.id === step);
    assert(index >= 0);
    await page.addInitScript(saved => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      if (saved.state.index) localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
    }, { v: 2, lessonId: id, revision: lesson.progressRevision, state: { ...startState, index }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=learn', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
    const skip = button('Skip the opening animation');
    if (await skip.isVisible()) await skip.tap();
    await diagram.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(425);
    const before = await progress();
    if (step === 'first-p') {
      const visible = momentumDisplay(id, itemsOf(lesson)[index].screen);
      assert(await page.getByText(visible.prompt, { exact: true }).isVisible(), 'orphaned trolley');
      assert.match(await diagram.textContent(), /p = \?/);
      if (width === 390) assert(await button('Check').isVisible(), 'answers split off by blank paper');
      else await button('Next part').tap();
      assert(await button('Check').isVisible());
      assert.deepEqual(await progress(), before);
      return;
    }
    const play = button('Play the animation'), pause = button('Pause the animation'), replay = button('Replay');
    const control = page.getByTestId('opening-observation');
    const hasPlayback = () => play.or(pause).or(replay).count();
    if (reduce) {
      assert.equal(await hasPlayback(), 0);
      const frame = await reading();
      await page.waitForTimeout(260);
      assert.deepEqual(await reading(), frame);
    } else {
      // Start from a known frame: slow renderers may finish the opening during hydration.
      await replay.waitFor({ timeout: 10000 });
      await replay.tap();
      await pause.tap();
      await play.waitFor();
      const hold = await reading();
      await page.waitForTimeout(220);
      assert.deepEqual(await reading(), hold, 'paused run moved');
      await play.tap();
      await replay.waitFor();
      const end = await reading();
      assert.equal(end.length, 2);
      await page.waitForTimeout(1700);
      assert.deepEqual(await reading(), end, 'the completed run jumped back');
      assert.equal(await hasPlayback(), 1);
      const target = await replay.boundingBox();
      assert(target.width >= 44 && target.height >= 44);
      await replay.tap();
      await pause.waitFor();
      assert.notDeepEqual(await reading(), end);
    }
    await control.tap();
    assert.equal(await hasPlayback(), 0);
    const readout = await diagram.textContent();
    assert.match(readout, /\+1\.5 m\/s/);
    if (id === 'collisions') {
      assert.match(readout, /−1\.0 m\/s/);
      assert.doesNotMatch(readout, /Together|at rest/);
    }
    await control.tap();
    if (!reduce) await pause.waitFor();
    assert.deepEqual(await progress(), before);
  } catch (e) { issues.push(label + ': ' + e.message); } finally { await page.close(); }
}

try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await visit('momentum', width, height, true, 'first-p');
    for (const id of ['momentum', 'collisions']) {
      await visit(id, width, height, true);
      await visit(id, width, height, false);
    }
  }
} finally { await browser.close(); }
assert.deepEqual(issues, []);
console.log('Momentum and Collisions: pause, final hold, replay, stills, question fit and saved state passed.');
