// A clean initial screen can still clip the learner's answer once the verdict
// appears. Exercise every choice, first retry, evidence modal and page at 320pt.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { motionLessons } from '../../src/content/motion/index.ts';
import { accelerationGraphPilot as pilot } from '../../src/content/motion/acceleration-graph-pilot.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname), 'use a disposable local browser');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const issues = [];
let choices = 0, states = 0;
try {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, colorScheme: 'dark', reducedMotion: 'reduce', isMobile: true, hasTouch: true,
  });
  page.on('pageerror', e => issues.push(e.message));
  page.setDefaultTimeout(5000);
  await page.addInitScript(() => {
    localStorage.clear();
    localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
    const saved = new URLSearchParams(location.search).get('seed');
    if (saved) localStorage.setItem('progress/v2/' + JSON.parse(saved).lessonId, saved);
  });
  const button = name => page.getByRole('button', { name, exact: true });
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))))));
  const reach = async target => {
    for (let i = 0; i < 8; i++) {
      await settle();
      if (await target.isVisible()) return;
      if (await button('Next part').isVisible()) await button('Next part').tap();
    }
    await target.waitFor();
  };
  async function checkPages(label) {
    await settle();
    const back = button('Previous part');
    for (let i = 0; i < 8 && await back.isVisible() && await back.isEnabled(); i++) {
      await back.tap(); await settle();
    }
    for (let i = 0; i < 8; i++) {
      const by = await page.getByTestId('phone-page-body').evaluate(el => el.scrollHeight - el.clientHeight);
      if (by > 2 || await page.getByTestId('phone-page-fallback').count()) issues.push([label, i + 1, by]);
      states++;
      if (!await button('View next part').isVisible()) return;
      await button('View next part').tap(); await settle();
    }
    assert.fail(label + ': pagination loop');
  }
  for (const lesson of [...motionLessons, pilot]) {
    for (const [index, item] of itemsOf(lesson).entries()) {
      if (item.kind !== 'screen' || item.screen.kind !== 'choice') continue;
      const s = item.screen, key = lesson.id + '-' + s.id;
      const url = new URL(lesson === pilot ? '/pilot/acceleration-graph' : '/lesson/' + lesson.id, origin);
      url.searchParams.set('seed', JSON.stringify({
        v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
        state: { ...startState, index }, updatedAt: 12345,
      }));
      async function pick(option) {
        const radio = page.getByRole('radio', { name: option.label, exact: true });
        await reach(radio); await radio.tap();
        await reach(button('Check')); await button('Check').tap();
        await checkPages(key + '/' + option.id);
      }
      for (const option of s.options) {
        await page.goto(url.href, { waitUntil: 'domcontentloaded' });
        await page.getByTestId('lesson-step-' + key).waitFor();
        await pick(option);
        if (await button('Try again').isVisible()) {
          assert.ok(!option.correct);
          assert.equal(await button('Why?').count(), 0, key + ': do not reveal before retry');
          await button('Try again').tap();
          await pick(s.options.find(o => o.correct));
        }
        await button('Continue').waitFor();
        if (option.correct) {
          await button('Why?').tap();
          const why = page.getByRole('dialog');
          await why.waitFor(); await settle();
          const more = why.getByRole('button', { name: 'Next part', exact: true });
          if (await more.isVisible()) { await more.tap(); await settle(); }
          if (s.checkedEvidence === 'carriage-strobe') {
            const strobe = why.getByRole('img', { name: /same carriage is recorded/ });
            if (await strobe.isVisible()) {
              assert.match(await strobe.getAttribute('aria-label'), /at 1 second, minus 5 metres/);
              await why.getByRole('button', { name: 'Show the velocity graph' }).tap();
              await why.getByRole('button', { name: 'Show the strobe photo' }).tap();
              await strobe.waitFor();
            } else issues.push([key, 'missing checked comparison']);
          } else if (s.evidence === 'drop-frames') {
            if (await why.getByRole('button', { name: 'Release', exact: true }).isVisible()) {
              await why.getByRole('button', { name: 'Release', exact: true }).tap();
              await why.getByRole('button', { name: 'Beam', exact: true }).tap();
            } else issues.push([key, 'missing video evidence']);
          }
        }
        choices++;
      }
    }
  }
} finally { await browser.close(); }
console.log({ choices, states, issues });
assert.deepEqual(issues, []);
