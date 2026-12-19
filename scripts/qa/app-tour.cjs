// Exercise a local static Expo export at the same base path as the hosted app.
// Start fresh, then replay on top of a saved lesson. Never use a learner's browser.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8517/physicsapp/');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const output = process.env.QA_SHOTS;
if (output) fs.mkdirSync(output, { recursive: true });

async function run(browser, width, height, enlarged, motion) {
  const phone = width < 600;
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: phone, isMobile: phone,
    reducedMotion: motion, colorScheme: enlarged ? 'dark' : 'light' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname); });
  page.setDefaultTimeout(9500);
  const name = width + (enlarged ? '-large' : '');
  if (enlarged) await page.route(origin.href, async route => {
    const response = await route.fetch();
    const body = (await response.text()).replace('</head>', '<style>*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}</style></head>');
    await route.fulfill({ response, body });
  });
  const active = node => node.and(page.locator(':not([inert], [inert] *)')).filter({ visible: true }).first();
  const id = key => active(page.getByTestId(key));
  const btn = label => active(page.getByRole('button', { name: label, exact: true }));
  const cart = label => active(page.getByRole('radio', { name: label, exact: true }));
  const store = () => page.evaluate(() => ({ ...localStorage }));
  const settle = async node => {
    await node.waitFor();
    await page.evaluate(async () => { await document.fonts.ready; for (let i=0; i<5; i++) await new Promise(requestAnimationFrame); });
    if (motion !== 'reduce') await page.waitForTimeout(280);
  };
  const visible = async node => {
    const result = await node.evaluate(el => {
      const r = el.getBoundingClientRect();
      return { x: r.x, y: r.y, w: r.width, h: r.height, text: el.innerText,
        hit: el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) };
    });
    const { x, y, w, h, hit } = result;
    assert.ok(x >= -1 && x + w <= width + 1 && y >= -1 && y + h <= height + 1 && w >= 44 && h >= 44 && hit,
      name + ' control not fully reachable: ' + JSON.stringify(result));
  };
  const shot = async (label, node) => {
    await settle(node);
    if (output) await page.screenshot({ path: join(output, name + '-' + label + '.png') });
    await visible(node);
  };
  const press = async node => {
    await settle(node);
    await node.and(page.locator(':not([aria-disabled=true])')).waitFor();
    await visible(node); // Check before Playwright has any chance to scroll.
    if (phone) await node.tap();
    else {
      const focused = () => node.evaluate(el => document.activeElement === el);
      for (let i = 0; i < 50 && !await focused(); i++) await page.keyboard.press('Tab');
      assert.ok(await focused(), 'Unreachable by Tab: ' + await node.innerText());
      await page.keyboard.press('Enter');
    }
  };
  try {
    await page.goto(origin.href);
    const replay = id('app-guide-replay');
    const restart = async () => {
      await settle(replay);
      assert.equal(await id('app-tour-start').count(), 0);
      assert.deepEqual(await store(), { 'app-tour/v2': 'done' });
      await page.evaluate(() => localStorage.clear());
      await page.reload();
    };
    await press(id('app-tour-skip'));
    await restart();
    await settle(id('app-tour-start'));
    const tab = label => active(page.getByRole('tab', { name: label, exact: true }));
    await press(tab('Learn'));
    await settle(btn('Open course map'));
    await press(tab('Home'));
    await restart();
    await shot('welcome', id('app-tour-start'));
    await visible(id('app-tour-skip'));
    assert.deepEqual(await store(), {});
    await press(id('app-tour-start'));
    await shot('learn', id('tour-next-learn'));
    await visible(id('tour-skip-learn'));
    assert.equal(await btn('Open course map').count(), 0);
    assert.equal(await btn('Start').count(), 0);
    await press(id('tour-next-learn'));
    await shot('practice', id('tour-practice-run'));
    await visible(id('tour-skip-practice'));
    const bench = id('tour-race-bench');
    const onTrack = async target => {
      const area = await bench.boundingBox();
      const action = await target.boundingBox();
      assert.ok(area && area.y >= 0 && area.y + area.height <= (action?.y ?? height), 'The entire race must fit above the controls');
    };
    await onTrack(id('tour-practice-run'));
    assert.equal(await cart('Cart A').count(), 0);
    await press(id('tour-practice-run'));
    await page.getByRole('img', { name: /A takes 6 seconds.*B takes 8 seconds/ }).waitFor();
    await shot('question', cart('Cart B'));
    await onTrack(cart('Cart A'));
    await visible(cart('Cart A'));
    await visible(cart('Same speed'));
    assert.equal(await id('tour-practice-check').isDisabled(), true);
    for (const [choice, verdict, action] of [['Cart B', 'Not quite', 'Try again'], ['Cart A', 'Correct', 'Next: Me']]) {
      await press(cart(choice));
      await press(id('tour-practice-check'));
      await shot(verdict === 'Correct' ? 'correct' : 'retry', btn(action));
      await btn(action).getByTestId('button-verdict').getByText(verdict, { exact: true }).waitFor();
      if (verdict === 'Correct') {
        await press(btn('Why?'));
        await id('answer-explanation').waitFor();
        await press(id('answer-explanation').getByRole('button', { name: 'Hide explanation' }));
      }
      await press(btn(action));
    }
    await shot('me', id('me-topic-label-motion'));
    await visible(id('tour-skip-me'));
    if (phone) await visible(id('me-topic-label-materials'));
    await press(id('me-topic-label-motion'));
    await shot('results', id('tour-next-me'));
    await visible(btn('Start Average speed'));
    await visible(btn('Go to Home'));
    if (width === 390) {
      await press(btn('Start Average speed'));
      await page.waitForURL(/\/lesson\/average-speed$/);
      await settle(page.getByText('Who wins?', { exact: true }).filter({ visible: true }).first());
      assert.equal(await page.getByTestId('tour-spotlight-me').filter({ visible: true }).count(), 0);
      assert.ok(!Object.keys(await store()).some(k => k.startsWith('runs/') || k.startsWith('finished/')));
      await page.goto(origin.href);
    } else await press(btn('Go to Home'));
    await shot('home', id('app-guide-replay'));
    if (width !== 390) assert.deepEqual(await store(), { 'app-tour/v2': 'done' });
    await page.reload();
    await settle(id('app-guide-replay'));
    assert.equal(await id('app-tour-start').count(), 0);

    const draft = { v: 2, lessonId: 'position-graph', revision: 3, updatedAt: Date.now(),
      state: { index: 8, outcomes: {}, wrong: {}, picks: {}, finished: false, lastAt: null, activeMs: 200 } };
    await page.evaluate(value => {
      localStorage.clear();
      localStorage.setItem('progress/v2/position-graph', JSON.stringify(value));
    }, draft);
    await page.reload();
    await settle(id('app-guide-replay'));
    assert.equal(await id('app-tour-start').count(), 0);
    await press(replay);
    await press(id('app-tour-start'));
    await press(id('tour-next-learn'));
    await settle(id('tour-practice-run'));
    if (phone) await press(id('tour-skip-practice'));
    else await page.keyboard.press('Escape');
    await settle(id('app-guide-replay'));
    assert.deepEqual(await store(), { 'progress/v2/position-graph': JSON.stringify(draft), 'app-tour/v2': 'done' });
    assert.deepEqual(errors, []);
    console.log('PASS', name, motion, 'skip, manual tab, fresh, map, race, wrong and correct stamps, Why, Me, Home, reload, replay, intact draft');
  } catch (e) {
    if (output) await page.screenshot({ path: join(output, name + '-failure.png') });
    console.error(name, page.url(), await page.locator('body').innerText(), errors);
    throw e;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    await Promise.all([[320, 568, true, 'reduce'], [390, 844, false, 'no-preference'], [1366, 768, false, 'no-preference']]
      .map(args => run(browser, ...args)));
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
