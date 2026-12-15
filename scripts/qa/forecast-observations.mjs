// Local Expo export only. Inspect the rendered SVG and the durable draft, not a test-only player.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
// node scripts/qa/forecast-observations.mjs http://127.0.0.1:8143
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8143');
assert.ok(['http:', 'https:'].includes(origin.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const shots = process.env.QA_SHOTS;
const errors = [];

async function observe(lift, reduced) {
  const id = lift ? 'normal-reaction' : 'density-upthrust';
  const width = reduced ? 320 : 390;
  const page = await browser.newPage({
    viewport: { width, height: reduced ? 568 : 844 }, isMobile: true, hasTouch: true,
    colorScheme: reduced ? 'dark' : 'light', reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(7000);
  page.on('pageerror', e => errors.push(e.message));
  const read = () => page.evaluate(key => localStorage.getItem(key), 'progress/v2/' + id);
  const by = s => page.getByTestId(s);
  const button = name => page.getByRole('button', { name, exact: true });
  const trial = by(lift ? 'lift-trial' : 'density-trial');
  const experiment = lift ? 'Run the lift' : "Let's find out";
  const signal = by(lift ? 'lift-trial-needle' : 'density-water-current');
  const reference = by(lift ? 'lift-trial-baseline' : 'density-water-initial');
  const actor = by(lift ? 'lift-trial-car' : 'density-trial-block');
  const instrument = by(lift ? 'lift-trial-apparatus' : 'density-trial-svg');
  const next = button(lift ? 'Check at rest' : 'Continue to overflow');
  const y = async line => Number(await line.getAttribute('y1'));
  const readout = async () => (await y(signal)) - (await y(reference));
  const apparatus = () => instrument.boundingBox();
  const content = node => node.evaluate(el => el.innerText + ' ' +
    [...el.querySelectorAll('[aria-label]')].map(n => n.getAttribute('aria-label')).join(' '));
  const inspect = async label => {
    assert.equal(await by('phone-page-indicator').isVisible(), false, 'unexpected pager: ' + label);
    assert.ok(await next.isVisible(), 'no exit on ' + label);
    const accessible = await content(trial);
    assert.doesNotMatch(accessible, lift ? /69\.2|N\s*=\s*W|588\.6|678\.6/ : /12\.64|1\.36|100\s*cm|780\s*cm/);
    if (shots) await page.screenshot({ path: shots + '/' + id + '-' + width + '-' + label + '.png' });
  };
  try {
    await page.goto(new URL('/lesson/' + id + '?from=learn', origin).href);
    if (lift) {
      await button('Inspect the scale').tap();
      await by('lift-scale-focus').waitFor();
      const detail = await content(by('lesson-step-normal-reaction-intro'));
      assert.match(detail, /60\.0\s*kg/);
      assert.doesNotMatch(detail, /as strongly|same length|N\s*=\s*W|two arrows balance/i);
    }
    await button('Make a prediction').tap();
    const pick = page.getByRole('radio', { name: lift ? 'It goes down' : 'It rises', exact: true });
    await pick.tap();
    await page.waitForFunction(({ key, choice }) => JSON.parse(localStorage.getItem(key))?.state.picks.hook === choice,
      { key: 'progress/v2/' + id, choice: lift ? 'less' : 'rise' });
    const before = await read();
    assert.equal(await trial.count(), 0);
    await button(experiment).tap();
    await instrument.waitFor();
    // A horizontal SVG line has a zero-height DOM rectangle. Check its
    // on-screen parent and actual painted stroke, not rectangular hit testing.
    assert.ok(await signal.evaluate(el => {
      const style = getComputedStyle(el);
      return style.stroke !== 'none' && parseFloat(style.strokeWidth) > 0 && el.getTotalLength() > 0;
    }));
    await next.tap({ trial: true }); // allow the previous pointer gesture to finish
    const initialLayout = await apparatus();
    if (reduced) {
      // These are deliberate taps separated from the preceding activation guard.
      for (const [index, name] of (lift ? ['Before lift', 'At pickup', 'At steady speed']
        : ['On deck', 'In the air', 'At bottom']).entries()) {
        await page.waitForTimeout(310);
        await button(name).tap();
        await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        const displacement = await readout();
        if (index === 0 || (index === 2 && lift)) assert.ok(Math.abs(displacement) < 0.01, name);
        else assert.ok(lift ? displacement < -10 : displacement > 5, name);
        assert.deepEqual(await apparatus(), initialLayout, name + ' shifted the apparatus');
        await inspect('still-' + index);
      }
    } else {
      const replay = button(lift ? 'Replay lift' : 'Replay drop');
      await replay.waitFor();
      await replay.tap();
      const frames = await trial.evaluate(async (el, { actorId, lineId, replayLabel }) => {
        const byId = id => el.querySelector('[data-testid="' + id + '"]');
        const actor = byId(actorId), line = byId(lineId);
        const seen = [];
        const start = performance.now();
        do {
          await new Promise(requestAnimationFrame);
          seen.push([actor.getBoundingClientRect().y, Number(line.getAttribute('y1'))]);
        } while (performance.now() - start < 6000 && !el.innerText.includes(replayLabel));
        return seen;
      }, { actorId: await actor.getAttribute('data-testid'), lineId: await signal.getAttribute('data-testid'),
        replayLabel: lift ? 'Replay lift' : 'Replay drop' });
      await replay.waitFor();
      const mark = await y(reference);
      const range = a => Math.max(...a) - Math.min(...a);
      assert.ok(range(frames.map(f => f[0])) > 25, 'the object did not move');
      assert.ok(frames.some(([, level]) => lift ? level < mark - 10 : level > mark + 5), 'no physical change');
      if (lift) {
        const coasting = frames.filter(([car, level]) => Math.abs(level - mark) < 0.01 && car < frames[0][0] - 10);
        assert.ok(range(coasting.map(f => f[0])) > 5, 'must still move after returning to baseline');
      }
      assert.deepEqual(await apparatus(), initialLayout, 'replay moved the whole illustration');
    }
    assert.ok(lift ? Math.abs(await readout()) < 0.01 : await readout() > 5, 'final value vs starting mark');
    await inspect('settled');
    assert.equal(await read(), before, 'ungraded observation changed the draft');
    await page.reload();
    await pick.waitFor();
    assert.equal(await pick.getAttribute('aria-checked'), 'true');
    assert.equal(await trial.count(), 0, 'reloading must not auto-run a saved prediction');
    assert.equal(await read(), before);
    console.log('PASS', width, id, reduced ? 'snapshots' : 'replay', 'saved forecast retained');
  } finally { await page.close(); }
}

try {
  if (shots) await mkdir(shots, { recursive: true });
  for (const lift of [true, false]) for (const reduced of [true, false]) await observe(lift, reduced);
} finally { await browser.close(); }
assert.deepEqual(errors, []);
