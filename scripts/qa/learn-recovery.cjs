// Exercise Learn with isolated out-of-order saves and temporarily unavailable device reads.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { readyRefs } = require('../../src/session/progress.ts');
const { lessons } = require('../../src/content/lessons.ts');
const { startState } = require('../../src/session/logic.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8847');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const lesson = lessons['f-ma'];
const progress = 'progress/v2/' + lesson.id;
const history = 'finished/v1';
const optionalRun = 'runs/v1/' + lesson.id;
const saved = {
  [history]: ['average-speed'],
  [progress]: { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
    state: { ...startState, index: 1 }, updatedAt: 123 },
};
const encoded = Object.fromEntries(Object.entries(saved).map(([k, v]) => [k, JSON.stringify(v)]));
const index = readyRefs.findIndex(({ r }) => r.id === lesson.id);

async function check(browser, width, deny, route) {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 844 },
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference',
    isMobile: true, hasTouch: true });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  try {
    await page.addInitScript(({ encoded, deny }) => {
      for (const [k, v] of Object.entries(encoded)) localStorage.setItem(k, v);
      // Damaged drafts elsewhere and unavailable practice history must not block browsing.
      localStorage.setItem('progress/v2/work', '{');
      const read = Storage.prototype.getItem;
      window.deny = deny;
      Storage.prototype.getItem = function (key) {
        if (this === localStorage && (key === window.deny || key === 'memory/v1')) {
          throw new DOMException('Temporarily unavailable', 'SecurityError');
        }
        return read.call(this, key);
      };
    }, { encoded, deny });
    await page.goto(new URL(route, origin).href);
    if (deny && deny !== optionalRun) {
      const failure = page.getByRole('heading', { name: "Couldn't load progress" });
      await failure.or(button(/^(Open course map|Continue|Start|Play again|Finish .* to unlock)$/)).first().waitFor();
      assert.equal(await failure.count(), 1, 'a failed read does not mean zero progress or a locked topic');
      assert.equal(await button(/^(Start|Play again|Continue|Open course map)$/).count(), 0);
      await page.evaluate(() => { window.deny = null; });
      await button('Try again').tap();
    }
    if (route === '/learn') {
      await page.getByText('1 of 28 lessons complete', { exact: true }).waitFor();
      await button('Find a topic').tap();
      await button('Forces, 1 of 4 available').tap();
    }
    await page.waitForURL(url => url.pathname === '/learn' && !url.searchParams.has('level'));
    await button(/^(Continue|Start|Play again|Finish .* to unlock)$/).first().waitFor();
    assert.equal(await page.locator('[data-testid^=learn-puck-][aria-pressed=true]').getAttribute('data-testid'),
      'learn-puck-' + index, 'the sole accessible lesson must be focused');
    await button('Continue').tap();
    await page.waitForURL(url => url.pathname === '/lesson/' + lesson.id);
    await page.getByTestId('lesson-step-' + lesson.id + '-' + lesson.story[1].id).waitFor();
    assert.deepEqual(await page.evaluate(keys => Object.fromEntries(keys.map(k => [k, localStorage.getItem(k)])),
      Object.keys(encoded)), encoded, 'opening a draft does not change marks, history or the current step');
    assert.deepEqual(errors, []);
    console.log('PASS', width, route, deny || 'partial topic', '→ exact saved Forces step');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    for (const width of [320, 390]) {
      await check(browser, width, null, '/learn');
      await check(browser, width, history, '/learn');
      await check(browser, width, progress, '/learn?level=forces');
      // A failure in the same read batch must not hide a valid draft.
      await check(browser, width, optionalRun, '/learn?level=forces');
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
