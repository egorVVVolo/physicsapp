// Grading smoke for an Expo web export. Requires Node with built-in TS stripping and Playwright.
// node scripts/qa/late-lesson-grading.mjs http://127.0.0.1:8453
// Optional: PLAYWRIGHT_MODULE, PLAYWRIGHT_CHROMIUM, QA_WIDTH=320|390, QA_CASE=lesson-id, QA_DEBUG=1.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { trayTransfer } from '../../src/physics/projectile-lesson.ts';
import { boxesOf } from '../../src/session/build.ts';
import { itemsOf } from '../../src/session/logic.ts';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8453');
assert.ok(['http:', 'https:'].includes(origin.protocol) && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname),
  'Use a local export only: the tests seed disposable browser contexts.');
const targets = JSON.parse(await readFile(new URL('./late-lesson-fixtures.json', import.meta.url), 'utf8'));
const ready = course.levels.flatMap(level => level.lessons.filter(r => r.ready).map(r => r.id));
assert.deepEqual(new Set(Object.keys(targets)), new Set(ready), 'every ready lesson needs a late-screen fixture');

// Each variant deliberately takes a different grading path, including partial credit and manual self-marking.
const misses = new Set([
  'average-speed', 'position-graph', 'another-seat', 'one-clock', 'free-body',
  'f-ma', 'collisions', 'balance', 'viscosity', 'young',
]);
const layouts = [
  { width: 320, height: 568, colorScheme: 'dark', reducedMotion: 'reduce' },
  { width: 390, height: 844, colorScheme: 'light', reducedMotion: 'no-preference' },
].filter(p => !process.env.QA_WIDTH || p.width === Number(process.env.QA_WIDTH));
assert.ok(layouts.length, 'QA_WIDTH must be 320 or 390');
const entries = Object.entries(targets).filter(([id]) => !process.env.QA_CASE || id === process.env.QA_CASE);
assert.ok(entries.length, 'QA_CASE must be a lesson ID in the fixture');
const cases = layouts.flatMap(layout => entries.flatMap(([lessonId, fixture]) => {
  const screenId = typeof fixture === 'string' ? fixture : fixture.id;
  const lesson = lessons[lessonId];
  const index = itemsOf(lesson).findIndex(item => item.kind === 'screen' && item.screen.id === screenId);
  assert.ok(index > 0, 'target must be an existing later screen: ' + lessonId);
  const item = itemsOf(lesson)[index];
  return (misses.has(lessonId) ? [false, true] : [false]).map(miss => ({ layout, lesson, index, item, miss }));
}));

function gradeFor(got, available) {
  return { outcome: got === available ? 'independent' : got > 0 ? 'assisted' : 'revealed', marks: [got, available] };
}

async function setup(ctx, { lesson, index }) {
  await ctx.addInitScript(({ id, index, revision }) => {
    if (sessionStorage.lateGradeFixture) return;
    sessionStorage.lateGradeFixture = '1';
    localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
    localStorage.setItem('progress/v2/' + id, JSON.stringify({
      v: 2, lessonId: id, revision, updatedAt: 1,
      state: { index, outcomes: {}, marks: {}, wrong: {}, picks: {}, finished: false, activeMs: 100, lastAt: null },
    }));
  }, { id: lesson.id, index, revision: lesson.progressRevision });
}

function controls(page) {
  const named = (role, name) => page.getByRole(role, { name, exact: true });
  const button = name => named('button', name);
  return { button, click: (role, name) => named(role, name).click(),
    fill: (name, value) => named('textbox', name).fill(value) };
}

async function fillBuild(build, ui, miss) {
  if (build.choose) {
    await ui.click('radio', build.choose.options.find(x => x.correct).label);
    await ui.button('Check').click();
  }
  const slots = boxesOf(build.equation);
  const values = slots.map(name => build.boxes[name]);
  assert.ok(values.every(Boolean));
  if (miss) {
    const distractor = build.chips.find(chip => !values.includes(chip.id));
    if (distractor) values[0] = distractor.id;
    else {
      assert.ok(values.length > 1, 'cannot construct a distinct wrong build');
      [values[0], values[1]] = [values[1], values[0]];
    }
  }
  for (const id of values) await ui.click('button', build.chips.find(chip => chip.id === id).label);
  return slots.filter((name, i) => build.boxes[name] !== values[i]).length;
}

