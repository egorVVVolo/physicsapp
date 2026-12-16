// Confirm that the opening race stamps each finish from the same clock that
// draws both carts, including Replay and the instant reduced-motion result.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8094');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const route = origin.pathname.replace(/\/$/, '') + '/lesson/average-speed';

async function race(browser, viewport, reducedMotion) {
  const c = await browser.newContext({ viewport, reducedMotion, colorScheme: viewport.width === 320 ? 'dark' : 'light',
    hasTouch: viewport.width < 600, isMobile: viewport.width < 600 });
  const errors = [];
  try {
    const p = await c.newPage();
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(new URL(route, origin).href);
    const button = name => p.getByRole('button', { name, exact: true }).filter({ visible: true });
    const scene = p.getByTestId('average-race-track');
    await scene.waitFor();
    await scene.evaluate(track => {
      const row = letter => {
        const cart = track.querySelector('[data-testid=average-race-cart-' + letter + ']');
        const stamp = track.querySelector('[data-testid=average-race-arrival-' + letter + ']');
        const finish = cart.parentElement.querySelector('line');
        return [cart.transform.baseVal.getItem(0).matrix.e, Number(stamp.getAttribute('opacity')),
          Number(finish.getAttribute('x1')), stamp.textContent];
      };
      window.averageRaceFrames = [];
      const record = () => {
        if (!track.isConnected) return;
        window.averageRaceFrames.push([row('a'), row('b'), track.getAttribute('aria-label')]);
        requestAnimationFrame(record);
      };
      requestAnimationFrame(record);
    });
    const winner = 'Cart A finishes in 8 seconds. Cart B finishes in 9 seconds.';
    const verify = async (after, mode) => {
      await scene.and(p.getByRole('img', { name: winner, exact: true })).waitFor();
      await button('Continue').waitFor();
      await p.waitForFunction(([from, winner]) => window.averageRaceFrames.slice(from).some(f => f[2] === winner), [after, winner]);
      const frames = await p.evaluate(i => window.averageRaceFrames.slice(i), after);
      let split = 0;
      for (const [a, b, label] of frames) {
        for (const [i, [x, shown, finish, time]] of [a, b].entries()) {
          assert.equal(time, i ? '9 s' : '8 s');
          assert.ok(Math.abs(x - finish) < .001 || !shown, 'stamp must not precede the finish');
          if (label === winner) assert.ok(Math.abs(x - finish) < .001 && shown, 'spoken result matches both parked carts and times');
        }
        if (a[1] && !b[1]) split++;
      }
      if (mode === 'live') assert.ok(split >= 3, 'A must get its own stamp while B is still moving');
      return frames.length;
    };
    await button('Cart B').click();
    let reviewed = await verify(0, reducedMotion === 'reduce' ? 'instant' : 'live');
    if (reducedMotion !== 'reduce') {
      const before = await p.evaluate(() => window.averageRaceFrames.length);
      await button('Replay').click();
      await p.waitForFunction(from => window.averageRaceFrames.slice(from).some(([a, b]) => !a[1] && !b[1]), before);
      reviewed += await verify(before, 'live');
    }
    assert.deepEqual(errors, []);
    console.log(`PASS ${viewport.width}×${viewport.height} ${reducedMotion}: ${reviewed} recorded frames`);
  } finally { await c.close(); }
}

async function compare(browser) {
  const c = await browser.newContext({ viewport: { width: 320, height: 568 }, colorScheme: 'dark', reducedMotion: 'reduce', hasTouch: true, isMobile: true });
  try {
    const p = await c.newPage();
    await p.route('**/lesson/average-speed', async intercept => {
      const response = await intercept.fetch();
      const body = (await response.text()).replace('</head>', '<style>*{-webkit-text-size-adjust:150%;text-size-adjust:150%}</style></head>');
      await intercept.fulfill({ response, body });
    });
    await p.goto(new URL(route, origin).href);
    const button = name => p.getByRole('button', { name, exact: true }).filter({ visible: true });
    const advance = async node => {
      for (let i = 0; i < 8 && !await node.isVisible(); i++) {
        const forward = p.getByTestId('phone-page-next').getByRole('button').or(button('View next part')).first();
        if (await forward.isVisible()) await forward.tap();
        else await button('Previous part').tap();
      }
      return node;
    };
    const tap = async label => (await advance(button(label))).tap();
    const bars = p.getByTestId('average-race-bars');
    await tap('Cart A');
    await tap('Continue');
    await tap('Show the speed changes');
    await tap('Compare the times');
    const field = p.getByRole('textbox', { name: 'Time for cart B in seconds' });
    await (await advance(field)).fill('6');
    await tap('Check time');
    await tap('Add the faster legs');
    const measures = [
      { action: 'Compare metres', labels: ['4 s', '6 s', '3 s'] },
      { action: 'Compare seconds', labels: ['12 m', '18 m', '24 m'] },
      { action: 'Compare metres', labels: ['4 s', '6 s', '3 s'] },
    ];
    for (const [i, { action, labels }] of measures.entries()) {
      const control = await advance(button(action));
      for (const label of labels) assert.ok(await bars.getByText(label, { exact: true }).first().isVisible());
      const b = await bars.boundingBox(), k = await control.boundingBox();
      assert.ok(b && k && b.y > 0 && b.y + b.height <= k.y && k.y + k.height < 568,
        'the selector and the bars it changes must share the same visible page');
      if (i < measures.length - 1) await control.tap();
    }
    console.log('PASS 320×568 at 150%: time and distance switch both visible with their bars');
  } finally { await c.close(); }
}


(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1366, height: 768 }])
      for (const mode of ['no-preference', 'reduce']) await race(browser, viewport, mode);
    await compare(browser);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
