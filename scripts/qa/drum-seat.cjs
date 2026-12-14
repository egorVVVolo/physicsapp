// A real mobile-sized web export; all storage is disposable. Count work and inspect
// the first painted frame instead of setting a wall-clock budget for the host.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8592');
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const ids = course.levels.flatMap(s => s.lessons.map(l => l.id));
const target = ids.indexOf('momentum');

async function check(browser, width, height, reducedMotion) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const puck = i => page.getByTestId(`learn-puck-${i}`);
  const drum = page.getByTestId('learn-drum-scroll');
  const action = name => page.getByRole('button', { name, exact: true });
  try {
    await page.addInitScript(done => localStorage.setItem('finished/v1', JSON.stringify(done)), ids.slice(0, target));
    await page.goto(new URL('/learn', origin).href);
    const skip = action('Skip the opening animation');
    if (await skip.isVisible()) await skip.tap();
    await action('Open course map').tap({ trial: true });
    await page.evaluate(() => {
      const probe = () => {
        const node = document.querySelector('[data-testid="learn-drum-scroll"]');
        if (!node) return requestAnimationFrame(probe);
        const keys = [...node.querySelectorAll('[role=button][aria-pressed]')];
        const key = keys.find(k => k.getAttribute('aria-pressed') === 'true');
        const box = key.getBoundingClientRect();
        let opacity = 1;
        for (let e = key; e; e = e.parentElement) opacity *= +getComputedStyle(e).opacity;
        window.drumSeat = { n: keys.length, selected: keys.indexOf(key), top: node.scrollTop,
          inside: box.y > 0 && box.bottom <= innerHeight && opacity > 0,
          ink: keys.filter(k => k.querySelector('svg')).length,
          neighbours: keys.slice(keys.indexOf(key) - 1, keys.indexOf(key) + 2).every(k => !!k.querySelector('svg')) };
      };
      requestAnimationFrame(probe);
    });
    await action('Open course map').tap();
    await page.waitForFunction(() => window.drumSeat);
    const seat = await page.evaluate(() => window.drumSeat);
    assert.equal(seat.selected, target);
    assert.equal(seat.n, ids.length);
    assert.ok(seat.neighbours && seat.inside && seat.top > 0, 'first painted frame already on the right stop: ' + JSON.stringify(seat));
    const catchMarks = page.getByTestId('learn-drum-detent');
    assert.equal(await catchMarks.count(), 1, 'a single registration mark identifies the current row');
    assert.ok(seat.ink <= 4, 'only nearby rows should build artwork on a phone: ' + JSON.stringify(seat));
    await action('Start').tap({ trial: true });
    await puck(target).focus();
    await catchMarks.evaluate(el => {
      window.seating = [];
      function track() {
        if (!window.seating) return;
        window.seating.push({ opacity: +getComputedStyle(el).opacity, width: el.getBoundingClientRect().width });
        requestAnimationFrame(track);
      }
      track();
    });
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(i => document.querySelector(`[data-testid="learn-puck-${i}"][aria-pressed=true]`), target + 1);
    await action('Start').tap({ trial: true });
    const offset = await drum.evaluate(node => node.scrollTop);
    assert.ok(offset > seat.top);
    const frames = await page.evaluate(() => { const frames = window.seating; window.seating = null; return frames; });
    const first = frames[0], last = frames.at(-1);
    assert.ok(first.opacity >= .95 && last.opacity >= .95 && Math.abs(first.width - last.width) < .5);
    if (reducedMotion === 'reduce') assert.ok(frames.every(f => f.width === first.width && f.opacity === first.opacity));
    else assert.ok(frames.some(f => f.opacity < .1 && f.width > first.width + 2), 'registration marks release in transit');
    // Two activations in one turn should push one lesson, never a lookalike or a stack of retries.
    await action('Start').evaluate(el => { el.click(); el.click(); });
    await page.waitForURL(u => u.pathname === '/lesson/' + ids[target + 1]);
    await action('Close the lesson').tap();
    await page.waitForURL(u => u.pathname === '/learn');
    await action('Start').tap({ trial: true });
    assert.equal(await puck(target + 1).getAttribute('aria-pressed'), 'true');
    assert.equal(await drum.evaluate(node => node.scrollTop), offset);
    assert.deepEqual(errors, []);
    console.log('PASS', width, reducedMotion, seat, 'one launch, exact return');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await check(browser, 320, 568, 'reduce');
    await check(browser, 390, 844, 'no-preference');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
