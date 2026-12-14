// Local Expo web export; all progress belongs to fresh browser contexts, never to the learner.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
//   node scripts/qa/forces-contact-pair.mjs http://127.0.0.1:8671
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, runOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8671');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const id = 'normal-reaction', lesson = lessons[id], progressKey = 'progress/v2/' + id, runsKey = 'runs/v1/' + id;
const ready = course.levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));
const first = ready.indexOf('free-body'), target = ready.indexOf(id);
const prior = { ...startState, index: 18, activeMs: 120000, picks: { hook: 'unsure' }, wrong: { slowing: ['longer'] },
  outcomes: { 'at-rest': 'independent', slowing: 'assisted', calc: 'independent', reading: 'independent',
    'hook-again': 'independent', 'pair-sort': 'independent', 'down-slow': 'independent',
    'scales-sort': 'independent', 'free-fall': 'independent' } };
// A finished legacy pass ended at 19. Only a *new unfinished* pass should ever offer the extension there.
const oldEnd = { ...prior, index: 19, finished: true, marks: { 'passenger.a': [1, 1], 'passenger.b': [2, 2] },
  outcomes: { ...prior.outcomes, 'passenger.a': 'independent', 'passenger.b': 'independent' } };
const history = [runOf(lesson, oldEnd, 1704200000000)];
const tail = itemsOf(lesson).slice(-2);
assert.deepEqual(tail.map(x => x.screen?.id), ['passenger', 'contact-pair']);

