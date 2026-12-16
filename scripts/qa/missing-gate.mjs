// Mobile web regression, each run inside an isolated, synthetic pupil profile.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
//   node scripts/qa/missing-gate.mjs http://127.0.0.1:8683
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { course } from '../../src/content/course.ts';
import { collisions } from '../../src/content/collisions.ts';
import { runOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8683');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const appPath = path => origin.pathname.replace(/\/$/, '') + path;
const id = 'collisions', progressKey = 'progress/v2/' + id, runsKey = 'runs/v1/' + id;
const ready = course.levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));
const first = ready.indexOf('momentum'), target = ready.indexOf(id);
const prior = { ...startState, index: 18, activeMs: 120000, picks: { hook: 'sizes' }, wrong: { bounce: ['sign'] },
  outcomes: { stick: 'independent', 'stick-graph': 'independent', recoil: 'independent', bounce: 'assisted',
    ramp: 'independent', 'head-on': 'independent', 'hook-again': 'independent', wagons: 'independent',
    gliders: 'independent', falling: 'independent' } };
const oldEnd = { ...prior, index: 19, finished: true, marks: { 'release.a': [2, 2], 'release.b': [1, 1] },
  outcomes: { ...prior.outcomes, 'release.a': 'independent', 'release.b': 'independent' } };
const history = [runOf(collisions, oldEnd, 1704200000000)];

