// Run against the local static export to verify the learner-facing switch.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8094');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const route = new URL(origin.pathname.replace(/\/$/, '') + '/lesson/average-speed', origin).href;
const output = process.env.QA_SHOTS;
if (output) fs.mkdirSync(output, { recursive: true });

async function compare(browser, width, height, enlarged, motion) {
  const mobile = width < 600;
  const c = await browser.newContext({ viewport: { width, height }, colorScheme: width === 320 ? 'dark' : 'light',
    reducedMotion: motion, hasTouch: mobile, isMobile: mobile });
  const errors = [];
  try {
    const p = await c.newPage();
    p.setDefaultTimeout(7500);
    p.on('pageerror', e => errors.push(e.message));
    p.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    if (enlarged && mobile) await p.route(route, async intercept => {
      const response = await intercept.fetch();
      const body = (await response.text()).replace('</head>', '<style>*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}</style></head>');
      await intercept.fulfill({ response, body });
    });

    if (enlarged && !mobile) await p.addInitScript(() => {
      function adjust() {
        for (const el of document.querySelectorAll('[dir=auto]')) {
          if (el.dataset.big || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
          el.dataset.big = '1';
          const s = getComputedStyle(el), line = parseFloat(s.lineHeight);
          el.style.fontSize = parseFloat(s.fontSize) * 1.5 + 'px';
          if (Number.isFinite(line)) el.style.lineHeight = line * 1.5 + 'px';
        }
      }
      new MutationObserver(adjust).observe(document,{subtree:true,childList:true});
    });
    await p.goto(route);
    const button = name => p.getByRole('button', { name, exact: true })
      .and(p.locator(':not([inert], [inert] *)')).filter({ visible: true }).first();
    const click = async node => {
      await p.evaluate(async () => { await document.fonts.ready; for (let i=0; i<10; i++) await new Promise(requestAnimationFrame); });
      for (let i = 0; i < 7 && !await node.isVisible(); i++) {
        const next = button('Next part').or(button('View next part')).first();
        if (await next.isVisible()) await next.click();
        else break;
      }
      if (mobile) await node.tap();
      else { await node.focus(); await p.keyboard.press('Enter'); }
    };
    const before = async () => p.evaluate(() => {
      const state = JSON.parse(localStorage['progress/v2/average-speed']).state;
      return [state.index, state.outcomes, state.wrong, state.picks, state.marks];
    });

    await button('Cart A').waitFor();
    await click(button('Cart A'));
    if (await button('Show result').isVisible()) await click(button('Show result'));
    await click(button('Continue'));
    await click(button('Show the speed changes'));
    await click(button('Compare the times'));

    const field = p.getByRole('textbox', { name: 'Time for cart B in seconds' });
    const together = async (...nodes) => {
      await p.evaluate(async () => { await document.fonts.ready; for (let i=0; i<10; i++) await new Promise(requestAnimationFrame); });
      for (const node of nodes) {
        const rect = await node.boundingBox();
        assert.ok(rect && rect.y >= -1 && rect.y + rect.height <= height + 1, 'Expected in view: ' + node);
      }
      assert.equal(await p.getByTestId('phone-page-indicator').count(), 0, 'Evidence cannot be divided across pages');
    };
    await field.fill('3');
    await click(button('Check time'));
    await p.getByText(/short of the diamond/i).filter({ visible: true }).last().waitFor();
    await together(p.getByTestId('diamond-position'), field, button(mobile ? 'Show calculation' : 'Edit time'));
    if (!mobile) await click(button('Edit time'));
    await field.fill('6');
    await click(button('Check time'));
    await p.getByText(/^Correct(?:\b|\.)/).first().waitFor({ state: 'attached' });
    await together(p.getByText('4 s', { exact: true }), p.getByText('6 s', { exact: true }), button(mobile ? 'Add the faster legs' : 'Compare both journeys'));
    await click(button(mobile ? 'Add the faster legs' : 'Compare both journeys'));
    const snapshot = await before();
    const title = p.getByRole('heading', { name: /^(Cart B spends|B covers 18 m twice)/ });
    const main = p.getByTestId('average-race-bars');

    for (const [i, metres] of [false, true, false].entries()) {
      // No page navigation is permitted from reveal until after both switches.
      const op = button(metres ? 'Compare seconds' : 'Compare metres');
      await op.waitFor({ timeout: 2000 });
      await p.evaluate(async () => { await document.fonts.ready; for (let i=0; i<10; i++) await new Promise(requestAnimationFrame); });
      assert.equal((await title.textContent()).replaceAll(' ', ' '), metres ? 'B covers 18 m twice, in 6 s then 3 s.' : 'Cart B spends 2 s more, then saves 1 s.');
      const labels = metres ? ['12 m', '18 m', '24 m', '36 m'] : ['3 s', '4 s', '6 s', '8 s', '9 s'];
      for (const label of labels) assert.ok(await main.getByText(label, { exact: true }).first().isVisible(), label);
      for (const speed of ['3 m/s', '6 m/s']) assert.equal(await main.getByText(speed, { exact: true }).count(), 2);

      const rect = await op.boundingBox(), bars = await main.boundingBox();
      assert.ok(rect && bars && rect.y >= bars.y + bars.height - 1 && rect.y + rect.height <= height && rect.height >= 44 && bars.y >= 0);
      assert.ok(await op.evaluate(e => { const r = e.getBoundingClientRect();return [r.y+2,r.y+r.height/2,r.y+r.height-2].every(y => e.contains(document.elementFromPoint(r.x+r.width/2,y))); }));
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      if (i > 0 && !mobile) assert.ok(await op.evaluate(e => document.activeElement === e));
      if (output) await p.screenshot({path: path.join(output, [width, enlarged ? 150 : 100, motion, i].join('-') + '.png')});
      if (i < 2) await click(op);
    }
    assert.deepEqual(await before(), snapshot);
    await click(button('Compare average speeds'));
    await together(p.getByText('Total distance'), button('Use the race data'));
    await click(button('Use the race data'));
    await together(p.getByText('36 m ÷ 8 s = 4.5 m/s'), p.getByText('36 m ÷ 9 s = 4 m/s'),
      p.getByText(/Only A spends/), button('Test a delayed run'));
    assert.deepEqual(errors, []);
    console.log(`PASS ${width}×${height} ${enlarged ? 150 : 100}% ${motion}: co-visible 8s/9s ⇄ 36m, exact leg values, input/focus and progress unchanged`);
  } finally { await c.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const row of [[320,568,true,'no-preference'],[320,568,true,'reduce'],[390,844,false,'no-preference'],[1024,600,true,'reduce'],[1366,768,false,'no-preference']])
      await compare(browser, ...row);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