async function run(browser, width, height, legacy) {
  const small = width === 320;
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: small ? 'dark' : 'light', reducedMotion: small ? 'reduce' : 'no-preference' });
  try {
    const page = await context.newPage(), errors = [];
    page.setDefaultTimeout(7500);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const key = k => page.evaluate(k => localStorage.getItem(k), k);
    const state = async () => JSON.parse(await key(progressKey)).state;
    const finished = ready.slice(0, target + Number(legacy));
    // Both fixtures predate the optional puzzle and the extra lift-log story step.
    const progress = { v: 2, lessonId: id,
      state: legacy ? oldEnd : prior, updatedAt: 1704200000000 };
    await page.addInitScript(seed => {
      if (sessionStorage.getItem('seeded')) return; // a real reload, not another fixture injection
      sessionStorage.setItem('seeded', 'yes');
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    }, { 'finished/v1': finished, ...(legacy ? { [runsKey]: history } : {}), [progressKey]: progress });
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const radio = name => page.getByRole('radio', { name, exact: true });
    const image = page.getByRole('img', { name: /Velocity changes uniformly/ });
    const next = page.getByTestId('phone-page-next').getByRole('button').or(button('View next part')).first();
    const back = page.getByTestId('phone-page-back');
    const settle = async () => {
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)))));
      await page.waitForTimeout(small ? 90 : 185);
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
      for (let i = 0; i < 12 && await move(back); i++) {}
      for (let i = 0; i < 12; i++) {
        if (await locator.isVisible()) return;
        if (!await move(next)) break;
      }
      assert.fail('Not reachable: ' + locator + ' on ' + (await page.locator('body').innerText()).slice(-400));
    }
    const tap = async locator => { await find(locator); await locator.tap(); await settle(); };
    const act = name => tap(button(name));
    const inspect = async () => {
      await find(image);
      const body = page.getByTestId('phone-page-body');
      assert.ok(await body.evaluate(e => e.scrollHeight <= e.clientHeight + 3), 'diagram is clipped or scrolls');
      const label = await image.getAttribute('aria-label');
      // Check actual rendered directions, not just the spoken copy. Native
      // scaleX leaks into the DOM even when the SVG transform looks correct.
      const directions = Array.from(label.matchAll(/, (west|east)\b/g), m => m[1]);
      const drawn = await image.locator('svg g > line + path').evaluateAll(heads =>
        heads.map(head => {
          const shaft = head.previousElementSibling;
          const tail = shaft.getPointAtLength(0).matrixTransform(shaft.getScreenCTM());
          const tip = head.getPointAtLength(0).matrixTransform(head.getScreenCTM());
          return tip.x < tail.x ? 'west' : 'east';
        }));
      assert.deepEqual(drawn, directions);
      assert.equal(await image.locator('svg [scaleX],svg [scalex]').count(), 0, 'native prop leaked onto SVG');
      return label;
    };
    const focus = async i => {
      await page.locator('[data-testid="learn-puck-' + i + '"][aria-pressed=true]').waitFor();
      await settle();
    };

    await page.goto(new URL('/learn', origin).href);
    await page.getByRole('heading', { name: 'Mechanics and Materials', exact: true }).waitFor();
    await button('Find a topic').tap();
    await button(/^Forces,/).tap();
    await focus(first);
    for (let i = first + 1; i <= target; i++) { await page.getByTestId('learn-puck-' + i).tap(); await focus(i); }
    assert.equal((await page.getByTestId('learn-puck-title-' + target).innerText()).replace(/\s+/g, ' '), 'The push from the floor');
    await button(legacy ? 'Play again' : 'Continue').tap();
    await page.waitForURL(u => u.pathname === '/lesson/' + id);
    if (legacy) {
      await enter('intro', 'Start');
      assert.equal(await key(progressKey), JSON.stringify(progress));
      assert.equal(await key(runsKey), JSON.stringify(history));
      assert.equal(await key('finished/v1'), JSON.stringify(finished));
      assert.deepEqual(errors, []);
      console.log('PASS', width, 'old finish remains a replay with unchanged progress and run history');
      return;
    }

    await enter('passenger', 'Continue · Skill check');
    await tap(radio('Downward')); await act('Check'); await act('Next part');
    for (const value of ['55 kg', '9.81 N kg⁻¹', '−1.0 m s⁻²']) await act(value);
    await act('Check'); await button('Continue').waitFor(); await act('Continue');
    const before = await state();
    assert.equal(before.index, itemsOf(lesson).length - 1); assert.equal(before.finished, false);
    assert.deepEqual(before.marks, oldEnd.marks);
    assert.deepEqual(before.outcomes, oldEnd.outcomes);
    await act('Try the parcel');
    const given = await inspect();
    assert.match(given, /East is positive.*minus 0\.60.*minus 2\.20/);
    assert.doesNotMatch(given, /newtons|friction|pushes|on parcel, west/i);
    assert.equal(await button('Why?').count(), 0);
    const field = page.getByRole('textbox', { name: 'Force size in newtons' });
    await find(field); await field.fill('2,0 N');
    const west = radio('Force on parcel: West');
    await find(west); await west.press('Space'); await settle();
    assert.equal(await west.getAttribute('aria-checked'), 'true');
    await act('Choose partner');
    await tap(radio('Partner on parcel')); await tap(radio('Partner direction: East'));
    assert.equal(await button('Why?').count(), 0);
    await act('Check both');
    const wrong = await inspect();
    assert.match(wrong, /Your diagram: On parcel, west; On parcel, east/i);
    assert.doesNotMatch(wrong, /newtons each|on tray, east/i);
    assert.equal((await state()).finished, false);
    const draft = (await state()).picks['contact-pair'];
    assert.ok(draft);
    await page.reload();
    await enter('contact-pair', 'Continue · Optional challenge');
    assert.equal((await state()).picks['contact-pair'], draft);
    assert.equal(await inspect(), wrong);
    await act('Why?');
    assert.match(await inspect(), /Tray on parcel, west; Parcel on tray, east.*2\.0 newtons each/i);
    await act('Back to answer');
    assert.equal(await inspect(), wrong);
    await act('Edit answer');
    await tap(radio('Partner on tray')); await act('Check both'); // direction retained
    assert.match(await inspect(), /Tray on parcel, west; Parcel on tray, east/i);
    await act('Try the suitcase');
    const fresh = await inspect();
    assert.match(fresh, /plus 3\.0.*plus 2\.5/);
    assert.doesNotMatch(fresh, /newtons|friction|on suitcase, west/i);
    await find(field); assert.equal(await field.inputValue(), ''); await field.fill('1.5');
    await tap(radio('Force on suitcase: West')); await act('Choose partner');
    await tap(radio('Partner on floor')); await tap(radio('Partner direction: East')); await act('Check both');
    assert.match(await inspect(), /Floor on suitcase, west; Suitcase on floor, east.*1\.5 newtons each/i);
    assert.equal(await key(runsKey), null);
    assert.equal(await key('finished/v1'), JSON.stringify(finished));
    assert.equal(await key('memory/v1'), null);
    await act('Finish challenge');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.state?.finished, progressKey);
    await settle();
    const final = await state(), runs = JSON.parse(await key(runsKey));
    assert.equal(final.index, itemsOf(lesson).length); assert.equal(runs.length, 1);
    assert.deepEqual(JSON.parse(await key('finished/v1')), [...finished, id]);
    for (const k of ['outcomes', 'wrong', 'marks']) assert.deepEqual(runs[0][k], before[k]);
    assert.doesNotMatch(JSON.stringify(runs), /contact-pair/);
    assert.doesNotMatch(await key('memory/v1'), /contact-pair/);
    assert.deepEqual(errors, []);
    console.log('PASS', width, 'Learn → passenger → wrong recipient → reload → Why → correction → suitcase → finish');
  } finally { await context.close(); }
}

const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await run(browser, width, height, true);
    await run(browser, width, height, false);
  }
} finally { await browser.close(); }
