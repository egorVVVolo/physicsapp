// Use a localhost Expo *development* server, not just an export. React DOM
// only validates these props in development and the resulting error toast
// can sit on top of the next lesson's Start button.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { course } = require('../../src/content/course.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8081');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const done = course.levels.flatMap(l => l.lessons.filter(r => r.ready).map(r => r.id));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  const failures = [];
  try {
    // A fresh context per route: React deduplicates prop errors per document.
    for (const route of ['/learn', '/revise', '/onboarding/exam', '/tutor', '/pilot/braking-lift']) {
      const page = await browser.newPage({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true,
        colorScheme: 'dark', reducedMotion: route === '/tutor' ? 'no-preference' : 'reduce' });
      page.setDefaultTimeout(12500);
      const errors = [];
      page.on('pageerror', err => errors.push(err.message));
      page.on('console', msg => {
        if (msg.type() === 'error') errors.push(msg.text().replace(/\s+/g, ' ').slice(0, 360));
      });
      const button = name => page.getByRole('button', { name, exact: typeof name === 'string' }).filter({ visible: true });
      const clean = async step => {
        await page.waitForTimeout(300);
        const toast = page.locator('#error-toast');
        if (await toast.isVisible()) errors.push('Expo error toast: ' + await toast.innerText());
        assert.deepEqual(errors, [], step);
      };
      try {
        if (route === '/learn') await page.addInitScript(ids => localStorage.setItem('finished/v1', JSON.stringify(ids)), done);
        if (route === '/pilot/braking-lift') await page.addInitScript(() => {
          localStorage.setItem('progress/pilot/braking-lift/v1', JSON.stringify({
            anchor: { at: Date.now() - 50 * 3600000, outcome: 'independent' }, consulted: false,
          }));
        });
        await page.goto(new URL(route, origin).href, { timeout: 45000 });
        if (route === '/learn') {
          await button('Find a topic').waitFor();
          await clean('Course scene');
          await button('Find a topic').tap();
          const forces = button(/^Forces,/);
          await forces.waitFor();
          await clean('Topic discs');
          await forces.tap();
          const focus = i => page.locator('[data-testid="learn-puck-' + i + '"][aria-pressed=true]').waitFor();
          const first = done.indexOf('free-body'), target = done.indexOf('normal-reaction');
          await focus(first);
          for (let i=first + 1; i<=target; i++) {
            await page.getByTestId('learn-puck-' + i).tap();
            await focus(i);
          }
          await button('Play again').tap();
          await page.waitForURL(u => u.pathname === '/lesson/normal-reaction');
          await button('Start').or(button('Close the lesson')).first().waitFor();
          if (await button('Start').isVisible()) await button('Start').tap();
          await button('Close the lesson').waitFor();
        } else if (route === '/revise') {
          await button('Try 1 question').waitFor();
          await clean('Practice lens');
          await button('Try 1 question').tap();
          await page.waitForURL(/sessionId=/);
        } else if (route === '/onboarding/exam') {
          await page.getByRole('radio', { name: 'Not sure yet' }).waitFor();
        } else if (route === '/pilot/braking-lift') {
          await page.getByRole('radio', { name: 'Upward' }).waitFor();
          await page.getByRole('img', { name: 'A lift beside an axis marked positive upwards' }).waitFor();
        } else {
          await button('Try the example').waitFor();
          await clean('Tutor lens');
          await button('Try the example').tap();
        }
        await clean('Ready to use');
        console.log('PASS', route, 'no React errors or Expo error toast');
      } catch (e) {
        failures.push([route, e.message.slice(0, 185), ...errors]);
        console.error('FAIL', route, e.message.slice(0, 140), errors[0] ?? '');
      } finally { await page.close(); }
    }
    assert.deepEqual(failures, []);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
