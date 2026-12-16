// Run against a local Expo web build. Only disposable contexts receive fixtures.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { readyRefs } = require('../../src/session/progress.ts');
const { itemsOf } = require('../../src/session/logic.ts');
const { emptyMemory, recordAnswers } = require('../../src/practice/memory.ts');
const { bankOf } = require('../../src/practice/bank.ts');
const { freshBank } = require('../../src/practice/fresh-bank.ts');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const all = readyRefs.map(({ r }) => r.id);
function draft(id, index, updatedAt = Date.now()) {
  return { v: 2, lessonId: id, revision: lessons[id].progressRevision, updatedAt,
    state: { index, finished: false, outcomes: {}, picks: {}, wrong: {} } };
}

function reviewed(ids, day) {
  const answers = bankOf(ids).map(it => ({ key: it.key, outcome: 'independent' }));
  return recordAnswers(recordAnswers(emptyMemory(), answers, [], '2026-11-01'), answers, [], day);
}

async function run(browser, width, height, colorScheme, reducedMotion) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion, isMobile: true, hasTouch: true, timezoneId: 'Europe/Nicosia' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(12000);
  const btn = name => page.getByRole('button', { name, exact: true });
  const line = text => page.getByText(text, { exact: true });
  async function doubleOpen(label, expected) {
    // Both activations land before Router can hide Home. One close must always be enough.
    // JS click() bypasses an open modal. Require a real tap to be possible first,
    // including while the streak dialog is still animating out.
    await btn(label).tap({ trial: true });
    await btn(label).evaluate(el => { el.click(); el.click(); });
    await btn(expected).waitFor();
    await btn('Close the lesson').tap();
    if (label === 'Continue') await btn('Leave').tap();
    await page.waitForURL(origin.href);
    await fit('after double ' + label, btn(label));
  }
  const shot = async name => {
    if (process.env.QA_SHOTS) await page.screenshot({ path: process.env.QA_SHOTS + '/home-' + width + '-' + name + '.png' });
  };
  const fit = async (label, action) => {
    await action.waitFor();
    const bounds = await action.boundingBox();
    const nav = await page.getByRole('tablist').boundingBox();
    assert.ok(bounds && nav && bounds.y + bounds.height < nav.y && bounds.height >= 44, label);
    assert.ok(bounds.x >= 0 && bounds.x + bounds.width <= width, label);
    assert.deepEqual(await page.evaluate(() => Array.from(document.querySelectorAll('div'))
      .filter(e => e.clientHeight && /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight - e.clientHeight > 2)
      .map(e => e.innerText.slice(0, 80))), [], label);
    await action.tap({ trial: true });
  };
  async function seed(data) {
    await page.evaluate(items => {
      localStorage.clear();
      for (const [k, v] of Object.entries(items)) localStorage.setItem(k, JSON.stringify(v));
    }, data);
    await page.goto(origin.href);
    await btn('Skip the opening animation').waitFor({ state: 'hidden' });
  }
  try {
    await page.clock.setFixedTime(new Date('2026-12-11T13:00:00+02:00'));
    await page.goto(origin.href);
    await fit('first visit', btn('Skip to Home'));
    await btn('Skip to Home').tap();
    await line('Good afternoon').waitFor();
    await btn('Skip the opening animation').waitFor({ state: 'hidden' });
    await line('About ' + lessons['average-speed'].minutes + ' min').waitFor();
    await fit('new lesson', btn('Start'));
    await btn('Study streak: 0 days').tap();
    await line('Last 7 days').waitFor();
    await page.getByRole('img', { name: /^0 of 7 days.*Today: not counted/ }).waitFor();
    await btn('Got it').tap();
    await doubleOpen('Start', 'Cart B');
    await btn('Start').tap();
    await btn('Cart B').tap();
    if (reducedMotion !== 'reduce') await btn('Show result').tap();
    await line('Cart A arrives first').waitFor();
    await btn('Continue').tap();
    await btn('Show the speed changes').waitFor();
    await btn('Close the lesson').tap();
    await btn('Leave').tap();
    await line('Step 2 of ' + itemsOf(lessons['average-speed']).length).waitFor();
    await fit('after leaving', btn('Continue'));
    await shot('return');
    await doubleOpen('Continue', 'Show the speed changes');
    await btn('Continue').tap();
    await btn('Show the speed changes').waitFor();
    assert.equal(await btn('Cart B').count(), 0);
    assert.equal(await page.evaluate(() => localStorage.getItem('finished/v1') || localStorage.getItem('streak/v1')), null);

    await seed({
      'finished/v1': ['average-speed'], 'memory/v1': reviewed(['average-speed'], '2026-11-02'),
      'progress/v2/velocity-graph': draft('velocity-graph', 1),
      'progress/v2/distance-direction': draft('distance-direction', 2),
      'streak/v1': { days: ['2026-12-06'] },
    });
    await line(lessons['distance-direction'].title).waitFor();
    await btn('Study streak: 0 days').waitFor();
    await fit('overdue review, two drafts, long lesson title', btn('Continue'));
    assert.equal(await page.getByText(/Review first|Review today|Practise first|Review questions/i).count(), 0);
    await shot('draft');
    await btn('Continue').tap();
    await page.waitForURL(/\/lesson\/distance-direction/);
    await page.getByTestId('lesson-step-distance-direction-positive-axis').waitFor();

    const previous = draft('distance-direction', 2, 1000);
    const latest = draft('velocity-graph', 1, 2000);
    const replay = draft('average-speed', 2, 3000);
    await seed({ 'finished/v1': ['average-speed'],
      'progress/v2/distance-direction': previous, 'progress/v2/velocity-graph': latest,
      'progress/v2/average-speed': replay });
    // Stop early on the baseline, before the usual visibility timeout.
    await page.getByRole('heading', { name: /graph|displacement/i }).first().waitFor();
    assert.equal(await page.getByRole('heading', { name: lessons['velocity-graph'].title, exact: true }).count(),
      1, 'Home picks the newest unfinished save even if an earlier lesson and a newer replay exist');
    await fit('most recent draft', btn('Continue'));
    await btn('Continue').tap();
    await page.waitForURL(/\/lesson\/velocity-graph/);
    const resumed = itemsOf(lessons['velocity-graph'])[latest.state.index].screen.id;
    await page.getByTestId('lesson-step-velocity-graph-' + resumed).waitFor();
    for (const [id, packet] of [['distance-direction', previous], ['average-speed', replay]]) {
      assert.equal(await page.evaluate(id => localStorage.getItem('progress/v2/' + id), id), JSON.stringify(packet));
    }

    // Home takes the learner straight to the story. A shared link still has a separate cover.
    const motion = readyRefs.filter(x => x.levelId === 'motion').map(x => x.r.id);
    await seed({ 'finished/v1': motion });
    await line(lessons['free-body'].title).waitFor();
    await btn('Start').tap();
    await page.getByTestId('lesson-step-free-body-intro').waitFor();
    await btn('Close the lesson').tap();
    await btn('Start').waitFor();
    await page.waitForURL(origin.href);
    await page.goto(new URL('/lesson/free-body', origin).href);
    await page.getByTestId('lesson-cover-free-body').waitFor();
    assert.equal(await page.getByTestId('lesson-step-free-body-intro').count(), 0);
    await seed({ 'progress/v2/free-body': draft('free-body', 1) });
    await line('Chapter 1 of 3').waitFor();
    await btn('Continue').tap();
    await page.getByTestId('lesson-step-free-body-hook').waitFor();

    // The card is still earned during a replay. Its action must describe the
    // step the player will actually show, and Back must return to this card.
    for (const index of [0, 2]) {
      const data = { 'finished/v1': ['momentum'] };
      if (index) data['progress/v2/momentum'] = draft('momentum', index);
      await seed(data);
      const card = new URL('/notebook?card=momentum', origin).href;
      await page.goto(card);
      await page.getByRole('button', { name: /\. Momentum$/ }).tap();
      await btn(index ? 'Continue Momentum' : 'Replay Momentum').tap();
      await page.getByTestId(index ? 'lesson-step-momentum-first-p' : 'lesson-step-momentum-intro').waitFor();
      await btn('Close the lesson').tap();
      if (index) await btn('Leave').tap();
      await page.waitForURL(card);
      for (const [k,v] of Object.entries(data)) assert.equal(await page.evaluate(k => localStorage.getItem(k), k), JSON.stringify(v));
    }

    await seed({ 'finished/v1': all });
    await line('Course complete').waitFor();
    await fit('complete, set available', btn('Open practice'));
    await shot('complete');
    await btn('Open practice').tap();
    await page.waitForURL(/\/revise/);
    await btn('Start 3 new questions').waitFor();

    await seed({ 'finished/v1': all, [FRESH_KEY]: { v: 1, active: null, history: [], seenFamilyIds: freshBank.map(item => item.familyId) } });
    await line('Course complete').waitFor();
    await fit('complete, Fresh exhausted but Mixed available', btn('Open practice'));
    await btn('Open practice').tap();
    await page.waitForURL(/\/revise/);
    await btn('Mixed review').waitFor();
    await page.getByTestId('mixed-review-entry').tap();
    await page.getByTestId('mixed-question').waitFor();

    // Freeze the clock just before midnight while the route mounts. The real
    // timer should then notice the new date without a reload or tab switch.
    await page.clock.setFixedTime(new Date('2026-12-11T23:59:58+02:00'));
    await seed({ 'streak/v1': { days: ['2026-12-09', '2026-12-10'] } });
    await btn('Study streak: 2 days').tap();
    await page.getByRole('img', { name: /^2 of 7 days.*Today: not counted/ }).waitFor();
    await page.clock.setFixedTime(new Date('2026-12-12T00:00:01+02:00'));
    await line('0-day streak').waitFor();
    await shot('streak');
    await btn('Got it').tap();
    await btn('Study streak: 0 days').waitFor();
    assert.deepEqual(errors, []);
    console.log('PASS', width, height, colorScheme, 'Home → real saved lesson → resume, overdue drafts, complete with Fresh or Mixed, local midnight');
  } catch (err) {
    console.error(page.url(), (await page.locator('body').innerText()).slice(0, 700));
    throw err;
  } finally {
    await context.close();
  }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await run(browser, 320, 568, 'dark', 'reduce');
    await run(browser, 390, 844, 'light', 'no-preference');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
