// Run against a local Expo web export. Isolated profiles: never use a real learner's storage.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
//   node scripts/qa/momentum-stations.mjs http://127.0.0.1:8653
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { momentumLab, trialEvidence } from '../../src/lesson/momentum/trials.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8653');
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const trials = [
  ['momentum', 'change', [-1, -0.5]],
  ['collisions', 'method', [-0.3, +0.4]],
  ['moments', 'sense', [22, 8]],
  ['balance', 'two-rules', [3, 1.5]],
];
const errors = [];

async function run(width, lessonId, step, action, reduce = true) {
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 568 : 844 },
    hasTouch: true, isMobile: true, reducedMotion: reduce ? 'reduce' : 'no-preference',
    colorScheme: width === 320 ? 'dark' : 'light',
  });
  page.setDefaultTimeout(7500);
  const label = `${lessonId}/${step} ${width} ${reduce ? 'still' : 'animated'}`;
  const lesson = lessons[lessonId];
  const items = itemsOf(lesson);
  const index = items.findIndex(it => it.screen?.id === step);
  assert(index >= 0);
  const button = name => page.getByRole('button', { name, exact: true });
  const next = page.getByTestId('phone-page-next').getByRole('button').or(button('View next part')).first();
  const back = page.getByTestId('phone-page-back').first();
  const state = () => page.evaluate(key => JSON.parse(localStorage[key]).state, 'progress/v2/' + lessonId);
  const ready = async () => {
    await page.getByTestId(`lesson-step-${lessonId}-${step}`).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(reduce ? 170 : 500);
  };
  const enabled = async loc => await loc.isVisible() && await loc.isEnabled();
  const seek = async item => {
    const loc = typeof item === 'string' ? button(item) : item;
    // Verdict controls intentionally ignore a second tap for a short time.
    // Let Playwright wait for the real, enabled control instead of paging away.
    if (await loc.isVisible()) return loc;
    for (let i = 0; i < 10 && await enabled(back); i++) {
      await back.tap();
      await page.waitForTimeout(70);
    }
    for (let i = 0; i < 10 && !await loc.isVisible() && await enabled(next); i++) {
      await next.tap();
      await page.waitForTimeout(70);
    }
    assert(await loc.isVisible(), 'Missing: ' + loc + '\n' + (await page.locator('body').ariaSnapshot()).slice(-800));
    return loc;
  };
  const tap = async item => {
    await (await seek(item)).tap();
    await page.waitForTimeout(reduce ? 110 : 200);
  };
  page.on('pageerror', e => errors.push(label + ': ' + e.message));
  try {
    await page.addInitScript(saved => {
      if (sessionStorage['momentum-seeded']) return;
      sessionStorage['momentum-seeded'] = 'true';
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
    }, { v: 2, lessonId, revision: lesson.progressRevision,
      state: { ...startState, index, picks: { hook: 'unsure' } }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + lessonId + '?from=learn', origin).href);
    await ready();
    await action({ page, ready, tap, seek, state, button, index, reduce, screen: items[index].screen });
    console.log('PASS', label);
  } catch (e) {
    errors.push(label + ': ' + e.message);
  } finally { await page.close(); }
}

async function beamChoice({ page, button, tap, ready, state }) {
  const radio = name => page.getByRole('radio', { name, exact: true });
  const choices = ['at the support', 'at the middle', 'at the middle of the longer part'];
  const together = async () => {
    const body = page.getByTestId('lesson-step-balance-beam-cg');
    assert.ok(await body.getByText(/^Tap .*weight acts/).isVisible(), 'The learner sees what to tap next to the beam');
    assert.ok(await button('Check').isVisible(), 'A choice and Check fit on the same screen');
    assert.equal(await body.getByTestId('phone-page-indicator').count(), 0, 'No page turn to choose a point');
  };
  await together();
  for (const name of choices) {
    await tap(radio(name));
    await together();
  }
  await tap('Check');
  await button('Try again').waitFor();
  await page.reload();
  await ready();
  await tap('Try again');
  await together();
  await tap(radio(choices[1]));
  await tap('Check');
  await button('Why?').waitFor();
  assert.equal((await state()).outcomes['beam-cg'], 'assisted');
}

function evidence({ marks, outcomes, picks, wrong }) {
  return { marks, outcomes, picks, wrong };
}

