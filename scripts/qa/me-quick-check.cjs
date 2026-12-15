// Replay one supported final miss from each topic in a disposable local profile.
// The app itself opens the example, handles both answers and returns to the same result.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { verdictCopy } = require('../../src/ui/verdict-copy.ts');
const { lessons } = require('../../src/content/lessons.ts');
const { questionIds } = require('../../src/content/types.ts');
const { readyRefs } = require('../../src/session/progress.ts');
const { checkForPart } = require('../../src/me/quickChecks.ts');
const origin = new URL(process.argv[2] || process.env.ORIGIN || 'http://127.0.0.1:8964');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const rows = [
  ['motion', 'another-seat', 'camera-speed'],
  ['forces', 'free-body', 'ladder-card.a'],
  ['momentum-moments', 'momentum', 'rebound.a'],
  ['energy', 'work', 'stairs.b'],
  ['fluids', 'density-upthrust', 'ice.b'],
  ['materials', 'hooke', 'side-by-side.b'],
];
function run(id, miss) {
  const keys = lessons[id].skillCheck.flatMap(questionIds);
  const marks = Object.fromEntries(lessons[id].skillCheck.flatMap(screen => questionIds(screen).map(key => {
    const max = screen.kind === 'examCard' ? screen.parts.find(part => screen.id + '.' + part.id === key).marks : 1;
    return [key, [key === miss ? max - 1 : max, max]];
  })));
  return { at: Date.now() - 60000, ms: 46000, prediction: null, wrong: {}, feel: null, marks,
    outcomes: Object.fromEntries(keys.map(key => [key, key === miss ? 'assisted' : 'independent'])) };
}