async function fillStandard(screen, ui, miss) {
  switch (screen.kind) {
    case 'build': return fillBuild(screen.build ?? screen, ui, miss);
    case 'choice': return ui.click('radio', screen.options.find(o => Boolean(o.correct) !== miss).label);
    case 'graphPick': return ui.click('radio', 'Graph ' + screen.graphs.find(g => Boolean(g.correct) !== miss).id);
    case 'spotError': {
      const i = screen.lines.findIndex(line => Boolean(line.wrong) !== miss);
      await ui.click('radio', 'Line ' + (i + 1) + ': ' + screen.lines[i].text);
      return;
    }
    case 'order': {
      const steps = [...screen.steps];
      if (miss) [steps[0], steps[1]] = [steps[1], steps[0]];
      for (const { text } of steps) await ui.click('button', text);
      return;
    }
    case 'sort':
      for (const [i, it] of screen.items.entries()) {
        await ui.click('button', it.label);
        const bin = screen.bins.find(b => (b.id === it.bin) !== (miss && i === 0));
        await ui.click('button', 'Put it in: ' + bin.label);
      }
      return;
    default: assert.fail('No grade driver for ' + screen.kind);
  }
}

async function assertUnmarked(page, lessonId) {
  const seeded = await page.evaluate(id => {
    const state = JSON.parse(localStorage.getItem('progress/v2/' + id)).state;
    return { outcomes: Object.keys(state.outcomes), marks: Object.keys(state.marks ?? {}) };
  }, lessonId);
  assert.deepEqual(seeded, { outcomes: [], marks: [] }, 'no credit may be persisted before grading');
}

async function gradeScreen(page, { lesson, item, miss }, setStage) {
  const { screen } = item;
  const ui = controls(page);
  const firstExamPart = screen.kind === 'examCard' ? screen.parts[0] : null;
  let key = screen.id;
  let next = 'Continue';
  let expected = { outcome: miss ? 'revealed' : 'independent', marks: undefined };
  let style = screen.kind;
  let check = 'Check';

  setStage('answer controls');
  if (lesson.id === 'one-clock' && key === 'tray-transfer') {
    // The real tray assessment uses two typed measurements, not the underlying written-response shell.
    style = 'paired measurement';
    check = 'Check both readings';
    // On a short phone, the diagram, inputs and Check action may be on different parts.
    async function revealPart(control) {
      const nextPart = page.getByTestId('phone-page-next').getByRole('button');
      for (let i=0; i<6; i++) {
        await control.or(nextPart).first().waitFor();
        if (await control.isVisible()) return;
        await nextPart.click();
      }
      assert.fail('Tray measurement control unreachable: ' + control);
    }
    for (const [name, value] of [
      ['Time to reach tray height', trayTransfer.landingTime],
      ['Horizontal distance at tray height', miss ? trayTransfer.range * 2 : trayTransfer.range],
    ]) {
      const input = page.getByRole('textbox', { name, exact: true });
      await revealPart(input);
      await input.fill(value.toPrecision(3));
    }
    await revealPart(ui.button(check));
    expected = gradeFor(miss ? 1 : 2, 2);
  } else if (screen.kind === 'response') {
    const answer = screen.answer;
    if ('criterion' in answer) {
      // This is self-assessment by design, not an automatic prose grader.
      style = 'manual self-mark';
      await ui.fill('Your explanation', miss ? 'I did not check which time is included.' : screen.why);
      await ui.button('Compare with mark point').click();
      check = miss ? 'I missed this point' : 'My explanation covers this';
    } else {
      style = 'numeric response';
      const value = miss ? answer.value + 10 * Math.max(1, answer.tolerance) : answer.value;
      await ui.fill('Value and unit', value + ' ' + answer.unit);
      check = 'Check answer';
    }
  } else if (firstExamPart) {
    key += '.' + firstExamPart.id;
    next = screen.parts.length > 1 ? 'Next part' : 'Continue';
    style = 'exam ' + firstExamPart.kind;
    const wrongSlots = await fillStandard(firstExamPart, ui, miss);
    const got = miss ? firstExamPart.kind === 'build' ? Math.max(0, firstExamPart.marks - wrongSlots) : 0 : firstExamPart.marks;
    expected = gradeFor(got, firstExamPart.marks);
  } else {
    await fillStandard(screen, ui, miss);
  }

  if (!expected.marks && item.phase === 'check' && lesson.edition === 'motion') {
    expected.marks = [miss ? 0 : 1, 1];
  }
  setStage('before check');
  await assertUnmarked(page, lesson.id);
  setStage('submit and get result');
  await ui.button(check).click();
  await ui.button(next).waitFor();
  setStage('persisted result');
  await page.waitForFunction(({ id, key }) =>
    Boolean(JSON.parse(localStorage.getItem('progress/v2/' + id))?.state.outcomes[key]),
  { id: lesson.id, key });
  const actual = await page.evaluate(({ id, key }) => {
    const { outcomes, marks } = JSON.parse(localStorage.getItem('progress/v2/' + id)).state;
    return { outcome: outcomes[key], marks: marks?.[key], graded: Object.keys(outcomes), marked: Object.keys(marks ?? {}) };
  }, { id: lesson.id, key });
  assert.equal(actual.outcome, expected.outcome);
  assert.deepEqual(actual.marks, expected.marks);
  assert.deepEqual(actual.graded, [key], 'no other question or later part should be recorded');
  assert.deepEqual(actual.marked, expected.marks ? [key] : [], 'no other question or later part should receive marks');
  return { style, ...expected };
}

