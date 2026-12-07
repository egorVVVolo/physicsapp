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
  if (process.env.PHONE_DIAGNOSTIC) {if (overflow.length)console.warn(label, JSON.stringify(overflow));} else assert.deepEqual(overflow, [], label);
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
    if (seed) {
      await page
        .getByRole('button', { name: /Next lesson|Review first|Start|Continue/ })
        .first()
        .waitFor();
      await fit(page, `${width} Home with due review`);
    }
    await open('/learn', 'Open course map');
    await tap(page, 'button', 'Upcoming units');
    await page.getByText('Waves and Electricity', { exact: true }).waitFor();
    await fit(page, 'Upcoming units');
    await open('/revise', 'Practice library');
    await tap(page, 'button', /^Practice library/);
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
    await page
      .getByText(/^Page 1 of/)
      .first()
      .waitFor();
    await fit(page, 'Skill index');
    await tap(page, 'button', 'Next page');
    await fit(page, 'Skill index page two');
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
    await open('/notebook', seed ? 'Contents' : 'Go to the map');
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
(async () => {
  const { course } = await import('../../src/content/course.ts');
  const { bankOf } = await import('../../src/practice/bank.ts');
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
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