async function setValue(record, target) {
  const slider = await record.seek(record.page.getByRole('slider'));
  const current = async () => Number(await slider.getAttribute('aria-valuenow'));
  for (let i = 0; i < 43; i++) {
    const now = await current();
    if (Math.abs(now - target) < .001) return;
    await slider.press(now < target ? 'ArrowRight' : 'ArrowLeft');
    await record.page.waitForTimeout(30);
  }
  assert.equal(await current(), target);
}

async function estimate(record) {
  const { page, seek, tap, ready, state } = record;
  const who = page.locator('svg text').filter({ hasText: /^Bruno$/ }).first();
  const x = async () => (await (await seek(who)).boundingBox()).x;
  const before = await x();
  assert(await page.getByRole('slider').isVisible(), 'The pupil must see Bruno while moving the slider');
  await setValue(record, 0);
  assert(await x() < before - 25);
  await setValue(record, 2);
  assert(await x() > before + 25);
  const board = page.locator('svg[viewBox^="0 0 340 "]').first();
  assert.doesNotMatch(await board.textContent(), /Balanced|1\.20 m/);
  await tap('Check');
  await page.waitForTimeout(250);
  const checked = await state();
  assert.equal(checked.estimateChecks.seesaw, 2);
  assert.match(await board.textContent(), /1\.20 m/);
  assert.match(await board.textContent(), /Balanced/);
  await page.reload();
  await ready();
  assert.deepEqual(evidence(await state()), evidence(checked));
  assert.equal((await state()).estimateChecks.seesaw, 2);
  assert.match(await board.textContent(), /1\.20 m/);
}

