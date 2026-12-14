// Real lesson answers on a disposable local export. A checked radio records what the
// student picked, not the answer the app subsequently revealed.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { itemsOf } from '../../src/session/logic.ts';
import { shuffled } from '../../src/session/shuffle.ts';

const origin = new URL(process.argv[2] || process.env.PREVIEW_ORIGIN || 'http://127.0.0.1:8081');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });

async function run(width, id, sid, test) {
  const compact = width === 320;
  const page = await browser.newPage({ viewport: { width, height: compact ? 568 : 844 },
    colorScheme: compact ? 'dark' : 'light', reducedMotion: compact ? 'reduce' : 'no-preference', hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  const items = itemsOf(lessons[id]);
  const index = items.findIndex(it => it.screen?.id === sid);
  assert.ok(index >= 0);
  const s = learnerScreen(id, items[index].screen);
  const role = (type, name) => page.getByRole(type, { name, exact: typeof name === 'string' });
  const button = name => role('button', name);
  const radio = name => role('radio', name);
  const settle = () => page.evaluate(() => document.fonts.ready.then(() =>
    new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))));
  const ready = async () => {
    await page.getByTestId('lesson-step-' + id + '-' + sid).waitFor();
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
    await settle();
  };
  const seek = async target => {
    const next = page.getByTestId('phone-page-next').getByRole('button').or(button('View next part'));
    const previous = page.getByTestId('phone-page-back');
    if (await target.isVisible()) return target;
    for (let i = 0; i < 12 && await previous.isVisible() && await previous.isEnabled(); ++i) {
      await previous.tap(); await settle();
    }
    for (let i = 0; i < 12; ++i) {
      if (await target.isVisible()) return target;
      if (!await next.isVisible()) break;
      await next.tap(); await settle();
    }
    await target.waitFor();
    return target;
  };
  const hit = async target => {
    await (await seek(typeof target === 'string' ? button(target) : target)).tap();
    await settle();
  };
  const check = async (twice = false) => {
    // Deliver both activations before React can disable or unmount the button.
    // Two awaited taps test the replacement footer instead of this race.
    if (twice) await (await seek(button('Check'))).evaluate(el => { el.click(); el.click(); });
    else await hit('Check');
    await page.getByTestId('answer-feedback-panel').waitFor();
    await settle();
  };
  const state = () => page.evaluate(id => {
    const { outcomes, marks, wrong, picks, index, orderChecks, estimateChecks, sortChecks } =
      JSON.parse(localStorage['progress/v2/' + id]).state;
    return { outcomes, marks, wrong, picks, index, orderChecks, estimateChecks, sortChecks };
  }, id);
  const reload = async () => {
    const before = await state();
    await page.reload(); await ready();
    assert.deepEqual(await state(), before);
  };
  const why = async () => {
    const before = await state();
    await hit('Why?');
    await page.getByTestId('answer-explanation').waitFor();
    await hit('Back to lesson');
    assert.deepEqual(await state(), before);
  };
  try {
    await page.addInitScript(({ id, index, revision }) => {
      if (localStorage['progress/v2/' + id]) return;
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage['progress/v2/' + id] = JSON.stringify({
        v: 2, lessonId: id, revision, updatedAt: Date.now(),
        state: { index, outcomes: {}, wrong: {}, picks: {}, marks: {}, finished: false, activeMs: 100, lastAt: null },
      });
    }, { id, index, revision: lessons[id].progressRevision });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await ready();
    await test({ page, s, index, hit, seek, button, radio, role, settle, check, state, reload, why });
    assert.deepEqual(errors, []);
    console.log('PASS', width, id, sid);
  } finally { await page.close(); }
}

async function sort({ s, page, seek, radio, button, hit, state, settle }) {
  const pool = shuffled(s.items, s.id);
  const first = s.bins.find(bin => bin.id === pool[0].bin).label;
  await (await seek(radio(first))).focus();
  await page.keyboard.down('Space');
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await settle();
  assert.equal((await page.getByTestId('phone-sort-item').innerText()).trim(), pool[1].label, 'Space must sort exactly one item');
  await hit('Previous item');
  assert.equal(await radio(first).getAttribute('aria-checked'), 'true');
  assert.ok(await button('Check').isDisabled());
  assert.deepEqual((await state()).wrong, {});
}

async function verdict({ s, page, index, hit, seek, button, radio, check, state, reload, why }) {
  const graph = s.kind === 'graphPick';
  const options = graph ? s.graphs : s.options;
  const label = o => graph ? 'Graph ' + o.id : o.label;
  const wrong = options.filter(o => !o.correct);
  const correct = options.find(o => o.correct);
  await hit(radio(label(wrong[0])));
  await check(true);
  assert.equal(await (await seek(radio(label(wrong[0]) + ', incorrect'))).getAttribute('aria-checked'), 'true');
  assert.equal(await button('Why?').count(), 0);
  assert.equal(await radio(label(correct) + ', correct').count(), 0);
  assert.deepEqual((await state()).wrong[s.id], [wrong[0].id]);
  await reload();
  await hit('Try again');
  assert.ok(await (await seek(radio(label(wrong[0])))).isDisabled());
  assert.ok(await (await seek(button('Check'))).isDisabled());
  await hit(radio(label(wrong[1])));
  await check();
  const picked = await seek(radio(label(wrong[1]) + ', incorrect'));
  const revealed = await seek(radio(label(correct) + ', correct'));
  assert.ok(await picked.isDisabled() && await revealed.isDisabled());
  assert.equal(await picked.getAttribute('aria-checked'), 'true');
  assert.equal(await revealed.getAttribute('aria-checked'), 'false');
  assert.equal((await state()).outcomes[s.id], 'revealed');
  assert.deepEqual((await state()).wrong[s.id], wrong.slice(0, 2).map(o => o.id));
  await why();
  await reload();
  assert.equal(await (await seek(radio(label(wrong[1]) + ', incorrect'))).getAttribute('aria-checked'), 'true');
  await hit('Continue');
  assert.equal((await state()).index, index + 1);
}

