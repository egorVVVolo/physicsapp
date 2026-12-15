// Local, isolated historical profiles. Use a real missed question from each new lesson,
// then let Me open, leave and resume its own Practice set without rewriting the mark.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { questionIds } = require('../../src/content/types.ts');
const { readyRefs } = require('../../src/session/progress.ts');
const { trails } = require('../../src/me/skillTrail.ts');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');
const { freshItems, FRESH_COURSE_ID } = require('../../src/practice/fresh-bank.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8098');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const finished = readyRefs.map(({ r }) => r.id);

function completedRun(id, miss) {
  const marks = {}, outcomes = { [miss]: 'assisted' };
  for (const screen of lessons[id].skillCheck) for (const key of questionIds(screen)) {
    const max = screen.kind === 'examCard' ? screen.parts.find(part => key === screen.id + '.' + part.id).marks : 1;
    marks[key] = [key === miss ? max - 1 : max, max];
    outcomes[key] = key === miss ? 'assisted' : 'independent';
  }
  return { at: Date.now() - 60000, ms: 46000, prediction: null, wrong: {}, feel: null, marks, outcomes };
}

async function example(browser, topic, row, width) {
  const compact = width === 320;
  const page = await browser.newPage({ viewport: { width, height: compact ? 568 : 844 },
    hasTouch: true, isMobile: true, colorScheme: compact ? 'dark' : 'light',
    reducedMotion: compact ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const active = page.locator(':not([inert], [inert] *)');
  const byId = id => page.getByTestId(id).and(active);
  const button = name => page.getByRole('button', { name, exact: true }).and(active);
  const lesson = row.lesson;
  const key = 'runs/v1/' + lesson;
  const read = k => page.evaluate(k => JSON.parse(localStorage.getItem(k)), k);
  const mark = [completedRun(lesson, row.keys.at(compact ? 0 : -1).split('/')[1])];
  const next = byId('me-next');
  const seed = { [key]: mark, 'finished/v1': finished, 'profile/v1': { onboarded: true, exam: null },
    'prefs/v1': { mode: 'system', sound: false, haptics: false } };
  const expected = freshItems({ courseId: FRESH_COURSE_ID, skillId: lesson, lessonId: lesson,
    registeredFinished: new Set(finished), seenFamilyIds: [] });
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  const checkMe = async () => {
    await next.waitFor();
    await settle();
    // The opening animation and type measurements can replace the full CTA with a compact one.
    await next.tap({ trial: true });
    const box = await next.boundingBox();
    const nav = await page.getByRole('tab', { name: 'Me', exact: true }).and(active).boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44 && box.y + box.height <= nav.y + 1, JSON.stringify(box));
    assert.ok(await byId('me-results').evaluate(el =>
      el.scrollWidth <= el.clientWidth + 2 && el.scrollHeight <= el.clientHeight + 2), 'Unexpected Me scroll');
  };
  const photo = async (label) => {
    if (process.env.FRESH_ME_SHOTS) {
      await page.screenshot({ path: process.env.FRESH_ME_SHOTS + '/' + width + '-' + lesson + '-' + label + '.png' });
    }
  };
  try {
    await page.addInitScript(seed => {
      if (sessionStorage.getItem('fresh-me')) return;
      sessionStorage.setItem('fresh-me', '1');
      for (const [k,v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
    }, seed);
    await page.goto(new URL('/me', origin).href);
    await button('Settings').waitFor();
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
    await byId('me-topic-label-' + topic).tap();
    await page.getByText('Lesson results', { exact: true }).and(active).waitFor();
    await checkMe();
    assert.match(await next.innerText(), /^Try 3 new questions|^Practise /);
    await photo('overview');
    const detail = byId('me-result-' + lesson);
    for (let i = 0; i < 5 && !await detail.isVisible(); i++) {
      if (await byId('me-result-more').isVisible()) await byId('me-result-more').tap();
      else await button('Next page').tap();
    }
    await detail.tap();
    await page.getByText('Last completed attempt', { exact: true }).and(active).waitFor();
    await checkMe();
    await photo('detail');
    const returnUrl = page.url();
    await next.tap();
    await page.waitForURL(/sessionId=/);
    await button('Finish now').waitFor();
    await settle();
    const draft = await read(FRESH_KEY);
    assert.equal(draft.active.skillId, lesson);
    assert.equal(draft.active.lessonId, lesson);
    assert.equal(draft.active.itemIds.length, 3);
    assert.deepEqual(draft.active.itemIds, expected.map(it => it.id));
    assert.deepEqual(draft.seenFamilyIds, [expected[0].familyId]);
    await photo('question');
    await button('Back').tap();
    await checkMe();
    assert.equal(page.url(), returnUrl);
    assert.equal(await next.innerText(), 'Continue practice');
    await next.tap();
    await page.waitForURL(u => u.searchParams.get('sessionId') === draft.active.sessionId);
    await button('Finish now').waitFor();
    assert.deepEqual(await read(FRESH_KEY), draft, 'Reopening Me must not expose another question.');
    assert.deepEqual(await read(key), mark);
    assert.deepEqual(await read('finished/v1'), finished);
    assert.deepEqual(errors, []);
    console.log('PASS', width, lesson);
  } catch (error) {
    await photo('failure');
    console.error('FAIL', width, lesson, page.url());
    throw error;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    for (const width of [320, 390]) for (const [topic, rows] of Object.entries(trails)) {
      if (topic === 'motion') continue;
      for (const row of rows) await example(browser, topic, row, width);
    }
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
