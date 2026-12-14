const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8098');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
(async () => {
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const [width, height, colorScheme] of [[320, 568, 'dark'], [390, 844, 'light']]) {
      const page = await b.newPage({ viewport: { width, height }, colorScheme, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
      page.setDefaultTimeout(7500);
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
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
        const revise = async lessons => {
          await page.evaluate(ids => localStorage.setItem('finished/v1', JSON.stringify(ids)), lessons);
          await page.goto(new URL('/revise', origin).href);
        };
        await revise(['another-seat']);
        await button('Go to Learn').waitFor();
        assert.match(await page.getByTestId('revise-screen').innerText(), /Finish Average speed in Motion/,
          'A completed Motion lesson without a set needs a specific next lesson');
        await revise(['distance-direction']);
        await button('Start 3 new questions').waitFor();
        assert.equal(await button('Choose a topic').count(), 0, 'One topic does not need a chooser');
        await expectArt('displacement');

        const all = ['average-speed','velocity-graph','constant-acceleration','distance-direction','position-graph'];
        await revise(all);
        const choose = button('Choose a topic');
        const next = button('Next page'), previous = button('Previous page');
        const position = button(/^Position graphs/);
        const inspectTopics = async name => {
          await page.getByRole('heading', { name: 'Choose a topic' }).waitFor();
          const previews = page.locator('[data-testid^="pick-"]');
          const expected = width !== 320 ? 5 : name === 'topics-2' ? 2 : 3;
          assert.equal(await previews.count(), expected);
          for (const preview of await previews.all()) await preview.locator('svg').first().waitFor();
          const metrics = await page.getByRole('button').evaluateAll(nodes => nodes.map(el => {
            const r = el.getBoundingClientRect();
            let overflow = 0;
            for (let p = el; p; p = p.parentElement) {
              if (/auto|scroll/.test(getComputedStyle(p).overflowY)) overflow = Math.max(overflow, p.scrollHeight - p.clientHeight);
            }
            return { text: el.innerText, x: r.x, y: r.y, w: r.width, h: r.height, overflow };
          }));
          const top = (await tabs.boundingBox()).y;
          for (const {x, y, w, h, overflow} of metrics) {
            assert.ok(w >= 44 && h >= 44 && x >= 0 && x + w <= width + 1 && y >= 0 && y + h <= top + 1 && overflow <= 1,
              name + ': ' + JSON.stringify(metrics));
          }
          if (process.env.FRESH_SHOTS) await page.screenshot({path: path.join(process.env.FRESH_SHOTS, width + '-' + name + '.png')});
        };
        await choose.press('Enter');
        await inspectTopics('topics');
        const hasFocus = node => node.evaluate(el => el === document.activeElement);
        assert.ok(await hasFocus(button(/^Average speed/)), 'Keyboard opening points at the first available topic');
        if (width === 320) {
          assert.equal(await position.count(), 0);
          assert.ok(await previous.isDisabled());
          await next.press('Enter');
          await inspectTopics('topics-2');
          assert.ok(await hasFocus(button(/^Displacement/)), 'Next page points at the first new row, not the tab bar');
          await page.keyboard.press('Tab');
          assert.ok(await hasFocus(position));
          assert.ok(await next.isDisabled());
          await previous.tap();
          await next.tap();
        } else assert.equal(await next.count(), 0);
        await position.press('Enter');
        await expectArt('position-slope');
        await choose.tap();
        await position.waitFor();
        assert.match(await position.innerText(), /Selected/);
        if (width === 320) {
          await page.setViewportSize({ width: 390, height: 844 });
          await next.waitFor({ state: 'detached' });
          await page.setViewportSize({ width, height });
          await previous.waitFor();
          await position.waitFor();
          await previous.tap();
        }
        await page.keyboard.press('Escape');
        await expectArt('position-slope');
        await choose.tap();
        await button('Back').tap();
        await expectArt('position-slope');
        await choose.tap();
        await button(/^Displacement/).tap();
        await expectArt('displacement');
        await choose.press('Enter');
        const selected = button(/^Displacement/);
        await selected.waitFor();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.ok(await hasFocus(selected), 'Keyboard can revisit its exact selection');
        await page.keyboard.press('Escape');
        await choose.waitFor();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        assert.ok(await hasFocus(choose), 'Escape returns focus to the chooser');
        assert.deepEqual(errors, []);
        console.log('PASS', width, height, 'starter, Tutor, history, unsupported lesson, 1/3/5 topics, paging, resize, keyboard, Back');
      } finally { await page.close(); }
    }
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
