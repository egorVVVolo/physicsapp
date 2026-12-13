// Simulated storage errors in disposable local contexts. No real learner data.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { itemsOf, startState } = require('../../src/session/logic.ts');
const { readyRefs } = require('../../src/session/progress.ts');
const { emptyMemory, recordAnswers } = require('../../src/practice/memory.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const lesson = lessons['average-speed'];
const draft = 'progress/v2/average-speed', runs = 'runs/v1/average-speed';
const practiceKey = 'motion-workout/inspection', lessonKey = 'average-speed/build-the-method';
const seed = {
  'finished/v1': readyRefs.filter(x => x.levelId === 'motion' && x.r.id !== lesson.id).map(x => x.r.id),
  'levels-done/v1': ['forces'],
  'streak/v1': { days: ['2026-03-10'] },
  'memory/v1': recordAnswers(emptyMemory(), [
    { key: practiceKey, outcome: 'revealed' }, { key: lessonKey, outcome: 'independent' },
  ], [], '2026-03-10'),
  [draft]: { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
    state: { ...startState, index: itemsOf(lesson).length - 1, marks: { 'photo-speed-si': [1, 1] }, outcomes: { 'photo-speed-si': 'independent' } },
    updatedAt: 1793201400000 },
  [runs]: [{ at: 1676611110000, ms: 100, outcomes: {}, marks: {}, wrong: {} }],
};
const errors = [];
const button = (p, name) => p.getByRole('button', { name, exact: true }).filter({ visible: true });
const fail = (p, mode) => p.evaluate(mode => { window.deny = mode; }, mode);
const state = p => p.evaluate(keys => {
  const block = window.deny;
  window.deny = '';
  const out = Object.fromEntries(keys.map(k => [k, JSON.parse(localStorage.getItem(k))]));
  window.deny = block;
  return { ...out, checkpoint: sessionStorage.getItem('practice-tab/v1') };
}, Object.keys(seed));
async function start(browser, path, deny, large) {
  const context = await browser.newContext({ viewport: large ? { width: 390, height: 844 } : { width: 320, height: 568 },
    hasTouch: true, isMobile: true, colorScheme: large ? 'light' : 'dark', reducedMotion: 'reduce', timezoneId: 'Europe/Nicosia' });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  await page.clock.setFixedTime(new Date('2027-01-03T21:59:40Z'));
  await page.addInitScript(({ seed, deny }) => {
    if (!sessionStorage.seeded) {
      for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
      sessionStorage.seeded = 'yes';
    }
    window.deny = deny;
    for (const op of ['getItem', 'setItem']) {
      const original = Storage.prototype[op];
      Storage.prototype[op] = function (key, ...args) {
        if (this === localStorage && window.deny === op + ':' + key) throw Error('Test: storage unavailable');
        return original.call(this, key, ...args);
      };
    }
  }, { seed, deny });
  await page.goto(new URL(path, origin).href);
  return page;
}

async function finish(browser, practice, deny) {
  const p = await start(browser, practice ? '/practice/retry-motion' : '/lesson/average-speed', '', deny.startsWith('get'));
  try {
    if (practice) {
      await p.getByRole('textbox').last().fill('4 m/s');
      await button(p, 'Check answer').tap();
    }
    const finish = button(p, practice ? 'Continue' : 'Skip challenge');
    await finish.waitFor();
    await p.clock.setFixedTime(new Date('2027-01-03T22:00:15Z')); // crossed local midnight
    const before = await state(p);
    if (practice) assert.ok(before.checkpoint);
    await fail(p, deny);
    await finish.tap();
    const complete = p.getByText(practice ? '1 of 1 right first time' : 'Lesson complete', { exact: true });
    if (deny) {
      const issue = p.getByRole('heading', { name: "Couldn't save all progress" });
      await issue.or(complete).first().waitFor();
      assert.equal(await issue.count(), 1, 'No false success on ' + deny);
      assert.equal(await complete.count(), 0);
      const during = await state(p);
      if (deny.startsWith('get')) assert.deepEqual(during, before, 'failed preflight must not write');
      assert.deepEqual(during[draft], before[draft], 'unfinished lesson remains available');
      assert.equal(during.checkpoint, before.checkpoint);
      const retry = button(p, 'Try again');
      const box = await retry.boundingBox();
      assert.ok(box && box.y + box.height <= p.viewportSize().height);
      await p.clock.setFixedTime(new Date('2027-01-04T22:01:00Z')); // retry another day
      await fail(p, '');
      await retry.tap();
    }
    await complete.waitFor();
    const after = await state(p);
    assert.deepEqual(after['streak/v1'].days, ['2026-03-10', '2027-01-04'], 'one completion, on original finish day');
    assert.equal(after.checkpoint, null);
    const cards = after['memory/v1'].cards;
    assert.equal(cards[practice ? practiceKey : lessonKey].n, 2, 'one increment, even on retry');
    assert.equal(cards[practice ? practiceKey : lessonKey].seen, '2027-01-04');
    assert.deepEqual(cards[practice ? lessonKey : practiceKey], seed['memory/v1'].cards[practice ? lessonKey : practiceKey]);
    assert.deepEqual(after['finished/v1'], practice ? seed['finished/v1'] : seed['finished/v1'].concat(lesson.id));
    assert.deepEqual(after['levels-done/v1'], practice ? ['forces'] : ['forces', 'motion']);
    assert.deepEqual(after[runs][0], seed[runs][0]);
    assert.equal(after[runs].length, practice ? 1 : 2);
    assert.equal(after[draft].state.finished, !practice);
    console.log('PASS', practice ? 'Practice' : 'Lesson', deny || 'no failure', '→ retained history, checked once');
  } finally { await p.context().close(); }
}

async function twoWindows(browser) {
  const p = await start(browser, '/lesson/average-speed', '', true);
  try {
    const second = await p.context().newPage();
    second.on('pageerror', e => errors.push(e.message));
    second.setDefaultTimeout(7500);
    await second.goto(new URL('/practice/retry-motion', origin).href);
    await second.getByRole('textbox').last().fill('4 m/s');
    await button(second, 'Check answer').tap();
    await Promise.all([button(p, 'Skip challenge').tap(), button(second, 'Continue').tap()]);
    await Promise.all([
      p.getByText('Lesson complete', { exact: true }).waitFor(),
      second.getByText('1 of 1 right first time', { exact: true }).waitFor(),
    ]);
    const after = await state(p);
    for (const key of [practiceKey, lessonKey]) assert.equal(after['memory/v1'].cards[key].n, 2);
    assert.deepEqual(after['streak/v1'].days, ['2026-03-10', '2027-01-03']);
    assert.equal(after[runs].length, 2);
    // A later completion in another tab must not receive this rating.
    await second.evaluate(key => {
      const runs = JSON.parse(localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify([...runs, { ...runs.at(-1), at: runs.at(-1).at + 500 }]));
    }, runs);
    const next = p.getByTestId('phone-page-next').getByRole('button');
    const pageTo = async control => {
      for (let i = 0; i < 10; i++) {
        await p.waitForTimeout(120);
        if (await control.isVisible()) return;
        if (await next.isVisible()) await next.tap();
      }
      await control.waitFor();
    };
    const results = p.getByRole('button', { name: /^(View results|Continue)$/ });
    await pageTo(results);
    await results.tap();
    await p.getByRole('heading', { name: 'Your breakdown' }).waitFor();
    const right = p.getByRole('radio', { name: 'Just right' });
    await pageTo(right);
    await fail(p, 'setItem:' + runs);
    await right.tap();
    await p.getByText(/Couldn’t save your rating/).waitFor();
    await fail(p, '');
    await pageTo(right);
    await right.tap();
    await p.getByRole('radio', { name: 'Just right', checked: true }).waitFor();
    assert.deepEqual((await state(p))[runs].map(r => r.feel), [undefined, 'right', null]);
    await right.focus();
    await p.keyboard.press('ArrowRight');
    await p.getByRole('radio', { name: 'Too hard', checked: true }).waitFor();
    assert.deepEqual((await state(p))[runs].map(r => r.feel), [undefined, 'hard', null]);
    console.log('PASS concurrent Practice + Lesson in two tabs, rating retry applies to original run only');
  } finally { await p.context().close(); }
}

async function entry(browser, path) {
  const p = await start(browser, path, 'getItem:memory/v1');
  try {
    await p.getByRole('heading', { name: "Couldn't load progress" }).waitFor();
    await fail(p, '');
    await button(p, 'Try again').tap();
    if (path === '/revision-library') await button(p, 'More').tap();
    else if (path === '/review-details') await p.getByRole('button', { name: /^Start ·/ }).waitFor();
    else await p.getByRole('textbox').last().waitFor();
    assert.deepEqual((await state(p))['memory/v1'], seed['memory/v1']);
    console.log('PASS', path, 'blocked entry → retry');
  } finally { await p.context().close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
  try {
    await twoWindows(browser);
    for (const practice of [true, false]) {
      const keys = ['memory/v1', 'streak/v1', ...(practice ? [] : ['finished/v1', runs, 'levels-done/v1'])];
      for (const key of keys) for (const op of ['getItem:', 'setItem:']) await finish(browser, practice, op + key);
      if (!practice) await finish(browser, false, 'setItem:' + draft);
      await finish(browser, practice, '');
    }
    for (const path of ['/revision-library', '/review-details', '/practice/retry-motion']) await entry(browser, path);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
