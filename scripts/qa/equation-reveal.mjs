// Run against a local Expo web export. These temporary student profiles contain no real progress.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8081');
assert(['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const failures = [];

async function check(lessonId, step, chips, result, exam = false, reduced = false, width = 390) {
  const name = [width, lessonId, step, reduced ? 'reduced' : 'motion', chips.join(', ')].join(' / ');
  const page = await browser.newPage({
    viewport: { width, height: width === 320 ? 568 : 844 }, hasTouch: true, isMobile: true,
    colorScheme: reduced ? 'dark' : 'light', reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  page.setDefaultTimeout(9000);
  page.on('pageerror', error => failures.push(name + ': ' + error.message));
  const button = label => page.getByRole('button', { name: label, exact: true }).filter({ visible: true });
  const settle = () => page.evaluate(async () => {
    await document.fonts.ready;
    for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
  });
  const press = async label => {
    await button(label).tap();
    await settle();
  };
  const reach = async target => {
    for (let i = 0; i < 5 && !await target.isVisible(); i++) {
      const next = page.getByTestId('phone-page-next').getByRole('button').filter({ visible: true });
      if (!await next.isVisible()) break;
      await next.tap();
      await settle();
    }
    return target;
  };
  try {
    const lesson = lessons[lessonId];
    const index = itemsOf(lesson).findIndex(item => item.screen?.id === step);
    assert(index >= 0);
    await page.addInitScript(saved => {
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem('progress/v2/' + saved.lessonId, JSON.stringify(saved));
    }, { v: 2, lessonId, revision: lesson.progressRevision, state: { ...startState, index }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + lessonId + '?from=learn', origin).href);
    await page.getByTestId('lesson-step-' + lessonId + '-' + step).waitFor();
    await settle();
    if (exam) {
      const gradient = page.getByRole('radio', { name: '−1 m/s²', exact: true });
      await (await reach(gradient)).tap();
      await press('Check');
      await press('Next part');
    }
    for (const chip of chips) {
      await reach(button(chip));
      await press(chip);
    }
    // Reload can interrupt the reveal at any time. Sample animation frames
    // against the physics, not just the final value or the accessible name.
    await page.evaluate(() => {
      const samples = [];
      const sample = () => {
        for (const node of document.querySelectorAll('[aria-live="polite"][aria-label]')) {
          const spoken = node.getAttribute('aria-label').replace(/\s+/g, ' ');
          if (!spoken.includes(' = ') || !node.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
          const box = node.getBoundingClientRect();
          if (box.width && box.height && box.bottom > 0 && box.top < innerHeight) {
            const page = node.closest('[data-testid="phone-page-body"]').getBoundingClientRect();
            samples.push([spoken, node.innerText.trim().replace(/\s+/g, ' '), box.top,
              box.top >= page.top - 1 && box.bottom <= page.bottom + 1]);
          }
        }
        window.frame = requestAnimationFrame(sample);
      };
      window.samples = samples;
      sample();
    });
    await press('Check');
    await page.getByTestId('answer-feedback-panel').waitFor();
    await button(exam ? 'Next part' : 'Continue').waitFor();
    await settle();
    const seen = await page.evaluate(() => {
      cancelAnimationFrame(window.frame);
      return window.samples;
    });
    const readings = [...new Set(seen.map(([, value]) => value))];
    assert(seen.length > 0, 'No visible result sampled');
    assert.deepEqual(readings, [result], 'Incorrect transient value: ' + readings.join(' → '));
    assert(seen.every(([spoken, value]) => spoken === value), 'Spoken and displayed result disagree');
    assert(seen.every(([, , , fits]) => fits), 'Result clipped by the footer');
    const y = seen.map(([, , top]) => top);
    assert(Math.max(...y) - Math.min(...y) <= 1, 'Result moved when the verdict arrived');
    assert(await page.getByText(result, { exact: true }).isVisible(), 'Checked equation paged away');
    const state = await page.evaluate(id => JSON.parse(localStorage.getItem('progress/v2/' + id)).state, lessonId);
    if (exam) assert.deepEqual(state.marks[step + '.displacement'], [chips[1] === '8 m' ? 2 : 1, 2]);
    else assert.equal(state.outcomes[step], 'independent');
    console.log('PASS', name, result, seen.length, 'visible frames');
  } catch (error) {
    failures.push(name + ': ' + error.message);
  } finally {
    await page.close();
  }
}

try {
  // 6 − 8 = −2. The second test checks the corrected board after a partial answer.
  for (const width of [320, 390]) {
    for (const last of ['8 m', '4 m']) {
      await check('velocity-graph', 'greenhouse-cart', ['6 m', last], 'Δx = −2 m', true, width === 320 && last === '4 m', width);
    }
  }
  for (const reduced of [false, true]) {
    await check('momentum', 'skaters', ['50 kg', '−4.0 m s⁻¹', '70 kg', '+3.0 m s⁻¹'], 'Σp = 10.0 kg m s⁻¹', false, reduced);
  }
} finally {
  await browser.close();
}
assert.deepEqual(failures, []);