async function run(browser, width, height, legacy) {
  const small = width === 320;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: small ? 'dark' : 'light', reducedMotion: small ? 'reduce' : 'no-preference' });
  try {
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(7500);
    page.on('pageerror', e => errors.push(e.message));
    const key = k => page.evaluate(k => localStorage.getItem(k), k);
    const state = async () => JSON.parse(await key(progressKey)).state;
    const draft = async () => JSON.parse((await state()).picks['missing-gate']);
    const finished = ready.slice(0, target + Number(legacy));
    const progress = { v: 2, lessonId: id, revision: collisions.progressRevision,
      state: legacy ? oldEnd : prior, updatedAt: 1704200000000 };
    await page.addInitScript(seed => {
      if (sessionStorage.getItem('seeded')) return; // Real reloads, not re-injected trials.
      sessionStorage.setItem('seeded', 'yes');
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    }, { 'finished/v1': finished, ...(legacy ? { [runsKey]: history } : {}), [progressKey]: progress });
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const radio = name => page.getByRole('radio', { name, exact: true });
    const body = page.getByTestId('phone-page-body');
    const next = page.getByTestId('phone-page-next').getByRole('button').or(button('View next part')).first();
    const back = page.getByTestId('phone-page-back');
    const settle = async () => {
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))));
      await page.waitForTimeout(small ? 110 : 200);
      if (await body.isVisible()) {
        const size = await body.evaluate(e => [e.scrollHeight - e.clientHeight, e.scrollWidth - e.clientWidth]);
        assert.ok(size.every(n => n <= 3), `${width}: scroll ${size}: ${(await body.innerText()).slice(0, 180)}`);
      }
    };
    // Learn now mounts the saved screen directly. A deep link without a
    // source still has a cover, whose Start is not the intro's own Start.
    const enter = async (step, cover) => {
      if (new URL(page.url()).searchParams.get('from') !== 'learn') await button(cover).tap();
      await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
      await settle();
    };
    const move = async locator => {
      if (!await locator.isVisible() || !await locator.isEnabled()) return false;
      await locator.tap(); await settle(); return true;
    };
    async function find(locator) {
      if (await locator.isVisible()) return;
      for (let i = 0; i < 16 && await move(back); i++) {}
      for (let i = 0; i < 16; i++) {
        if (await locator.isVisible()) return;
        if (!await move(next)) break;
      }
      assert.fail('Not reachable: ' + locator + ' on ' + (await page.locator('body').innerText()).slice(-400));
    }
    const tap = async locator => { await find(locator); await locator.tap(); await settle(); };
    const act = name => tap(button(name));
    const record = async () => {
      const image = page.getByRole('img', { name: /Right is positive. Each flag/ });
      await find(image);
      return image.getAttribute('aria-label');
    };
    const restore = async () => {
      const before = await draft();
      await page.reload(); await enter('missing-gate', 'Continue · Optional challenge');
      assert.deepEqual(await draft(), before);
    };
    const focus = async i => {
      await page.locator('[data-testid="learn-puck-' + i + '"][aria-pressed=true]').waitFor();
      await settle();
    };
    await page.goto(new URL(appPath('/learn'), origin).href);
    await page.getByRole('heading', { name: 'Mechanics and Materials', exact: true }).waitFor();
    await button('Find a topic').tap(); await button(/^Momentum and moments,/).tap();
    await focus(first);
    await page.getByTestId('learn-puck-' + target).tap(); await focus(target);
    assert.equal((await page.getByTestId('learn-puck-title-' + target).innerText()).trim(), 'Collisions');
    await button(legacy ? 'Play again' : 'Continue').tap();
    await page.waitForURL(u => u.pathname === appPath('/lesson/' + id));
    if (legacy) {
      await enter('intro', 'Start');
      assert.equal(await key(progressKey), JSON.stringify(progress));
      assert.equal(await key(runsKey), JSON.stringify(history));
      assert.equal(await key('finished/v1'), JSON.stringify(finished));
      assert.deepEqual(errors, []);
      console.log('PASS', width, 'old finish remains a replay with unchanged progress and run history');
      return;
    }
    await enter('release', 'Continue · Skill check');
    for (const value of ['0.80 kg', '−0.90 m s⁻¹', '1.20 kg']) await act(value);
    await act('Check'); await page.getByTestId('answer-feedback-panel').waitFor();
    await act('Next part'); await tap(radio('Zero')); await act('Check');
    await button('Continue').waitFor(); await act('Continue');
    const before = await state();
    assert.equal(before.index, 19); assert.equal(before.finished, false);
    assert.deepEqual(before.marks, oldEnd.marks); assert.deepEqual(before.outcomes, oldEnd.outcomes);
    await act('How the gate works'); await act('Last edge'); await act('Check the timing');
    await find(page.getByText(/−0.70 m\/s/).last());
    await act('Predict');
    const field = page.getByRole('textbox', { name: 'B’s velocity in metres per second' });
    const light = await record();
    assert.match(light, /48 millimetres.*After, sealed/);
    assert.doesNotMatch(light, /40 milliseconds|1\.2|after contact|left gate|right gate/i);
    assert.equal(await button('Why?').count(), 0);
    await find(field); assert.equal(await field.inputValue(), '');
    await field.fill('1.2 kg'); await act('Check');
    assert.equal((await draft()).attempts, 0); assert.equal(await field.inputValue(), '1.2 kg');
    await field.fill('0,60'); await act('Check');
    const verdict = page.getByTestId('answer-feedback-panel');
    await verdict.getByRole('heading', { name: 'Not quite', exact: true }).waitFor();
    assert.equal(await verdict.getByRole('button', { name: 'Try again', exact: true }).isVisible(), true);
    assert.match(await verdict.innerText(), /Which way does A leave/);
    const miss = await record();
    assert.match(miss, /sealed.*You predicted/); assert.doesNotMatch(miss, /40 milliseconds|1\.2/);
    await find(body.getByText(/^You tried /));
    assert.match(await body.innerText(), /0,60\u00a0m\/s/);
    await restore(); assert.equal(await record(), miss);
    await act('Try again'); await field.waitFor();
    assert.equal(await field.inputValue(), '0,60', 'retry returns directly to the retained entry');
    await field.fill('1.2'); await act('Check');
    await verdict.getByRole('heading', { name: 'Correct on retry', exact: true }).waitFor();
    assert.equal(await verdict.getByRole('button', { name: 'Compare totals', exact: true }).isVisible(), true);
    const open = await record(); assert.match(open, /After, right, 40 milliseconds/);
    await act('Compare totals'); await act('Why?'); await restore();
    await find(page.getByRole('math', { name: /48 millimetres divided by 40 milliseconds/ }));
    assert.match(await body.innerText(), /Check against the recording/);
    await act('Back to totals');
    await act('Back to record'); assert.match(await record(), /After, right, 40 milliseconds/);
    await act('Compare totals'); await act('Force check');
    await tap(radio('Force on A: Left')); await tap(radio('Force on B: Right'));
    await find(button('Check')); assert.ok(await button('Check').isDisabled());
    await tap(radio('Equal')); await act('Check'); await act('A second run');
    const trail = await record();
    assert.match(trail, /60 millimetres.*After, sealed/);
    assert.doesNotMatch(trail, /150 milliseconds|after contact|left gate|right gate/i);
    await find(field); assert.equal(await field.inputValue(), '');
    await field.fill('0,40'); await act('Change sign');
    assert.equal(await field.inputValue(), '−0,40');
    await act('Check'); assert.match(await record(), /After, left, 150 milliseconds.*A then B pass the left gate/);
    await act('Compare totals'); await act('One more check');
    await tap(radio('Change in B’s momentum: Right')); await act('Check');
    await find(page.getByText(/grows by 0\.21 m/).last());
    assert.equal(await key(runsKey), null); assert.equal(await key('finished/v1'), JSON.stringify(finished));
    assert.equal(await key('memory/v1'), null);
    await act('Finish');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.state?.finished, progressKey);
    await settle();
    const final = await state(), runs = JSON.parse(await key(runsKey));
    assert.equal(final.index, 20); assert.equal(runs.length, 1);
    assert.deepEqual(JSON.parse(await key('finished/v1')), [...finished, id]);
    for (const k of ['outcomes', 'wrong', 'marks']) assert.deepEqual(runs[0][k], before[k]);
    assert.doesNotMatch(JSON.stringify(runs), /missing-gate/);
    assert.doesNotMatch(await key('memory/v1'), /missing-gate/);
    assert.deepEqual(errors, []);
    console.log('PASS', width, 'Learn → release → demo → invalid → miss → reload → retry → Why → force pair → second run → finish');
  } finally { await context.close(); }
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await run(browser, width, height, true);
    await run(browser, width, height, false);
  }
} finally { await browser.close(); }
