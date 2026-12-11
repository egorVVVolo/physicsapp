// Device-sized Expo web export. All storage belongs to disposable browser contexts.
// Starts from the app's public routes; clicks must work without Playwright scrolling.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const widths = [
  [320, 568],
  [375, 667],
  [390, 844],
];

async function fit(page, label) {
  await page.waitForTimeout(100);
  const overflow = await page.evaluate(() => {
    const problems = [];
    for (const el of document.querySelectorAll('div')) {
      const r = el.getBoundingClientRect();
      if (!el.clientHeight || !el.clientWidth || r.top >= innerHeight || r.bottom <= 0 || r.right <= 0 || r.left >= innerWidth)
        continue;
      if (el.closest('[aria-hidden=true]')) continue;
      const style = getComputedStyle(el);
      const vertical = el.scrollHeight - el.clientHeight;
      if (vertical > 2 && ['scroll', 'auto'].includes(style.overflowY)) problems.push([vertical, el.textContent.slice(0, 40)]);
    }
    if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('horizontal page overflow');
    return problems;
  });
  assert.deepEqual(overflow, [], label);
}
async function tap(page, role, name) {
  const b = page
    .getByRole(role, { name, exact: typeof name === 'string' })
    .filter({ visible: true })
    .last();
  await b.waitFor();
  const r = await b.boundingBox(),
    v = page.viewportSize();
  assert.ok(r && r.x >= -1 && r.y >= -1 && r.x + r.width <= v.width + 1 && r.y + r.height <= v.height + 1, 'on-screen ' + name);
  await b.click();
}
async function run(browser, wh, seed, fixture) {
  const [width, height] = wh;
  const ctx = await browser.newContext({
    viewport: { width, height },
    reducedMotion: 'reduce',
    colorScheme: width === 320 ? 'dark' : 'light',
  });
  try {
    const page = await ctx.newPage(),
      errors = [];
    page.on('pageerror', (e) => {
      errors.push(page.url() + ': ' + e.message);
      console.warn(page.url(), e.message);
    });
    if (seed)
      await page.addInitScript((data) => {
        if (sessionStorage.getItem('phone-surface-fixture')) return;
        sessionStorage.setItem('phone-surface-fixture', '1');
        localStorage.setItem('finished/v1', JSON.stringify(data.done));
        localStorage.setItem('memory/v1', JSON.stringify(data.memory));
      }, fixture);
    const open = async (path, ready) => {
      await page.goto(new URL(path, origin).href);
      if (ready) await page.getByText(ready, { exact: true }).filter({ visible: true }).first().waitFor();
      await page.getByRole('button', { name: 'Skip the opening animation' }).waitFor({ state: 'hidden', timeout: 12000 });
      await fit(page, `${width} ${seed ? 'populated' : 'fresh'} ${path}`);
    };
    await open('/', seed ? undefined : 'Average speed');
    const immediate = page.getByRole('button', { name: /^(Start|Continue|Open practice|Open course map)$/ }).filter({visible:true});
    await immediate.waitFor();
    assert.equal(await immediate.count(), 1, 'Home gives one next action even when review is due');
    assert.equal(await page.getByRole('button', { name: /Review (questions|first)|Practise first/i }).count(), 0);
    await fit(page, `${width} Home next action`);
    await open('/learn', 'Open course map');
    await tap(page, 'button', 'Find a topic');
    await page.getByRole('heading', { name: 'Topics' }).waitFor();
    await fit(page, 'Compact topic index');
    await open('/upcoming-units', 'Waves and Electricity'); // Old direct links remain valid.
    await open('/revise', 'Review past work');
    await tap(page, 'button', 'Review past work');
    await tap(page, 'button', 'More');
    await page.getByText('Practise a level', { exact: true }).waitFor();
    await fit(page, 'Practice library');
    if (seed) {
      await tap(page, 'button', /^Practise a level/);
      await page.getByText('Six questions from the lessons you have finished.', { exact: true }).waitFor();
      const last = page.getByRole('button', { name: 'Close', exact: true }).filter({ visible: true }).last();
      const r = await last.boundingBox();
      assert.ok(r && r.y + r.height <= height);
      await last.click();
      await open('/review-details', 'Review details');
    }
    await open('/me', 'Me');
    const cols = page.getByRole('button', { name: /of \d+ lessons done/ });
    await cols.first().waitFor();
    assert.equal(await cols.count(), 6);
    for (const el of await cols.all()) {
      const r = await el.boundingBox();
      assert.ok(r.width >= 43.99 && r.height >= 44 && r.x >= 0 && r.x + r.width <= width + 0.01, JSON.stringify(r));
    }
    await fit(page, 'Me columns, loaded');
    await tap(page, 'button', /^Motion, /);
    await page.getByText('Skill checks', { exact: true }).waitFor();
    await fit(page, 'Level focus');
    await tap(page, 'button', /^Skill checks/);
    await page.getByRole('button', { name: /^Find average speed,/ }).waitFor();
    await fit(page, 'Skill index');
    if (await page.getByRole('button', { name: 'Next page', exact: true }).isVisible()) {
      await tap(page, 'button', 'Next page');
      await fit(page, 'Skill index page two');
    }
    await open('/me-detail?section=record&level=motion', 'Your answer record');
    await open('/me-detail?section=lessons&level=motion', 'Lessons');
    await tap(page, 'button', 'Next page');
    await fit(page, 'Lessons directory page two');
    await open('/me-detail?section=focus&level=materials', 'Skill checks');
    await open('/me-detail?section=activity', 'Your activity');
    if (seed) {
      await tap(page, 'button', /^Worth a look/);
      await fit(page, 'Worth a look');
    }
    await open('/notebook', seed ? 'Contents' : 'Go to Learn');
    if (seed) {
      await tap(page, 'button', 'Next page');
      await fit(page, 'Notebook second card');
      const flip = page.getByRole('button', { name: /\. Distance and displacement/i }).first();
      if (await flip.count()) await flip.click();
      await tap(page, 'button', 'Contents');
      await page.getByRole('heading', { name: 'Contents' }).waitFor();
      await fit(page, 'Notebook contents');
      await tap(page, 'button', 'Next page');
      const names = await page.getByRole('button').filter({ visible: true }).allTextContents();
      const name = names.find((n) => n.trim() && !/page/i.test(n));
      assert.ok(name, 'notebook index has an entry');
      await tap(page, 'button', name);
      await page.waitForURL(/\/notebook\?card=/);
      await fit(page, 'Jump to notebook card');
    }
    await open('/welcome', 'Physics you can move.');
    await open('/onboarding/exam', 'Not sure yet');
    if (!seed) await open('/practice/review', 'Nothing to practise here yet');
    assert.deepEqual(errors, []);
    console.log(
      `PASS ${width}×${height} ${seed ? 'populated' : 'fresh'} — public tabs, progress, notebook, secondary leaves and onboarding`,
    );
  } finally {
    await ctx.close();
  }
}
// A seeded, fully completed course covers the longest text, both sides of each
// notebook card and every progress directory. No learner storage is accessed.
async function fullCourse(browser, course, lessons) {
  const ids = course.levels.flatMap((l) => l.lessons.filter((r) => r.ready && lessons[r.id]).map((r) => r.id));
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  try {
    const page = await ctx.newPage(),
      errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((ids) => localStorage.setItem('finished/v1', JSON.stringify(ids)), ids);
    await page.goto(new URL('/notebook', origin).href);
    await page.getByRole('button', { name: 'Contents', exact: true }).waitFor();
    for (let i = 0; i < ids.length; i++) {
      const l = lessons[ids[i]];
      await tap(page, 'button', l.card.formula + '. ' + l.title);
      const replay = page.getByRole('button', { name: 'Replay ' + l.title, exact: true });
      await replay.waitFor();
      const bounds = await replay.boundingBox();
      assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 568, l.id + ': readable card back');
      await fit(page, 'Notebook card: ' + l.id);
      if (i + 1 < ids.length) await tap(page, 'button', 'Next page');
    }
    let leaves = 0;
    for (const level of course.levels)
      for (const part of ['focus', 'skills', 'record', 'lessons']) {
        const heading = { focus: 'Your next move', skills: 'Skill checks', record: 'Your answer record', lessons: 'Lessons' }[part];
        await page.goto(new URL('/me-detail?level=' + level.id + '&section=' + part, origin).href);
        await page.getByRole('heading', { name: heading, exact: true }).waitFor();
        await fit(page, level.id + '/' + part);
        leaves++;
        const next = page.getByRole('button', { name: 'Next page', exact: true });
        while ((await next.count()) && (await next.isEnabled())) {
          await tap(page, 'button', 'Next page');
          await fit(page, level.id + '/' + part);
          leaves++;
        }
      }
    assert.deepEqual(errors, []);
    console.log(`PASS ${ids.length} two-sided cards and ${leaves} progress leaves at 320×568`);
  } finally {
    await ctx.close();
  }
}

(async () => {
  const { course } = await import('../../src/content/course.ts');
  const { bankOf } = await import('../../src/practice/bank.ts');
  const { lessons } = await import('../../src/content/lessons.ts');
  const done = course.levels[0].lessons.map((r) => r.id).slice(0, 8);
  const bank = bankOf(done),
    cards = {};
  for (const id of done.slice(0, 3)) {
    const row = bank.find((i) => i.lessonId === id);
    cards[row.key] = { s: 8, d: 6, n: 2, seen: '2020-01-01', lapses: 1, last: 'assisted' };
  }
  const fixture = { done, memory: { v: 1, cards, slips: [] } };
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const wh of widths) for (const seed of [false, true]) await run(browser, wh, seed, fixture);
    await fullCourse(browser, course, lessons);
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
