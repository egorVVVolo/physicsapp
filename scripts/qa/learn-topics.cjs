// Test the actual Learn tab in a private Chromium context. Seed only this page's
// local storage. This is not a device test of the native drum, Back or VoiceOver.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8094');
const learn = origin.pathname.replace(/\/$/, '') + '/learn';
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function check(browser, width, height, colorScheme, reducedMotion, completed, levels) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme, reducedMotion, hasTouch: true, isMobile: true });
  try {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const ids = levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));
    const done = [...ids.slice(0, completed), 'obsolete-lesson'];
    await page.addInitScript(history => localStorage.setItem('finished/v1', JSON.stringify(history)), done);
    const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
    const heading = name => page.getByRole('heading', { name, exact: true });
    const spread = button('Open course map');
    const topics = button('Find a topic');
    const viewed = () => page.evaluate(() => localStorage.getItem('course/v1'));
    const fit = async () => {
      const overflow = await page.evaluate(() => [...document.querySelectorAll('div')]
        .filter(el => !el.closest('[aria-hidden=true]') && el.clientHeight > 0 &&
          ['scroll', 'auto'].includes(getComputedStyle(el).overflowY) && el.scrollHeight > el.clientHeight + 2)
        .map(el => el.textContent.slice(0, 35)));
      assert.deepEqual(overflow, []);
    };
    const focused = async i => {
      await page.locator('[data-testid="learn-puck-' + i + '"][aria-pressed=true]').waitFor();
      await page.waitForURL(url => url.pathname === learn && !url.searchParams.has('level') && !url.searchParams.has('completed'));
    };
    await page.goto(new URL(learn, origin).href);
    await heading('Mechanics and Materials').waitFor();
    await spread.waitFor();
    await page.getByText(completed ? completed + ' of 28 lessons complete' : '6 topics · 28 lessons', { exact: true }).waitFor();
    assert.equal(await spread.count(), 1);
    assert.equal(await button('Upcoming units').count(), 0);
    assert.equal(await button(/Next in /).count(), 0);
    await fit();

    // Whole cover opens the next real lesson; the index instead respects an
    // explicit topic, including fully locked ones. Neither writes any marks.
    await topics.tap();
    await button(/^Motion,/).waitFor();
    assert.equal(await viewed(), null);
    await page.keyboard.press('Escape');
    await spread.waitFor();
    assert.equal(await viewed(), null);

    for (const level of levels) {
      const row = button(new RegExp('^' + level.title + ', '));
      await topics.tap();
      await button('Back to Learn').waitFor();
      await button(/^(Motion|Forces|Momentum and moments|Energy|Fluids|Materials),/).first().waitFor();
      if (!(await row.isVisible())) await button('Next page').tap();
      await fit();
      await row.tap();
      const first = ids.indexOf(level.lessons[0].id);
      await focused(first);
      if (first > completed) {
        const gate = levels.find(l => l.lessons.some(r => ids.indexOf(r.id) >= completed));
        const locked = button('Finish ' + gate.title + ' to unlock');
        await locked.waitFor();
        assert.equal(await locked.isDisabled(), true);
      }
      await button('Back to all courses').tap();
      await spread.waitFor();
      assert.equal(await viewed(), 'mechanics-materials');
    }
    await topics.tap();
    await button(/^Materials,/).waitFor(); // restore the index page containing the selected topic
    await button('Back to Learn').tap();
    await spread.focus();
    await page.keyboard.press('Enter');
    await focused(Math.min(completed, ids.length - 1));
    await page.keyboard.press('Escape');
    await spread.waitFor();
    await page.reload();
    await focused(Math.min(completed, ids.length - 1));
    // A direct search is local. Results seat the real drum; closing another
    // search restores that exact lesson rather than the learner's Next.
    const input = page.getByRole('textbox', { name: 'Search lessons' });
    await topics.tap();
    await input.fill('position-time graph');
    await button(/^Reading a position graph,/).tap();
    await focused(2);
    await topics.tap();
    await input.fill('unknown');
    await page.getByText('No lessons found', { exact: true }).waitFor();
    await button('Clear search').tap();
    await button(/^Motion,/).waitFor();
    await page.keyboard.press('Escape');
    await focused(2);
    assert.ok(await topics.evaluate(el => document.activeElement === el));
    await topics.tap();
    await input.fill('F = ma');
    await input.press('Enter');
    await focused(ids.indexOf('f-ma'));
    if (completed < levels[0].lessons.length) assert.ok(await button('Finish Motion to unlock').isDisabled());
    await topics.tap();
    await button('Back to lesson map').tap();
    await focused(ids.indexOf('f-ma'));
    // A static export serves the same /learn HTML for every query. A client
    // hydration recovery is a test failure, even if the right puck later appears.
    const direct = width === 320 ? 'materials' : width === 390 ? 'motion' : 'next';
    const query = direct === 'next' ? 'level=next&completed=average-speed' : 'level=' + direct;
    await page.goto(new URL(learn + '?' + query, origin).href);
    await focused(direct === 'next' ? Math.min(completed, ids.length - 1)
      : ids.indexOf(levels.find(l => l.id === direct).lessons[0].id));
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('finished/v1'))), done);
    assert.deepEqual(errors, []);
    console.log(`PASS Learn ${width}×${height} ${colorScheme}, ${completed} complete: all six topic anchors, Back, cover, reload`);
  } finally { await context.close(); }
}

(async () => {
  const { course } = await import('../../src/content/course.ts');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const scenario of [[320, 568, 'dark', 'reduce', 0], [390, 844, 'light', 'no-preference', 4],
      [375, 667, 'light', 'reduce', 10], [430, 932, 'dark', 'no-preference', 28]]) {
      await check(browser, ...scenario, course.levels);
    }
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