// Keep Chromium painting while RN receives a background event. A real hidden
// tab can mask an active clock by throttling requestAnimationFrame itself.
async function background(page, svg) {
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(80);
  const held = await svg.innerHTML();
  await page.waitForTimeout(1050);
  assert.ok(await svg.innerHTML() === held, 'the hidden experiment kept moving');
  await page.evaluate(() => {
    Reflect.deleteProperty(document, 'visibilityState');
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

async function reversal({ page, tap, button, state, index, reduce }, replayShot = false) {
  const film = page.getByTestId('reversal-film');
  const svg = film.locator('svg');
  const camera = await svg.boundingBox();
  const before = evidence(await state());
  assert.doesNotMatch(await svg.textContent(), /Fully compressed|p = |Right is positive|0\.80 kg/);
  if (await button('Freeze impact').isVisible()) assert(await button('Freeze impact').isDisabled());
  // A wrong prediction still unlocks the observed evidence, with no mark.
  await tap(page.getByRole('radio', { name: 'No, it keeps moving' }));
  await tap('Freeze impact');
  if (replayShot && !reduce) {
    await background(page, svg);
    assert.ok(await button('Play rebound').isDisabled());
  }
  await svg.getByText('Fully compressed', { exact: true }).waitFor();
  assert.match(await svg.textContent(), /v = 0 m\/s/);
  assert.doesNotMatch(await svg.textContent(), /p = /);
  assert.match(await film.getAttribute('aria-label'), /Its momentum is zero/);
  assert.equal((await state()).index, index);
  if (replayShot && !reduce) {
    const stopped = await svg.innerHTML();
    await page.waitForTimeout(1400);
    assert.equal(await svg.innerHTML(), stopped, 'the contact freeze moved without a learner action');
    await tap('Replay this shot');
    assert.notEqual(await svg.innerHTML(), stopped);
    await tap('Close the lesson');
    const paused = await svg.innerHTML();
    await page.waitForTimeout(1000);
    assert.ok(await svg.innerHTML() === paused, 'the trolley ran behind the leave dialog');
    await tap('Keep going');
    await svg.getByText('Fully compressed', { exact: true }).waitFor();
    assert.equal(await svg.innerHTML(), stopped);
  }
  assert.ok(await button('Play rebound').isDisabled());
  await tap(page.getByRole('radio', { name: 'No', exact: true }));
  assert.match(await page.locator('body').innerText(), /still pushes left/);
  await tap('Play rebound');
  await svg.getByText('Rebound', { exact: true }).waitFor();
  assert.match(await svg.textContent(), /v = −1\.0 m\/s.*p = −0\.80 /);
  await page.waitForTimeout(120);
  assert.deepEqual(await svg.boundingBox(), camera, 'the result moved the camera');
  assert.ok(await button('Try a new trolley').isVisible());
  if (replayShot) {
    const result = await svg.innerHTML();
    if (reduce) {
      assert.equal(await button('Replay this shot').count(), 0);
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.waitForTimeout(170);
      assert.ok(await svg.innerHTML() === result, 'changing preferences replayed the experiment');
    } else {
      for (let n = 0; n < 2; n++) {
        await tap('Replay this shot');
        assert.deepEqual(await svg.boundingBox(), camera);
        assert.ok(await button('Try a new trolley').isDisabled());
        await svg.getByText('Rebound', { exact: true }).waitFor();
        await page.waitForTimeout(120);
        assert.deepEqual(await svg.boundingBox(), camera);
        assert.ok(await svg.innerHTML() === result, 'the replay did not end on the same measurement');
      }
    }
  }
  assert.deepEqual(evidence(await state()), before);
  await tap('Try a new trolley');
}

async function gatePlayback({ page, tap, button, state }) {
  await tap('How the gate works');
  const play = button('Play');
  const svg = page.locator('svg').filter({ hasText: /Blocked:/ });
  const before = await state();
  const target = await play.boundingBox();
  const positions = await play.evaluate(async node => {
    const seen = new Set();
    for (let n = 0; n < 12; n++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      const { x, y, width, height } = node.getBoundingClientRect();
      seen.add([x, y, width, height].join(','));
    }
    return [...seen];
  });
  assert.equal(positions.length, 1, 'Play kept changing rows: ' + positions.join(' / '));
  await tap('Play');
  assert.deepEqual(await button('Pause').boundingBox(), target);
  if (await button('Next part').isVisible()) {
    await tap('Next part');
    const offPage = await svg.innerHTML();
    await page.waitForTimeout(1500);
    assert.ok(await svg.innerHTML() === offPage, 'the timer ran on a hidden page');
    await tap('Previous part');
  } else {
    await background(page, svg);
  }
  await button('Replay').waitFor();
  assert.deepEqual(await button('Replay').boundingBox(), target);
  assert.deepEqual(evidence(await state()), evidence(before));
}

function apparatus(page, trial) { return page.getByTestId('experiment-' + trial.kind).locator('svg'); }

// Offscreen time cannot finish a movement between two recorded exposures.
async function resumeSlide({ page, tap, button }) {
  const svg = page.getByTestId('experiment-bridge').locator('svg');
  await tap(page.getByRole('radio', { name: 'Right', exact: true }));
  await button('Move the crate').tap();
  await page.waitForTimeout(60);
  await background(page, svg);
  const positions = await svg.evaluate(async root => {
    const label = [...root.querySelectorAll('text')].find(t => t.textContent === '400 N');
    const xs = new Set();
    for (let n = 0; n < 10; n++) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      xs.add(label.getBoundingClientRect().x);
    }
    return xs.size;
  });
  assert.ok(positions > 2, 'the crate snapped straight to its destination on resume');
  await svg.getByText('R: 400 N', { exact: true }).waitFor();
}

// On a fast change of pull the previous tilt takes time to unwind. Never
// label that tilt as the opposite turn, even for one intermediate frame.
async function changeTurn({ page, tap }) {
  const svg = page.getByTestId('experiment-turn').locator('svg');
  await tap(page.getByRole('radio', { name: '12 N', exact: true }));
  await tap('Release the bar');
  await tap('Slide 12 N to 0.30 m');
  await tap('Try new numbers');
  await tap('Check');
  await tap('Try again');
  const slider = page.getByRole('slider');
  await svg.getByText('1.6 N m anticlockwise').waitFor();
  for (const [key, final] of [['End', '2.4 N m clockwise'], ['Home', '3.6 N m anticlockwise']]) {
    await svg.evaluate(root => {
      root.frames = [];
      const sample = () => {
        const tilt = root.querySelector('g[transform^="rotate("]').getCTM().b;
        const label = [...root.querySelectorAll('text')].find(t => t.textContent.endsWith('clockwise'));
        root.frames.push([tilt, label?.textContent]);
        root.sample = requestAnimationFrame(sample);
      };
      sample();
    });
    await slider.press(key);
    await svg.getByText(final, { exact: true }).waitFor();
    await page.waitForTimeout(500);
    const frames = await svg.evaluate(root => { cancelAnimationFrame(root.sample); return root.frames; });
    assert.ok(frames.some(([tilt]) => tilt < -.01) && frames.some(([tilt]) => tilt > .01));
    for (const [tilt, label] of frames) {
      if (label && Math.abs(tilt) > .005) assert.equal(tilt < 0, label.endsWith('anticlockwise'), label + ' at ' + tilt);
    }
  }
}

// Independent predictions for two slider positions. Neither a static answer
// nor a meter stuck on the last submitted setting should pass this check.
const liveReadings = {
  rebound: [/Δp = −1\.20 kg m s⁻¹/, /Δp = −1\.80 kg m s⁻¹/],
  gates: [/Your prediction\+0\.40 m\/s/, /Your prediction\+0\.20 m\/s/],
  turn: [/1\.6 N m anticlockwise/, /0\.8 N m clockwise/],
  bridge: [/5\.0 m.*L: 380 NR: 140 NBelow limit/, /5\.0 m.*L: 220 NR: 300 NAt limit/],
};

// Check removes both the question and its slider. Keep the missing half of
// the comparison next to the apparatus, including on the shortest phone.
const referenceAtMiss = {
  rebound: ['Target: Δp = −1.80 kg m s⁻¹', 'Target: Δp = −0.80 kg m s⁻¹'],
  gates: ['Your Δp: 0.0 kg m s⁻¹', 'Your Δp: 0.0 kg m s⁻¹'],
  turn: ['Target: 0.8 N m clockwise', 'Target: 1.0 N m anticlockwise'],
  bridge: ['1.0 m from left. Right limit: 300 N.', '1.0 m from left. Left limit: 250 N.'],
};

async function checkMiss(record, trial, round) {
  const { page, button } = record;
  const label = referenceAtMiss[trial.kind][round];
  const note = page.getByText(label, { exact: true });
  const scene = apparatus(page, trial);
  const retry = button('Try again');
  await retry.waitFor();
  if (trial.kind === 'turn') {
    const clearance = await scene.evaluate(svg => {
      const arrow = svg.querySelector('path[d*="A42,42"]').parentElement.getBoundingClientRect();
      const labels = Array.from(svg.querySelectorAll('text')).filter(t => /\d+ N$/.test(t.textContent));
      return labels.length === 2 ? Math.min(...labels.map(t => t.getBoundingClientRect().top - arrow.bottom)) : -1;
    });
    assert.ok(clearance >= 2, 'The turn arrow runs into a force label: ' + clearance);
  }
  assert.ok(await note.isVisible(), 'Missing comparison: ' + label);
  assert.equal(await button('Why?').count(), 0, 'No worked answer before the retry');
  const [picture, text, action] = await Promise.all([scene, note, retry].map(node => node.boundingBox()));
  assert.ok(picture && text && action && picture.y >= 0 && picture.y + picture.height <= text.y + 1
    && text.y + text.height <= action.y && action.y + action.height <= page.viewportSize().height + 1,
    'Comparison must fit with the experiment and retry button: ' + label);
}

async function exercise(record, trial, values) {
  const { button, state, tap, page, ready, index } = record;
  const before = evidence(await state());
  let pass = 0;
  const read = async () => {
    if (trial[0].kind === 'rebound') return reversal(record);
    const [wrong, right, action, toggle, test, other] = {
      gates: ['At the stripe', 'Past the stripe', 'Remove the push', 'Show the gate run', /No push.*\+0\.50 m\/s/, /Gate.*\+0\.25 m\/s/],
      turn: ['12 N', '10 N', 'Release the bar', 'Slide 12 N to 0.30 m', /0\.6 N m anticlockwise/, /0\.6 N m clockwise/],
      bridge: ['Right', 'Left', 'Move the crate', 'Centre the crate', /L: 200 NR: 400 N/, /L: 300 NR: 300 N/],
    }[trial[0].kind];
    const img = apparatus(page, trial[0]);
    assert.doesNotMatch(await img.textContent(), test);
    if (trial[0].kind === 'gates') {
      assert.match(await page.getByTestId('experiment-gates').getAttribute('aria-label'), /Together: \+0\.25 m\/s/);
    }
    assert.ok(await button(action).isDisabled());
    await tap(page.getByRole('radio', { name: pass++ ? right : wrong, exact: true }));
    await tap(action);
    await page.waitForTimeout(460);
    assert.match(await img.textContent(), test);
    await tap(toggle);
    await page.waitForTimeout(460);
    assert.match(await img.textContent(), other);
    assert.deepEqual(evidence(await state()), before);
    await tap('Try new numbers');
  };
  await read();
  const drawing = apparatus(page, trial[0]);
  const undecided = await drawing.textContent();
  if (trial[0].kind === 'rebound') assert.doesNotMatch(undecided, /Δp =/);
  if (trial[0].kind === 'gates') {
    assert.match(undecided, /Stuck together\+0\.20 m\/s.*A 0\.5 kgB 1\.0 kg/);
    assert.doesNotMatch(undecided, /Your prediction/);
  }
  if (trial[0].kind === 'turn') assert.doesNotMatch(undecided, /Starts .*clockwise/);
  if (trial[0].kind === 'bridge') assert.doesNotMatch(undecided, /[LR]: \d/);
  await tap('Check');
  await checkMiss(record, trial[0], 0);
  const results = await drawing.textContent();
  if (trial[0].kind === 'turn') assert.match(results, /Starts anticlockwise/);
  if (trial[0].kind === 'bridge') assert.match(results, /L: 380 NR: 140 NBelow limit/);
  await tap('Try again');
  const [start, adjusted] = liveReadings[trial[0].kind];
  assert.match(await drawing.textContent(), start);
  assert.ok(await record.button('Check').isDisabled(), 'do not spend the final try on the same setting');
  await setValue(record, values[0]);
  assert.match(await drawing.textContent(), adjusted);
  assert.ok(await record.button('Check').isEnabled());
  await setValue(record, trial[0].start);
  assert.match(await drawing.textContent(), start);
  assert.ok(await record.button('Check').isDisabled(), 'restoring the first miss is still the same trial');
  await setValue(record, trial[0].start - trial[0].step);
  assert.deepEqual(evidence(await state()), before);
  await tap('Check');
  await page.getByText('The setting that works', { exact: true }).waitFor();
  await record.seek(page.getByText(trialEvidence(trial[0]), { exact: true }));
  await tap('Why?');
  await tap(page.getByTestId('answer-explanation').getByRole('button', { name: 'Hide explanation' }));
  assert.deepEqual(evidence(await state()), before);
  await page.reload();
  await ready();
  assert.deepEqual(evidence(await state()), before);
  await read();
  for (const [i, value] of values.entries()) {
    await record.seek(page.getByRole('slider', { name: trial[i].caption, exact: true }));
    if (i === 1) {
      await tap('Check');
      await checkMiss(record, trial[i], i);
      await tap('Try again');
    }
    await setValue(record, value);
    await tap('Check');
    await page.getByText('That works!', { exact: true }).waitFor();
    const shot = await apparatus(page, trial[i]).textContent();
    if (trial[i].kind === 'turn') assert.match(shot, i ? /Starts anticlockwise/ : /Starts clockwise/);
    if (trial[i].kind === 'bridge') assert.match(shot, i ? /L: 250 NR: 170 NAt limit/ : /L: 220 NR: 300 NAt limit/);
    await record.seek(page.getByText(trialEvidence(trial[i]), { exact: true }));
    assert.doesNotMatch(await page.locator('body').innerText(), /\d+\.\d{7}/);
    assert.deepEqual(evidence(await state()), before);
    assert.equal((await state()).index, index);
    await tap(i === 0 ? 'Another setup' : 'Continue');
  }
  assert.equal((await state()).index, index + 1);
  assert.deepEqual(evidence(await state()), before);
}

async function replay({ page, tap, screen, state, button }) {
  const answer = screen.options.find(o => o.correct);
  await tap(page.getByRole('radio', { name: answer.label, exact: true }));
  await tap('Check');
  const again = button('Replay');
  await again.waitFor();
  assert.equal(await button('Pause the animation').count(), 0);
  const before = evidence(await state());
  await again.tap();
  await button('Pause the animation').tap();
  const play = button('Play the animation');
  await play.waitFor();
  await page.waitForTimeout(250);
  await play.tap();
  await again.waitFor();
  assert.deepEqual(evidence(await state()), before);
}

try {
  for (const width of [320, 390]) {
    await run(width, 'balance', 'two-rules', resumeSlide, false);
    await run(width, 'moments', 'sense', changeTurn, false);
    await run(width, 'collisions', 'missing-gate', gatePlayback, false);
    for (const reduce of [false, true]) {
      await run(width, 'momentum', 'change', record => reversal(record, true), reduce);
    }
    await run(width, 'balance', 'seesaw', estimate);
    await run(width, 'balance', 'beam-cg', beamChoice);
    for (const [lesson, id, values] of trials) {
      await run(width, lesson, id, record => exercise(record, momentumLab(lesson, id), values));
    }
  }
  for (const step of ['tom', 'bar']) await run(390, 'moments', step, replay, false);
} finally {
  await browser.close();
}
assert.deepEqual(errors, []);
