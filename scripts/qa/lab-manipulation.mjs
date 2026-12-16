// One causal manipulation per post-Motion lesson. Read the *rendered* apparatus,
// not the ruler or answer text: a slider that only changes a label fails here.
// Use an Expo web export from this same checkout; QA_SHOTS retains the evidence.
// QA_DEPTH=1 checks actual comparison targets in the second-pass experiments.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const examples = {
  'free-body': 'steeper', 'f-ma': 'pull', 'normal-reaction': 'slider', 'terminal-velocity': 'speeding',
  momentum: 'bounce', collisions: 'heavier', moments: 'angle', balance: 'seesaw',
  work: 'turn-pull', 'ke-gpe': 'test-track', conservation: 'drop-bench', power: 'gate-pair',
  'density-upthrust': 'deeper', viscosity: 'warm',
  hooke: 'zero-mark', young: 'press', 'material-graphs': 'unload-samples', 'strain-energy': 'mean-push',
};
assert.deepEqual(Object.keys(examples), course.levels.slice(1).flatMap(l => l.lessons.map(s => s.id)));
// Check the evidence required by the question, not just a visit to End.
// Keep this separate from the 18-scene smoke to isolate newly authored
// thresholds and to let callers test either set with a single browser.
const depth = {
  'free-body/steeper': [[30, /over limit/i], [60, /within limit/i]],
  'f-ma/pull': [[150], [100]],
  'f-ma/coast': [[0.20, /1[.,]96/], [0.40, /3[.,]27/]],
  'normal-reaction/slider': [[0], [2, /72[.,]2/]],
  'terminal-velocity/opening-run': [[15], [16]],
  'momentum/bounce': [[0.1], [0, /Δp\s*=\s*[−-]1\.20/u], [1], [1.5, /Δp\s*=\s*[−-]2\.40/u]],
  'work/ramp': [[1.6, /push too high/i], [3.2, /fits both/i], [3.6, /needs more floor/i]],
  'ke-gpe/test-track': [[11, /24[.,]2/], [12, /28[.,]8/]],
  'conservation/drop-bench': [[1], [1.05]],
  'conservation/flight': [[0.85, /14[.,]4/], [1]],
  'conservation/longer': [[6, /too fast/i], [6.1, /in range/i], [6.8, /in range/i], [6.9, /too slow/i], [6.5, /in range/i]],
  'power/gate-pair': [[7, /short/i], [8, /at gate/i], [9, /past gate/i], [8, /at gate/i]],
  'power/heavier': [[180, /on time/i], [190, /over time/i]],
  'density-upthrust/deeper': [[2], [4, /0[.,]981/], [7, /0[.,]981/]],
  'hooke/graph': [[3], [4]],
  'young/press': [[50], [75], [100]],
  'material-graphs/unload-samples': [[3], [3.5], [4]],
  'strain-energy/mean-push': [[0], [100]],
};
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8478');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const shots = process.env.QA_SHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const failures = [], results = [];
const filter = new RegExp(process.env.QA_FILTER || '.');