async function sweep(browser, width, height, colorScheme, reducedMotion) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, colorScheme, reducedMotion });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const active = page.locator(':not([inert], [inert] *)');
  const id = name => page.getByTestId(name).and(active);
  const button = name => page.getByRole('button', { name, exact: true }).and(active);
  const text = word => page.getByText(word, { exact: true }).and(active);
  const choices = page.getByRole('radio').and(active);
  const profile = () => page.evaluate(() => Object.fromEntries(Object.entries(localStorage)
    .filter(([k]) => /^(runs|finished|progress|memory|streak)\//.test(k))));
  const wait = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  const shot = async tag => {
    if (process.env.QUICK_SHOTS) await page.screenshot({ path: process.env.QUICK_SHOTS + '/' + width + '-' + tag + '.png' });
  };
  async function checkLayout(name) {
    await wait();
    const flags = await page.evaluate(() => {
      const current = el => !el.closest('[inert], [aria-hidden=true]') && el.getBoundingClientRect().height > 0;
      const spills = [...document.querySelectorAll('[data-testid=me-results], [data-testid=phone-page-body]')]
        .filter(current).filter(el => el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2);
      const short = [...document.querySelectorAll('[data-testid=me-next], [role=radio]')].filter(current)
        .filter(el => el.getBoundingClientRect().height < 44 || el.getBoundingClientRect().bottom > innerHeight + 1);
      return [...spills,...short].map(el => el.innerText);
    });
    assert.deepEqual(flags, [], name);
  }
  try {
    const seed = Object.fromEntries(rows.map(([, lesson, q]) => ['runs/v1/' + lesson, [run(lesson, q)]]));
    seed['finished/v1'] = readyRefs.map(({ r }) => r.id);
    seed['profile/v1'] = { onboarded: true, exam: null };
    seed['prefs/v1'] = { mode: 'system', sound: false, haptics: false };
    await page.addInitScript(seed => {
      if (sessionStorage.getItem('quick-check-seed')) return;
      sessionStorage.setItem('quick-check-seed', '1');
      for (const [k,v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    }, seed);
    await page.goto(new URL('/me', origin).href);
    await button('Settings').waitFor();
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
    const before = await profile();
    for (const [topic, lesson, q] of rows) {
      const check = checkForPart(lesson + '/' + q);
      await id('me-topic-label-' + topic).tap();
      await text('Lesson results').waitFor();
      await id('me-next').waitFor();
      assert.equal(await id('me-next').innerText(), check.action);
      await checkLayout(topic + ' overview');
      const detail = id('me-result-' + lesson);
      while (!await detail.isVisible()) {
        if (await id('me-result-more').isVisible()) await id('me-result-more').tap();
        else await button('Next page').tap();
      }
      await detail.tap();
      await text('Last completed attempt').waitFor();
      await checkLayout(lesson + ' detail');
      assert.equal(await id('me-next').innerText(), check.action);
      const url = page.url();
      await shot(lesson + '-detail');
      await id('me-next').tap();
      await page.waitForURL(u => u.pathname === '/quick-check' && u.searchParams.get('item') === check.id);
      await choices.first().waitFor();
      await checkLayout(lesson + ' question');
      if (width >= 390) assert.ok(await id('quick-check-givens').isVisible(), lesson + ' missing givens');
      assert.equal(await id('quick-check-worked').count(), 0, 'no premature solution');
      await shot(lesson + '-question');
      assert.equal(await button('Check').isDisabled(), true);
      const wrong = (check.correct + 1) % 3;
      await choices.nth(wrong).tap();
      // Two activations delivered in one turn must count as one check.
      await button('Check').evaluate(el => { el.click(); el.click(); });
      await button('Try again').waitFor();
      await checkLayout(lesson + ' first miss');
      await text(check.hint).waitFor();
      assert.equal(await id('quick-check-worked').count(), 0, 'a hint is not a reveal');
      assert.equal(await button('Why?').count(), 0);
      await button('Try again').tap();
      await choices.first().waitFor();
      assert.equal(await id('quick-check-worked').count(), 0, 'retry the original drawing');
      await checkLayout(lesson + ' retry');
      assert.equal(await choices.nth(wrong).isDisabled(), true);
      const againWrong = topic === 'forces';
      await choices.nth(againWrong ? (check.correct + 2) % 3 : check.correct).tap();
      await button('Check').tap();
      await button('Why?').waitFor();
      await text(againWrong ? 'Not quite' : 'Correct on retry').waitFor();
      await checkLayout(lesson + ' second answer');
      const copy = verdictCopy({ why: check.why }, 'settled');
      await text(copy.summary).waitFor();
      assert.equal(await text(check.hint).count(), 0);
      await shot(lesson + '-answer');
      await button('Why?').tap();
      await button('Back to answer').waitFor();
      await text(copy.detail).waitFor();
      await id('answer-explanation').getByTestId('quick-check-worked').waitFor();
      await shot(lesson + '-why');
      await button('Back to answer').tap();
      await button('Back to results').tap();
      await text('Last completed attempt').waitFor();
      await id('me-next').waitFor();
      await wait();
      assert.equal(page.url(), url, 'restored lesson and topic');
      assert.deepEqual(await profile(), before, 'practice did not write lesson, Memory or streak data');
      await id('me-topic-back').tap();
      await text('Lesson results').waitFor();
      if (await button('Back to lesson results').isVisible()) await id('me-topic-back').tap();
      await button('Close level').tap();
      await button('Settings').waitFor();
      await id('me-topic-label-' + topic).waitFor();
      console.log('PASS', width, lesson, 'Me → result → retry → Why? → same result');
    }
    await page.goto(new URL('/quick-check?item=not-a-real-item', origin).href);
    await button('Back to Me').waitFor();
    assert.equal(await choices.count(), 0);
    assert.deepEqual(errors, []);
  } catch (e) {
    await shot('failure');
    console.error(await page.locator('body').innerText(), errors, page.url());
    throw e;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await sweep(browser, 320, 568, 'dark', 'reduce');
    await sweep(browser, 390, 844, 'light', 'no-preference');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
