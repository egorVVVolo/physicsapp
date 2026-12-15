// Run against a local Expo web export. All writes are in fresh, disposable browser contexts.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
//   node scripts/qa/micrometer-lab.mjs http://127.0.0.1:8585
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { questionIds } from '../../src/content/types.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8585');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const lesson = lessons.young;
const rows = course.levels.flatMap(level => level.lessons.filter(r => r.ready));
const position = rows.findIndex(r => r.id === lesson.id);
const finished = rows.slice(0, position).map(r => r.id);
const outcomes = Object.fromEntries([...lesson.story, ...lesson.skillCheck].flatMap(questionIds).map(k => [k, 'independent']));
outcomes['steel-wire.b'] = 'assisted';
const snapshot = {
  v: 2, lessonId: 'young', revision: lesson.progressRevision, updatedAt: Date.now(),
  state: { ...startState, index: itemsOf(lesson).length - 1, activeMs: 120300, outcomes,
    marks: { 'steel-wire.a': [2, 2], 'steel-wire.b': [1, 2] }, picks: { hook: 'half' }, wrong: { 'steel-wire.b': ['strain'] } },
};

async function run(browser, width, height, direct = false) {
  const context = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'light' : 'dark', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(4500);
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const btn = name => page.getByRole('button', { name, exact: true });
  const radio = name => page.getByRole('radio', { name, exact: true });
  const storage = () => page.evaluate(() => ({ ...localStorage }));
  const body = () => page.locator('body').innerText();
  const next = page.getByTestId('phone-page-next').getByRole('button');
  const step = async (target) => {
    for (let i = 0; i < 10 && !await target.isVisible(); i++) {
      if (await next.isVisible()) await next.tap();
      await page.waitForTimeout(140);
    }
    await target.tap();
  };
  const entry = btn('Try the micrometer lab');
  const view = async (tag, ms = 240) => {
    await page.waitForTimeout(ms);
    if (process.env.QA_SCREENSHOTS) await page.screenshot({path: process.env.QA_SCREENSHOTS + '/lab-' + width + '-' + tag + '.png'});
    if (tag === 'entry') return;
    assert.ok(!await next.isVisible(), 'needless page at ' + tag);
    const invalid = await page.evaluate(() => {
      const bad = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('document');
      for (const n of document.querySelectorAll('button,[role="button"],[role="radio"]')) {
        const {top, left, right, bottom, width, height} = n.getBoundingClientRect();
        if (!width || !height || getComputedStyle(n).visibility === 'hidden' || n.closest('[aria-hidden="true"]')) continue;
        if (top < -1 || left < -1 || right > innerWidth + 1 || bottom > innerHeight + 1 || height < 43.9 || width < 43.9) bad.push(n.innerText);
      }
      return bad;
    });
    assert.deepEqual(invalid, [], tag);
  };
  const gauge = async expected => {
    // Includes hydration of the direct, statically exported URL: an aria label alone doesn't prove a visible gauge.
    const element = page.locator('[aria-label*="Gauge reads"]');
    const box = await element.boundingBox();
    assert.ok(box.width >= 280 && box.height >= 120);
    const digits = element.locator('svg text');
    assert.equal((await digits.textContent()).replaceAll(' ', ' '), expected);
    assert.ok(await digits.evaluate(n => getComputedStyle(n.parentElement.parentElement).opacity === '1'));
    // Translation of the sliding jaw, as a fraction of the full drawing.
    const spindle = await element.locator('svg').nth(1).boundingBox();
    return (spindle.x - box.x) / box.width;
  };
  // Endpoints alone miss a jump on mount, a moving case and a flash of
  // the empty reading while the spindle is still touching the wire.
  const trace = () => page.evaluate(() => {
    window.samples = [];
    function sample() {
      const el = document.querySelector('[aria-label*="Gauge reads"]');
      if (el && getComputedStyle(el).visibility === 'visible' && !el.closest('[aria-hidden=true]')) {
        const box = el.getBoundingClientRect();
        const face = el.querySelectorAll('svg')[1].getBoundingClientRect();
        const digits = el.querySelector('svg text');
        window.samples.push({ y: box.y, x: (face.x - box.x) / box.width, label: digits.textContent.trim(),
          opacity: Number(getComputedStyle(digits.parentElement.parentElement).opacity) });
      }
      window.traceId = requestAnimationFrame(sample);
    }
    sample();
  });
  const verifyTravel = async (label, fraction) => {
    const frames = await page.evaluate(() => {
      cancelAnimationFrame(window.traceId);
      return window.samples;
    });
    const open = frames.filter(f => f.label.startsWith(label));
    const closing = frames.filter(f => !f.label.startsWith(label));
    assert.ok(open.length && closing.length);
    const shift = Math.max(...frames.map(f => f.y)) - Math.min(...frames.map(f => f.y));
    const offset = Math.max(...open.map(f => Math.abs(f.x - fraction)));
    const flash = closing.filter(f => f.x > 0.002 && f.opacity > 0.05).length;
    assert.ok(shift <= 1 && offset < 0.001 && !flash,
      JSON.stringify({ width, label, shift, offset, flash }));
  };
  const check = async answer => {
    await radio(answer).tap();
    await btn('Check').tap();
  };
  const why = async expected => {
    await btn('Why?').tap();
    const modal = page.getByTestId('answer-explanation');
    await modal.waitFor();
    assert.match(await modal.innerText(), expected);
    if (process.env.QA_SCREENSHOTS) await page.screenshot({path: process.env.QA_SCREENSHOTS + '/lab-' + width + '-why.png'});
    const scroll = await modal.evaluate(root => [...root.querySelectorAll('div')].some(n =>
      ['auto', 'scroll'].includes(getComputedStyle(n).overflowY) && n.scrollHeight > n.clientHeight + 1));
    assert.ok(!scroll, 'Why should fit at normal text size: ' + expected);
    await btn('Back to lab').tap();
    await modal.waitFor({state:'hidden'});
  };
  try {
    await page.addInitScript(({saved, done}) => {
      if (sessionStorage.getItem('lab-fixture')) return;
      sessionStorage.setItem('lab-fixture', '1');
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      if (saved) {
        localStorage['progress/v2/young'] = JSON.stringify(saved);
        localStorage['finished/v1'] = JSON.stringify(done);
      }
    }, { saved: direct ? null : snapshot, done: finished });
    await page.goto(new URL(direct ? '/lab/micrometer' : '/learn', origin).href);
    if (direct) {
      await btn('Close empty jaws').waitFor();
      await view('direct');
      await gauge('0.62 mm');
      // Deliberately exaggerate web type. The existing pager must keep controls reachable.
      await page.addStyleTag({ content: 'div[dir="auto"],input,h1{font-size:29px!important;line-height:39px!important}' });
      await page.waitForTimeout(220);
      for (const [label, isRadio] of [
        ['Close empty jaws'], ['0.60', true], ['Check'], ['Predict E'], ['Higher', true], ['Check'],
        ['Try gauge B'], ['Close empty jaws'], ['0.40', true], ['Check'], ['Predict E'], ['Lower', true],
        ['Check'], ['Review both tests'], ['Finish lab'],
      ]) {
        await step(isRadio ? radio(label) : btn(label));
        await page.waitForTimeout(120);
      }
      await page.waitForURL(/\/learn\?level=materials/);
      assert.ok(!(await storage())['runs/v1/young']);
      assert.deepEqual(errors, []);
      return;
    }
    await btn('Open course map').tap();
    await page.locator('[data-testid="learn-puck-' + position + '"][aria-pressed=true]').waitFor();
    await btn('Continue').tap();
    await page.getByTestId('lesson-step-young-steel-wire').waitFor();
    await step(btn('Continue'));
    await page.getByRole('heading', {name:'Lesson complete'}).waitFor();
    await btn('View results').tap();
    await page.getByText('Your breakdown', {exact:true}).waitFor();
    await view('entry');
    const recorded = await storage();
    const runs = JSON.parse(recorded['runs/v1/young']);
    assert.equal(runs.length, 1);
    assert.deepEqual(runs[0].marks['steel-wire.b'], [1, 2]);
    await trace();
    await step(entry);
    await btn('Close empty jaws').waitFor();
    await view('wire');
    assert.ok(Math.abs(await gauge('0.62 mm') - 0.15) < 0.001);
    await btn('Close empty jaws').tap();
    await view('zero', width === 320 ? 120 : 820);
    assert.ok(Math.abs(await gauge('0.02 mm')) < 0.001);
    await verifyTravel('0.62', 0.15);
    assert.ok(await btn('Check').isDisabled());
    await check('0.62');
    await view('retry');
    assert.match(await body(), /Repeats share/);
    await btn('Try again').tap();
    assert.ok(await btn('Check').isDisabled());
    assert.ok(await page.getByRole('radio', {name:/0.62/}).isDisabled());
    await check('0.60');
    await view('retry-ok');
    assert.match(await body(), /Correct on retry/);
    await why(/Averaging repeats/);
    await btn('Predict E').tap();
    await view('predict');
    assert.doesNotMatch(await body(), /GPa/);
    await check('Same');
    await view('same');
    assert.doesNotMatch(await body(), /GPa/);
    await btn('Try again').tap();
    await check('Lower');
    await view('shown');
    assert.match(await body(), /Answer shown/);
    assert.match(await body(), /187\s*GPa[\s\S]*200\s*GPa/);
    await why(/37.7\s*N\/mm/);
    await trace();
    await btn('Try gauge B').tap();
    await view('second');
    assert.ok(Math.abs(await gauge('0.38 mm') - 0.10) < 0.001);
    await btn('Close empty jaws').tap();
    await view('negative', width === 320 ? 120 : 820);
    assert.ok(Math.abs(await gauge('−0.02 mm')) < 0.001);
    await verifyTravel('0.38', 0.10);
    await radio('0.36').focus();
    await page.keyboard.press('End');
    assert.ok(await radio('0.40').isChecked());
    await btn('Check').tap();
    await view('correct-b');
    await why(/below zero/);
    await btn('Predict E').tap();
    await view('transfer');
    await check('Lower');
    await view('solved');
    assert.match(await body(), /77\s*GPa[\s\S]*69\s*GPa/);
    await why(/5.8\s*N\/mm/);
    assert.ok(!/Answer shown|on retry/i.test(await body()));
    await btn('Review both tests').tap();
    await view('review');
    await btn('Replay the lab').tap();
    await btn('Close empty jaws').waitFor();
    await gauge('0.62 mm');
    await btn('Close the lab').tap();
    await entry.waitFor();
    assert.deepEqual(await storage(), recorded);
    await entry.tap();
    await btn('Close empty jaws').tap();
    await check('0.60');
    await btn('Predict E').tap();
    await check('Higher');
    await btn('Try gauge B').tap();
    await btn('Close empty jaws').tap();
    await check('0.40');
    await btn('Predict E').tap();
    await check('Lower');
    await btn('Review both tests').tap();
    await btn('Finish lab').tap();
    await entry.waitFor();
    assert.deepEqual(await storage(), recorded);
    await entry.tap();
    await btn('Close empty jaws').tap();
    await page.goBack();
    await page.waitForURL(/\/lesson\/young/);
    await entry.waitFor();
    assert.deepEqual(await storage(), recorded);
    // The restored Frame may still be measuring. A mounted footer isn't
    // necessarily the action on the visible page.
    const forward = btn('Next lesson');
    for (let i=0; i<10; i++) {
      if (await forward.tap({ trial:true, timeout:350 }).then(() => true, () => false)) break;
      if (await next.isVisible()) await next.tap();
    }
    await forward.tap();
    await page.waitForURL(/\/lesson\/material-graphs/);
    assert.deepEqual(errors, []);
  } catch (error) {
    console.error(width, page.url(), await body(), errors);
    throw error;
  } finally { await context.close(); }
}

const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM});
try {
  await run(browser, 320, 568, true);
  await run(browser, 320, 568);
  await run(browser, 390, 844);
  console.log('Micrometer: large-type direct link, 320 + 390 Learn → Young, stable gauge travel, retry, reveal, Why, replay, back, unchanged runs and next lesson.');
} finally { await browser.close(); }