async function visit(id, step, viewport, samples) {
  const lesson = lessons[id];
  const items = itemsOf(lesson);
  const index = items.findIndex(it => it.screen?.id === step);
  assert.ok(index >= 0);
  const screen = learnerScreen(id, items[index].screen);
  const estimate = screen.kind === 'estimate';
  const slideGate = id === 'conservation' && step === 'longer';
  const rideGate = id === 'power' && step === 'gate-pair';
  const reboundGate = id === 'momentum' && step === 'bounce';
  if (!samples && (slideGate || rideGate || reboundGate)) samples = depth[id + '/' + step];
  const page = await browser.newPage({ viewport, hasTouch: true, isMobile: true,
    colorScheme: viewport.width === 320 ? 'dark' : 'light', reducedMotion: 'reduce' });
  page.setDefaultTimeout(5000);
  const tag = [id, step, viewport.width].join('-');
  const button = name => page.getByRole('button', { name, exact: true });
  const scene = page.locator('svg[viewBox^="0 0 340 "]:visible').first();
  const slider = page.locator('[aria-valuenow][aria-valuemax]:visible').first();
  const model = () => scene.evaluate(svg => Array.from(
    svg.querySelectorAll('path,line,rect,polyline,polygon,ellipse,circle,g'),
    el => Array.from(el.attributes).filter(a => a.name !== 'id' && !a.value.includes('url('))
      .map(a => a.name + '=' + a.value).join(' '),
  ).join('|'));
  const fit = async () => {
    await page.waitForTimeout(170);
    assert.equal(await page.getByTestId('phone-page-fallback').count(), 0, 'scroll fallback');
    const body = page.getByTestId('phone-page-body');
    if (await body.isVisible()) {
      const spill = await body.evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]);
      assert.ok(Math.max(...spill) <= 2, 'overflow ' + spill);
    }
  };
  const reveal = async target => {
    await fit();
    for (let part = 0; part < 4 && !await target.isVisible() && await button('Next part').isVisible(); part++) {
      await button('Next part').tap();
      await fit();
    }
    await target.waitFor();
  };
  page.on('pageerror', e => failures.push([tag, e.message]));
  try {
    await page.addInitScript(saved => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
    }, { v: 2, lessonId: id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await reveal(slider);
    const go = button(estimate ? 'Check' : 'Go to question');
    assert.ok(await go.isDisabled(), 'no action required');
    const start = await slider.getAttribute('aria-valuenow');
    const before = await model();
    const observations = [];
    if (!samples) {
      await slider.press(start === await slider.getAttribute('aria-valuemax') ? 'Home' : 'End');
    } else {
      assert.equal(screen.kind, 'explore', 'expected a direct experiment');
      const lower = Number(await slider.getAttribute('aria-valuemin'));
      const upper = Number(await slider.getAttribute('aria-valuemax'));
      const tick = screen.slider.step;
      for (const [value, reading] of samples) {
        const old = Number(await slider.getAttribute('aria-valuenow'));
        const geometry = await model();
        assert.ok(value >= lower - 1e-8 && value <= upper + 1e-8, 'target outside the ruler: ' + value);
        const delta = Math.round((value - old) / tick);
        assert.ok(Math.abs(value - old - delta * tick) < 1e-8 && Math.abs(delta) <= 100,
          'target not reachable on the named scale: ' + value);
        if (value === lower && old !== lower) await slider.press('Home');
        else if (value === upper && old !== upper) await slider.press('End');
        else for (let n = 0; n < Math.abs(delta); n++) await slider.press(delta < 0 ? 'ArrowLeft' : 'ArrowRight');
        await fit();
        const landed = Number(await slider.getAttribute('aria-valuenow'));
        assert.ok(Math.abs(landed - value) < 1e-8, 'wrong setting: ' + landed);
        if (Math.abs(old - landed) > 1e-8) assert.notEqual(await model(), geometry, 'model frozen at ' + value);
        if (reading) {
          const instrument = await scene.evaluate(svg =>
            svg.closest('[data-testid="phone-page-block"]')?.textContent ?? svg.textContent);
          assert.match(instrument.replace(/\s+/gu, ' '), reading, 'evidence at ' + value);
        }
        observations.push(landed);
        if (slideGate || rideGate || reboundGate) {
          const fits = reboundGate ? observations.includes(0) && observations.includes(1.5)
            : slideGate ? value >= 6.1 && value <= 6.8 : value === 8;
          assert.equal(await go.isDisabled(), !fits, 'gate disagrees with observation at ' + value);
        }
      }
    }
    await fit();
    const end = await slider.getAttribute('aria-valuenow');
    if (!samples) {
      assert.notEqual(start, end);
      assert.notEqual(before, await model(), 'apparatus did not change');
    }
    assert.ok(await go.isEnabled(), 'action did not unlock next step');
    const { x, y, width, height } = await scene.boundingBox();
    assert.ok(width >= 220 && height >= 75 && x >= -1 && x + width <= viewport.width + 1
      && y >= -1 && y + height <= viewport.height + 1, 'apparatus out of view');
    if (shots) await page.screenshot({ path: join(shots, tag + '.png') });
    await go.tap();
    if (!estimate) {
      const opts = screen.question.options;
      const option = correct => page.getByRole('radio', {
        name: opts.find(o => !!o.correct === correct).label, exact: true,
      });
      await reveal(option(false));
      await option(false).tap();
      await fit();
      assert.ok(!await button('Continue').isVisible() || await button('Continue').isDisabled());
      if (samples) {
        // A wrong guess is an invitation to inspect, not a reset or a mark.
        const back = button('Back to the model');
        await reveal(back);
        await back.tap();
        await reveal(slider);
        assert.equal(await slider.getAttribute('aria-valuenow'), end, 'lost the inspected setting');
        // Wait for the deliberate short repeat-tap guard before asserting
        // normal actionability. Trial mode does not dispatch a second touch.
        await go.tap({ trial: true });
        assert.ok(await go.isEnabled(), 'lost the learner’s action');
        await go.tap();
        await reveal(option(true));
      }
      await option(true).tap();
    }
    await reveal(button('Continue'));
    await button('Continue').tap();
    const next = items[index + 1].screen?.id ?? 'check-intro';
    await page.getByTestId('lesson-step-' + id + '-' + next).waitFor();
    const row = { tag, start, end, size: [width, height].map(Math.round), next, observations };
    results.push(row);
    console.log(JSON.stringify(row));
  } catch (e) {
    failures.push([tag, e.message.slice(0, 300)]);
    console.error('FAIL', tag, e.message.slice(0, 220));
    if (shots) await page.screenshot({ path: join(shots, tag + '-failure.png') });
  } finally { await page.close(); }
}

try {
  const current = process.env.QA_DEPTH === '1' ? Object.entries(depth).map(([key, samples]) => [...key.split('/'), samples])
    : Object.entries(examples);
  for (const [id, step, samples] of current) {
    if (filter.test(id)) for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
      await visit(id, step, viewport, samples);
    }
  }
} finally { await browser.close(); }
assert.deepEqual(failures, []);
assert.ok(results.length > 0);
console.log(results.length + ' rendered manipulations and onward transitions verified');
