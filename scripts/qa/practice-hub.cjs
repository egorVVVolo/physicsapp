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
        const expectArt = async id => {
          const image = page.getByTestId('practice-art-' + id).locator('svg').first();
          await image.waitFor({ timeout: 3500 });
          await page.waitForTimeout(300);
          const box = await image.boundingBox();
          const title = await page.getByRole('heading').last().boundingBox();
          assert.ok(box && box.width > 48 && box.height > 32 && box.y + box.height <= title.y + 1, JSON.stringify({box, title}));
          const root = page.getByTestId('revise-screen');
          assert.equal(await root.evaluate(el => el.scrollHeight <= el.clientHeight + 1), true, 'art flexes before the action moves out of view');
        };
        await expectArt('average-speed');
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
        await page.evaluate(() => localStorage.setItem('finished/v1', JSON.stringify(['average-speed','constant-acceleration','velocity-graph'])));
        await page.goto(new URL('/revise', origin).href);
        for (const [label,id] of [['Signed area','signed-area'],['Braking signs','braking-signs'],['Average speed','average-speed']]) {
          await button('Choose a topic').tap();
          const row = button(new RegExp('^' + label));
          await row.waitFor();
          const picture = row.getByTestId('pick-' + id).locator('svg').first();
          await picture.waitFor({ timeout: 2500 });
          const preview = await picture.boundingBox();
          assert.ok(preview.width >= 52 && preview.y + preview.height <= bar.y, 'topic image fits on the same screen');
          await row.tap();
          await expectArt(id);
          const box = await past.boundingBox();
          assert.ok(box.y + box.height <= bar.y + 1);
        }
        console.log('PASS', width, height, 'four tabs, fresh starter, all targets, Tutor back, empty history, three matching illustrations');
      } finally { await page.close(); }
    }
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
