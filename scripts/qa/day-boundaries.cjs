// Device clock changes while an already-open page is still visible. No real data.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { bankOf } = require('../../src/practice/bank.ts');
const { emptyMemory, recordAnswers } = require('../../src/practice/memory.ts');

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8833');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const before = new Date('2026-12-11T23:59:58+02:00');
const after = new Date('2026-12-12T00:00:01+02:00');
const done = ['average-speed'];
const shown = bankOf(done).map(({ key }) => ({ key, outcome: 'revealed' }));
const memory = recordAnswers(recordAnswers(emptyMemory(), shown, [], '2026-12-10'), shown, [], '2026-12-11');
const fixture = { 'finished/v1': done, 'memory/v1': memory, 'streak/v1': { days: ['2026-12-09', '2026-12-10'] } };

async function run(browser, path) {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, colorScheme: 'dark', reducedMotion: 'reduce',
    isMobile: true, hasTouch: true, timezoneId: 'Europe/Nicosia' });
  page.setDefaultTimeout(5200);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const btn = name => page.getByRole('button', { name, exact: typeof name === 'string' });
  await page.addInitScript(data => {
    for (const [k,v] of Object.entries(data)) localStorage.setItem(k, JSON.stringify(v));
  }, fixture);
  try {
    await page.clock.setFixedTime(before);
    await page.goto(new URL(path, origin).href);
    if (path === '/me') {
      await btn('Study streak: 2 days').tap();
      await page.getByRole('heading', { name: '2-day streak' }).waitFor();
      await page.clock.setFixedTime(after);
      await page.getByRole('heading', { name: '0-day streak' }).waitFor();
      await page.keyboard.press('Escape');
      await btn('Study streak: 0 days').waitFor();
    } else {
      await page.getByText(/^Next review: tomorrow/).waitFor();
      await page.clock.setFixedTime(after);
      await btn(path === '/review-details' ? /^Start · 5 questions/ : /^Lesson questions. 5 questions/).waitFor();
    }
    const saved = await page.evaluate(keys => Object.fromEntries(keys.map(k => [k, JSON.parse(localStorage.getItem(k))])), Object.keys(fixture));
    assert.deepEqual(saved, fixture, 'viewing a day transition does not write progress');
    assert.deepEqual(errors, []);
    console.log('PASS', path, 'rolls forward at local midnight without a reload or write');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
  try {
    await Promise.all(['/me', '/review-details', '/revision-library'].map(path => run(browser, path)));
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
