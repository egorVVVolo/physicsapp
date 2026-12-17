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
        const trail = track.querySelector('[data-testid=average-race-trail-' + letter + ']');
        const finish = cart.parentElement.querySelector('line');
        return [cart.transform.baseVal.getItem(0).matrix.e, Number(stamp.getAttribute('opacity')),
          Number(finish.getAttribute('x1')), stamp.textContent, trail.x.baseVal.value, trail.width.baseVal.value];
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
        for (const [i, [x, shown, finish, time, marker, length]] of [a, b].entries()) {
          assert.equal(time, i ? '9 s' : '8 s');
          assert.ok(Math.abs(marker - (51 + (finish - 51) * (i ? 1/2 : 1/3))) < .001, 'trail starts at the speed change');
          assert.ok(Math.abs(length - Math.max(0, x - marker)) < .001, 'trail matches only the fast distance already covered');
          assert.ok(Math.abs(x - finish) < .001 || !shown, 'stamp must not precede the finish');
          if (label === winner) assert.ok(Math.abs(x - finish) < .001 && shown, 'spoken result matches both parked carts and times');
        }
        if (a[1] && !b[1]) split++;
      }
      if (mode === 'live') assert.ok(split >= 3, 'A must get its own stamp while B is still moving');
      return frames.length;
    };
    await button('Cart B').waitFor();
    assert.equal(await button('Next part').count(), 0, 'prediction and race must share a page');
    assert.equal(await p.getByText('Cart A arrives first').count(), 0);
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

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }, { width: 1024, height: 600 }, { width: 1366, height: 768 }])
      for (const mode of ['no-preference', 'reduce']) await race(browser, viewport, mode);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