async function run(browser, trial) {
  const { layout, lesson, item, miss } = trial;
  const log = { lesson: lesson.id, screen: item.screen.id, width: layout.width, miss };
  const ctx = await browser.newContext({
    viewport: { width: layout.width, height: layout.height },
    colorScheme: layout.colorScheme, reducedMotion: layout.reducedMotion,
  });
  let stage = 'opening lesson';
  try {
    await ctx.route('**/*', route => new URL(route.request().url()).origin === origin.origin
      ? route.continue() : route.abort());
    await setup(ctx, trial);
    const page = await ctx.newPage();
    page.setDefaultTimeout(7500);
    const errors = [];
    let opened = false;
    page.on('pageerror', error => {
      if (!opened && /Minified React error #418/.test(error.message)) return; // the existing root-shell recovery
      errors.push(error);
    });
    const response = await page.goto(new URL('/lesson/' + lesson.id, origin).href, { waitUntil: 'domcontentloaded' });
    assert.equal(response.status(), 200);
    await page.getByRole('button', { name: 'Close the lesson', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Skip the opening animation', exact: true }).waitFor({ state: 'hidden', timeout: 12000 });
    if (lesson.edition !== 'motion') await page.getByRole('button', { name: /^Continue ·/ }).click();
    opened = true;
    const result = await gradeScreen(page, trial, step => { stage = step; });
    assert.equal(errors.length, 0, 'unexpected page errors');
    return { ...log, ok: true, ...result };
  } catch (error) {
    // Locator messages often quote answers; omit them unless diagnosing a failed private run.
    if (process.env.QA_DEBUG === '1') console.error(log.lesson, log.screen, layout.width, miss, stage, error);
    return { ...log, ok: false, stage, error: error.name };
  } finally { await ctx.close(); }
}

const executablePath = process.env.PLAYWRIGHT_CHROMIUM;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const results = [];
let cursor = 0;
try {
  const workers = Math.min(3, cases.length);
  await Promise.all(Array.from({ length: workers }, async () => {
    for (let i; (i = cursor++) < cases.length;) {
      const result = await run(browser, cases[i]);
      results[i] = result;
      console.log(JSON.stringify(result));
    }
  }));
} finally { await browser.close(); }
const passed = results.filter(r => r.ok);
const success = passed.filter(r => !r.miss).length;
const rejected = passed.filter(r => r.miss).length;
console.log(`${passed.length}/${cases.length} late grading checks passed (${success} successful submissions, ${rejected} non-credit or partial paths)`);
if (passed.length !== cases.length) process.exitCode = 1;