async function build({ s, hit, button, radio, check, seek, state, why }) {
  await hit(radio(s.choose.options.find(o => o.correct).label));
  await hit('Check');
  const ids = Object.values(s.boxes);
  const label = id => s.chips.find(c => c.id === id).label;
  const spare = s.chips.find(c => !ids.includes(c.id)).label;
  for (const id of ids) await hit(label(id));
  assert.ok(await (await seek(button(spare))).isDisabled(), 'no free box for another value');
  assert.ok(await (await seek(button('Check'))).isEnabled());
  await hit(label(ids[0]) + ', placed');
  assert.ok(await (await seek(button(spare))).isEnabled(), 'clearing a value must unlock the replacements');
  assert.ok(await (await seek(button('Check'))).isDisabled());
  assert.deepEqual((await state()).wrong, {});
  await hit(label(ids[0]));
  await check();
  assert.equal((await state()).outcomes[s.id], 'independent');
  await why();
}

async function exam({ s, hit, button, check, seek, role, state, why, reload }) {
  const part = s.parts[0];
  const ids = Object.values(part.build.boxes);
  const wrong = part.build.chips.find(c => !ids.includes(c.id));
  await hit(wrong.label);
  for (const id of ids.slice(1)) await hit(part.build.chips.find(c => c.id === id).label);
  await check(true);
  assert.deepEqual((await state()).marks[s.id + '.' + part.id], [1, 2]);
  assert.deepEqual((await state()).wrong[s.id + '.' + part.id], [wrong.id]);
  assert.ok(await role('heading', 'Partly correct').isVisible(), 'partial credit must not look like zero marks');
  await why();
  await reload();
  const remaining = s.parts[1];
  for (const step of remaining.steps) await hit(step.text);
  await check();
  assert.deepEqual((await state()).marks[s.id + '.' + remaining.id], [2, 2]);
  assert.ok(await (await seek(button('Continue'))).isVisible());
}

async function oneMiss({ s, hit, radio, check, button, state, reload }) {
  if (s.kind === 'order') {
    const [first, second, ...rest] = s.steps;
    for (const step of [second, first, ...rest]) await hit(step.text);
  } else if (s.kind === 'spotError') {
    await hit(radio('Line 1: ' + s.lines[0].text));
  } else {
    await hit(radio(s.options.find(o => !o.correct).label.toLowerCase()));
  }
  await check(true);
  assert.equal((await state()).wrong[s.id].length, 1, 'one submission can use only one attempt');
  assert.equal((await state()).outcomes[s.id], undefined);
  await reload();
  assert.ok(await button('Try again').isVisible(), 'a reload must not spend the remaining attempt');
}

async function shownEquation({ s, role, hit, radio, check, state, reload }) {
  const wrong = s.choose.options.filter(o => !o.correct);
  await hit(radio(wrong[0].label));
  await check(true);
  assert.deepEqual((await state()).wrong[s.id], [wrong[0].id]);
  await hit('Try again');
  await hit(radio(wrong[1].label));
  await check();
  assert.equal((await state()).outcomes[s.id], 'revealed');
  await hit('Continue');
  for (const id of Object.values(s.boxes)) await hit(s.chips.find(c => c.id === id).label);
  await check();
  assert.ok(await role('heading', 'Values correct').isVisible(), 'only the substitutions were independent');
  assert.equal((await state()).outcomes[s.id], 'revealed');
  await reload();
  await role('heading', 'Values correct').waitFor();
}

async function nearEstimate({ s, role, check, seek, state, reload, why }) {
  const slider = await seek(role('slider', s.scale.label));
  for (let i = 0; i < 5; ++i) await slider.press('ArrowRight');
  assert.equal(await slider.getAttribute('aria-valuenow'), '4.5');
  await check(true);
  assert.equal((await state()).outcomes[s.id], 'assisted');
  assert.ok(await role('heading', 'Nearly').isVisible());
  await why();
  await reload();
  assert.ok(await (await seek(slider)).isDisabled());
  assert.equal(await slider.getAttribute('aria-valuenow'), '4.5');
}

const tests = [
  [390, 'free-body', 'wall', oneMiss],
  [390, 'free-body', 'motion', oneMiss],
  [390, 'f-ma', 'slack', oneMiss],
  [320, 'f-ma', 'first-a', shownEquation],
  [390, 'f-ma', 'double', nearEstimate],
  [320, 'free-body', 'forces', sort],
  [390, 'terminal-velocity', 'chute-dir', verdict],
  [390, 'f-ma', 'lab-graph', verdict],
  ...[320, 390].flatMap(width => [[width, 'f-ma', 'first-a', build], [width, 'f-ma', 'tow', exam]]),
];
try {
  for (const t of tests) {
    try { await run(...t); }
    catch (error) { console.error('FAIL', ...t.slice(0, 3), error); process.exitCode = 1; }
  }
} finally { await browser.close(); }
