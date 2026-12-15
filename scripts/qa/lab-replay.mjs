// Device-shaped web regression for one-shot lab figures. Restore a checked
// response where necessary: some experiments run only after an answer.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const examples = {
  crate: ['free-body', 'hook'], pulley: ['f-ma', 'lab'], lift: ['normal-reaction', 'hook'],
  scales: ['normal-reaction', 'spring'], fall: ['terminal-velocity', 'drag'],
  wall: ['momentum', 'hook'], collide: ['collisions', 'heavier'],
  spanner: ['moments', 'tom', true], bar: ['moments', 'bar', true],
  platform: ['work', 'intro'], kinetic: ['ke-gpe', 'test-track'],
  cliff: ['conservation', 'hook'], slide: ['conservation', 'slide'],
  ride: ['power', 'gate-pair'], winch: ['power', 'winch'],
  tank: ['density-upthrust', 'hook-again', true], tube: ['viscosity', 'terminal'],
  flow: ['viscosity', 'flowTap'], material: ['material-graphs', 'hook-again', true],
  launcher: ['strain-energy', 'chain', true],
};
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8478');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const failures = [], results = [];
const shots = process.env.QA_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });

async function visit(kind, reduced) {
  const [id, step, checked] = examples[kind];
  const lesson = lessons[id];
  const index = itemsOf(lesson).findIndex(item => item.screen?.id === step);
  assert.ok(index >= 0, id + '/' + step);
  const viewport = reduced ? { width: 320, height: 568 } : { width: 390, height: 844 };
  const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true,
    colorScheme: reduced ? 'dark' : 'light', reducedMotion: reduced ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(5000);
  const tag = [kind, id, step, viewport.width].join('-');
  const button = name => page.getByRole('button', { name, exact: true });
  const pause = button('Pause the animation'), play = button('Play the animation'), replay = button('Replay');
  const controls = pause.or(play).or(replay);
  const scene = page.locator('svg[viewBox^="0 0 340 "]:visible').first();
  const geometry = () => scene.evaluate(svg => svg.innerHTML);
  const progress = () => page.evaluate(key => {
    const s = JSON.parse(localStorage.getItem(key) || '{}').state || {};
    return [s.index ?? 0, s.picks ?? {}, s.wrong ?? {}, s.outcomes ?? {}, s.marks ?? {}];
  }, 'progress/v2/' + id);
  const target = async control => {
    assert.equal(await controls.count(), 1, 'multiple playback targets');
    const box = await control.boundingBox();
    assert.ok(box.width >= 44 && box.height >= 44, 'small control');
    return [box.x, box.y, box.width, box.height].map(Math.round);
  };
  page.on('pageerror', e => failures.push({ tag, reason: e.message }));
  try {
    await page.addInitScript(saved => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      if (saved.state.index > 0) localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
    }, { v: 2, lessonId: id, revision: lesson.progressRevision,
      state: { ...startState, index, outcomes: checked ? { [step]: 'independent' } : {} }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
    const skip = button('Skip the opening animation');
    if (await skip.isVisible()) await skip.tap();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(reduced ? 250 : 500);
    // Small phones keep a concise prediction plate beside the choices.
    // The replayable full illustration is behind the expand control.
    if (step === 'hook' && viewport.width === 320) {
      const beforeSetup = await progress();
      await button('View full apparatus').tap();
      await page.getByTestId('prediction-setup-dialog').waitFor();
      assert.deepEqual(await progress(), beforeSetup, 'opening the full apparatus changed progress');
    }
    // Checked choices on short phones keep their large diagram in Why.
    if (reduced && checked && !await scene.isVisible() && await button('Why?').isVisible()) {
      await button('Why?').tap();
      await page.getByTestId('answer-explanation').waitFor();
      for (let part = 0; part < 4 && !await scene.isVisible() && await button('Next part').isVisible(); part++) {
        await button('Next part').tap();
        await page.waitForTimeout(140);
      }
    }
    await scene.waitFor();
    const before = await progress();
    if (reduced) {
      assert.equal(await controls.count(), 0, 'motion control on a still');
      const frame = await geometry();
      await page.waitForTimeout(330);
      assert.ok(await geometry() === frame, 'reduced-motion frame moved');
    } else {
      if (await replay.isVisible()) await replay.tap();
      await pause.waitFor();
      const bounds = await target(pause);
      await pause.tap();
      await play.waitFor();
      // Let the first-use pen finish before comparing the actual apparatus.
      await page.waitForTimeout(1200);
      assert.deepEqual(await target(play), bounds, 'pause shifted control');
      const hold = await geometry();
      await page.waitForTimeout(300);
      assert.ok(await geometry() === hold, 'paused scene moved');
      await play.tap();
      await replay.waitFor({ timeout: 20000 });
      assert.deepEqual(await target(replay), bounds, 'end shifted control');
      await page.waitForTimeout(100);
      const end = await geometry();
      await page.waitForTimeout(800);
      assert.ok(await geometry() === end, 'clip jumped after completion');
      await replay.tap();
      await pause.waitFor();
      assert.deepEqual(await target(pause), bounds, 'replay shifted control');
      // A balance demonstration returns to level and waits before tipping.
      // Look through its setup interval, not just the first painted frame.
      let moved = false;
      for (let frame = 0; frame < 20 && !moved; frame++) {
        await page.waitForTimeout(120);
        moved = await geometry() !== end;
      }
      assert.ok(moved, 'replay did not restart the apparatus');
    }
    assert.deepEqual(await progress(), before, 'a playback control changed progress');
    if (shots) await page.screenshot({ path: join(shots, tag + '.png') });
    results.push(tag);
    console.log('OK ' + tag);
  } catch (e) {
    failures.push({ tag, reason: e.message });
    console.error('FAIL', tag, e.message.slice(0, 240));
    if (shots) await page.screenshot({ path: join(shots, tag + '-failure.png') });
  } finally { await page.close(); }
}

try {
  const kinds = process.env.QA_FAMILIES?.split(',') ?? Object.keys(examples);
  const work = kinds.flatMap(kind => [[kind, true], [kind, false]]);
  const next = async () => { while (work.length) await visit(...work.shift()); };
  await Promise.all([next(), next()]);
  console.log({ passed: results.length, failures: failures.length });
  assert.deepEqual(failures, []);
} finally { await browser.close(); }
