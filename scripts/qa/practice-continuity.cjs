// Real old/new questions are answered by the UI. Only eligibility/exhaustion are fixtures.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const { mixedCases } = require('../../src/content/mixed/index.ts');
const { freshBank } = require('../../src/practice/fresh-bank.ts');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');
const { MIXED_KEY } = require('../../src/practice/mixed-storage.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const sections = course.levels.flatMap(level => level.lessons.filter(lesson => lesson.ready).map(lesson => lesson.id));
const draftIds = ['average-speed', 'distance-direction'];
const normalize = text => text.replace(/\s+/gu, ' ').trim();
const cases = [];

async function run(browser, width, scenario, exercise) {
  const narrow = width === 320;
  const page = await browser.newPage({ viewport: { width, height: narrow ? 568 : 844 }, isMobile: true, hasTouch: true,
    colorScheme: narrow ? 'dark' : 'light', reducedMotion: narrow ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(7500);
  const errors = [], controls = [];
  page.on('pageerror', err => errors.push(err.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  const visible = locator => locator.filter({ visible: true }).and(page.locator(':not([inert], [inert] *)'));
  const role = (role, name) => visible(page.getByRole(role, { name, exact: typeof name === 'string' }));
  const button = name => role('button', name);
  const tab = name => role('tab', name);
  const mix = visible(page.getByTestId('mixed-review-entry'));
  const read = () => page.evaluate(() => ({ ...localStorage }));
  const mixStage = async () => JSON.parse((await read())[MIXED_KEY]);
  async function press(target, label, aboveTab = true) {
    await target.waitFor();
    const shape = await target.evaluate((el, aboveTab) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      const hit = document.elementFromPoint(x + width / 2, y + height / 2);
      const bottom = aboveTab
        ? document.querySelector('[role=tablist]')?.getBoundingClientRect().top ?? innerHeight
        : innerHeight;
      return { x, y, width, height, bottom, viewportWidth: innerWidth, hit: !!hit && el.contains(hit) };
    }, aboveTab);
    assert.ok(shape.hit && shape.width >= 44 && shape.height >= 44 && shape.x >= -1
      && shape.x + shape.width <= shape.viewportWidth + 1 && shape.y >= 0
      && shape.y + shape.height <= shape.bottom + 1, `${label} ${JSON.stringify(shape)}`);
    controls.push({ label, ...shape });
    await page.touchscreen.tap(shape.x + shape.width / 2, shape.y + shape.height / 2);
  }
  async function shot(name) {
    if (process.env.QA_SHOTS) await page.screenshot({path: join(process.env.QA_SHOTS, `${width}-${scenario}-${name}.png`)});
  }
  async function atHub() {
    await page.waitForURL(u => u.pathname === '/revise');
    await role('heading', 'Practice').waitFor();
  }
  try {
    await page.addInitScript(({finished, exhausted}) => {
      if (sessionStorage.getItem('continuity-fixture')) return;
      sessionStorage.setItem('continuity-fixture', '1');
      localStorage.setItem('prefs/v1', JSON.stringify({mode: 'system', sound: false, haptics: false}));
      localStorage.setItem('finished/v1', JSON.stringify(finished));
      if (exhausted) localStorage.setItem(exhausted.key, exhausted.raw);
    }, {finished: scenario === 'pending' ? draftIds : sections,
      exhausted: scenario === 'exhaustion' ? {key: FRESH_KEY, raw: JSON.stringify({
        v: 1, active: null, history: [], seenFamilyIds: [...new Set(freshBank.map(item => item.familyId))],
      })} : null});
    await page.goto(origin.href);
    const results = await exercise({page, press, shot, atHub, button, tab, role, visible, mix, read, mixStage});
    assert.deepEqual(errors, []);
    cases.push({width, scenario, controls, ...results});
    console.log('PASS:', width, scenario, JSON.stringify(results));
  } catch (e) {
    console.error(width, scenario, page.url(), normalize(await page.locator('body').innerText()).slice(0, 1000), errors);
    await shot('failure');
    throw e;
  } finally { await page.close(); }
}

async function pending({page, press, shot, atHub, button, tab, visible, mix, read, mixStage}) {
  const fresh = button('Start 3 new questions');
  const resume = button('Resume Mixed review');
  const newQuestions = button(/^New questions(?:$|[.·])/u);
  const close = button('Close mixed review');
  const question = visible(page.getByTestId('mixed-question'));
  const retry = button('Retry');
  const quizBack = button('Back');
  await press(tab('Practice'), 'Home tab → Practice', false);
  await atHub();
  await fresh.waitFor();
  assert.equal((await read())[MIXED_KEY], undefined, 'No mix exists before opening');
  await press(mix, 'Original Mixed shortcut');
  await question.waitFor();
  assert.equal((await mixStage()).draft, null);
  await press(close, 'Close untouched peek', false);
  await atHub();
  await fresh.waitFor();
  assert.equal(await resume.count(), 0, 'An empty opened mix does not jump ahead of Fresh');
  await press(mix, 'Reopen untouched mix');
  const method = visible(page.getByTestId(/^mixed-.+-method$/));
  await method.waitFor();
  const lesson = (await method.getAttribute('data-testid')).slice(6, -7);
  const wrong = (mixedCases.find(item => item.lessonId === lesson).method.correct + 1) % 3;
  await press(visible(page.getByTestId('mixed-choice-' + wrong)), 'Select a real wrong choice', false);
  await press(button('Check'), 'Check the wrong choice', false);
  await retry.waitFor();
  const before = await read();
  assert.equal((await mixStage()).stage, 'hint');
  await press(close, 'Close with a saved hint', false);
  await atHub();
  await press(tab('Home'), 'Return to Home', false);
  await page.waitForURL(origin.href);
  await page.reload();
  await press(tab('Practice'), 'Home reload → Practice', false);
  await atHub();
  await resume.waitFor();
  assert.equal(await mix.count(), 1, 'No duplicate Mixed action on the hub');
  assert.equal(await fresh.count(), 0, 'An untouched Fresh offer must not be the primary action');
  assert.deepEqual(await read(), before, 'Just recommending resume is read only');
  await shot('resumed-priority');
  await press(resume, 'Resume saved mixed review');
  await retry.waitFor();
  assert.deepEqual(await read(), before, 'Same hint reopens without another answer');
  await shot('same-hint');
  await press(close, 'Close the same mix', false);
  await atHub();
  await press(newQuestions, 'Leave mixed review available and explicitly choose new questions');
  await atHub();
  await fresh.waitFor();
  assert.deepEqual(await read(), before, 'Simply choosing the Fresh surface does not reserve anything');
  await press(fresh, 'Explicit Start 3 new questions');
  await button('Finish now').waitFor();
  const concurrent = await read();
  assert.ok(JSON.parse(concurrent[FRESH_KEY]).active);
  assert.equal(concurrent[MIXED_KEY], before[MIXED_KEY]);
  await press(quizBack, 'Return with an active Fresh set', false);
  await atHub();
  await button('Continue practice').waitFor();
  assert.equal(await resume.count(), 0);
  assert.equal(await mix.count(), 1);
  await shot('active-fresh-first');
  await press(mix, 'Pending Mix stays reachable below active Fresh');
  await retry.waitFor();
  assert.deepEqual(await read(), concurrent, 'Returning to one mode cannot alter the other active work');
  await press(close, 'Close second unchanged resume', false);
  await atHub();
  await press(button('Continue practice'), 'Continue the same Fresh set');
  await button('Finish now').waitFor();
  assert.deepEqual(await read(), concurrent);
  return {oldPeek: 'pick', retainedStage: 'hint', activeFresh: true, bothStoresUnchangedOnRead: true};
}

async function exhaustion({page, press, shot, atHub, button, role, visible, mix, read, mixStage}) {
  await role('heading', 'Course complete').waitFor();
  const pre = await read();
  assert.equal(pre[MIXED_KEY], undefined);
  await shot('home');
  await press(button('Open practice'), 'Completed Home → Practice with Fresh exhausted');
  await atHub();
  assert.equal(await button('Start 3 new questions').count(), 0);
  await mix.waitFor();
  assert.deepEqual(await read(), pre, 'Home and Practice only recommend an available mix');
  await shot('mixed-primary');
  await press(mix, 'Open the available Mixed review');
  await visible(page.getByTestId('mixed-question')).waitFor();
  const post = await read();
  assert.equal((await mixStage()).stage, 'pick');
  assert.deepEqual({...post, [MIXED_KEY]: undefined}, {...pre, [MIXED_KEY]: undefined});
  return {completeEligibilityFixture: sections.length, finishedQuestionsExhaustionFixture: JSON.parse(pre[FRESH_KEY]).seenFamilyIds.length,
    destination: '/revise', openedActualStage: 'pick'};
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH});
  const failures = [];
  try {
    for (const width of [320, 390]) for (const [scenario, fn] of [['pending', pending], ['exhaustion', exhaustion]]) {
      try { await run(browser, width, scenario, fn); } catch (error) { failures.push(error); }
    }
  } finally { await browser.close(); }
  console.log(JSON.stringify({ cases, failures: failures.length }));
  if (failures.length) throw new AggregateError(failures, 'Practice continuity');
})().catch(err => { console.error(err); process.exitCode = 1; });
