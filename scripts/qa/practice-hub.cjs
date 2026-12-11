const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8098');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const [width, height, colorScheme] of [[320, 568, 'dark'], [390, 844, 'light']]) {
      const page = await b.newPage({ viewport: { width, height }, colorScheme, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      try {
        await page.goto(new URL('/revise', origin).href);
        const tabs = page.getByRole('tablist', { name: 'Main navigation' });
        await tabs.waitFor();
        assert.deepEqual(await tabs.getByRole('tab').allTextContents(), ['Home', 'Learn', 'Practice', 'Me']);
        const heading = page.getByRole('heading', { name: 'Practice', exact: true });
        await heading.waitFor();
        const button = name => page.getByRole('button', { name });
        const start = button('Try 1 question');
        await start.waitFor();
        const tutor = button(/^Tutor\b/);
        const past = button(/^Review past work\b/);
        const bar = await tabs.boundingBox();
        for (const locator of [start, tutor, past, button('Notebook')]) {
          const box = await locator.boundingBox();
          assert.ok(box && box.height >= 44 && box.y + box.height <= bar.y + 1, 'Target fits above the tab bar');
        }
        await tutor.tap();
        await page.getByRole('heading', { name: 'Tutor', exact: true }).waitFor();
        assert.equal(await tabs.isVisible(), false, 'Tutor opens above, not within the tab bar');
        await button('Back').tap();
        await heading.waitFor();
        await past.tap();
        await page.getByRole('heading', { name: 'Review past work' }).waitFor();
        await button(/^Practice results/).tap();
        await page.getByRole('heading', { name: 'Practice results' }).waitFor();
        assert.match(await page.locator('body').innerText(), /No completed practice sets yet/);
        console.log('PASS', width, height, 'four tabs, fresh starter, all targets, Tutor back and empty history');
      } finally { await page.close(); }
    }
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
