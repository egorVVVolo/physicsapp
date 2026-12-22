// Confirm that the action itself carries the check's outcome, on real
// lessons and at large text, not just a colored panel somewhere above it.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8094');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM, args: ['--no-sandbox'] });
const enlarged = touch => {
  if (touch) {
    const install = () => {
      if (!document.documentElement) return;
      const style = document.createElement('style');
      style.textContent = '*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}';
      document.documentElement.append(style);
      observer.disconnect();
    };
    const observer = new MutationObserver(install);
    observer.observe(document, { childList: true, subtree: true });
    install();
    return;
  }
  // Chromium ignores text-size-adjust on a desktop. Enlarge the actual
  // rendered React Native text nodes (not SVG geometry or the viewport).
  function adjust() {
    for (const el of document.querySelectorAll('[dir=auto]')) {
      if (el.dataset.big || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const s = getComputedStyle(el), line = parseFloat(s.lineHeight);
      el.style.fontSize = parseFloat(s.fontSize) * 1.5 + 'px';
      if (Number.isFinite(line)) el.style.lineHeight = line * 1.5 + 'px';
      el.dataset.big = '1';
    }
  }
  new MutationObserver(adjust).observe(document, { subtree: true, childList: true });
};
function loc(page, role, name) {
  return page.getByRole(role, { name, exact: true })
    .and(page.locator(':not([inert], [inert] *)')).filter({ visible: true }).first();
}
async function approach(page, target) {
  await page.evaluate(async () => { await document.fonts.ready; for (let i=0; i<10; i++) await new Promise(requestAnimationFrame); });
  for (let turn=0; turn<10 && !await target.isVisible(); turn++) {
    const next = loc(page, 'button', 'Next part').or(loc(page, 'button', 'Choose values')).first();
    if (!await next.isVisible()) break;
    await next.click();
    await page.waitForTimeout(100);
  }
  try { await target.waitFor(); } catch (error) { console.error(await page.locator('body').innerText()); throw error; }
}
async function exercise({ viewport, motion, large, theme }, lesson, step, mode) {
  const touch = viewport.width < 600;
  const context = await browser.newContext({ viewport, reducedMotion: motion,
    colorScheme: theme, isMobile: touch, hasTouch: touch });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname); });
    const index = itemsOf(lesson).findIndex(i => i.kind === 'screen' && i.screen.id === step);
    const screen = itemsOf(lesson)[index].screen;
    await page.addInitScript(({ id, index, revision }) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem('progress/v2/' + id, JSON.stringify({
        v: 2, lessonId: id, revision, updatedAt: 2,
        state: { index, outcomes: {}, picks: {}, finished: false, wrong: {}, activeMs: 100, lastAt: null },
      }));
    }, { id: lesson.id, index, revision: lesson.progressRevision });
    if (large) await page.addInitScript(enlarged, touch);
    const route = new URL(origin.pathname.replace(/\/$/, '') + '/lesson/' + lesson.id, origin);
    const button = name => typeof name === 'string' ? loc(page, 'button', name) : page.getByRole('button', { name }).filter({ visible: true }).first();
    const press = async target => {
      await approach(page, target);
      if (touch) await target.tap();
      else { await target.focus(); await page.keyboard.press('Enter'); }
    };
    const read = () => page.evaluate(id => JSON.parse(localStorage['progress/v2/' + id]).state, lesson.id);
    const check = async (label, status) => {
      const action = button(label);
      const mark = action.getByTestId('button-verdict').getByText(status, { exact: true });
      try { await mark.waitFor(); } catch (error) {
        console.error(await page.locator('body').innerText(), await read());
        throw error;
      }
      const bounds = await action.boundingBox();
      assert.ok(bounds && bounds.height >= 44 && bounds.y >= 0 && bounds.y + bounds.height <= viewport.height + 1);
      const result = await mark.evaluate(el => {
        const bounds = el.getBoundingClientRect(), button = el.closest('[role=button]');
        return [bounds.x >= 0 && bounds.right <= innerWidth && bounds.bottom <= innerHeight,
          button.getAttribute('aria-describedby'), el.id, getComputedStyle(button.firstElementChild).backgroundColor];
      });
      assert.ok(result[0], 'status is not clipped');
      assert.ok(result[1] && result[1] === result[2], 'button describes its visible status to AT');
      assert.ok(result[3], 'button is painted');
    };
    const enter = async () => {
      if (lesson.edition !== 'motion') {
        const cover = page.getByTestId('lesson-cover-' + lesson.id);
        await cover.waitFor();
        await press(cover.getByRole('button', { name: /^(Start|Continue ·|Continue$)/ }).filter({ visible: true }).first());
      }
      await button('Close the lesson').waitFor();
    };
    await page.goto(route.href, { waitUntil: 'domcontentloaded' });
    await enter();
    assert.equal(await page.getByTestId('button-verdict').count(), 0, 'unsubmitted answer has no status');
    let expected;
    if (screen.kind === 'build') {
      assert.ok(screen.choose);
      const eq = screen.choose.options.find(o => o.correct);
      await press(loc(page, 'radio', lesson.id === 'f-ma' ? 'a = (T − F) ÷ m' : eq.label));
      await press(button('Check'));
      await page.waitForTimeout(140);
      await check(/^(Check|Next part|Choose values)$/, 'Equation correct');
      assert.deepEqual((await read()).outcomes, {}, 'equation check is not the final answer');
      const values = page.locator('[aria-label="Values"]');
      const jump = button('Choose values');
      if (await jump.isVisible()) await press(jump);
      for (const id of Object.values(screen.boxes)) {
        const chip = screen.chips.find(c => c.id === id);
        await press(values.getByRole('button', { name: chip.label, exact: true }).filter({ visible: true }).first());
      }
      await press(button('Check'));
      expected = 'independent';
    } else if (step === 'photo-speed-si') {
      const field = loc(page, 'textbox', 'Value and unit');
      await approach(page, field);
      await field.fill(mode === 'correct' ? '1.2 m/s' : '0.6 m/s');
      await press(button('Check answer'));
      expected = mode === 'correct' ? 'independent' : 'revealed';
    } else {
      assert.equal(screen.kind, 'choice');
      const [a, b] = screen.options.filter(o => !o.correct);
      await press(loc(page, 'radio', a.label));
      await press(button('Check'));
      await check('Try again', 'Not quite');
      assert.deepEqual((await read()).outcomes, {}, 'retry does not settle the grade');
      await press(button('Try again'));
      assert.equal(await page.getByTestId('button-verdict').count(), 0, 'a previous miss never labels an unsubmitted choice');
      const next = mode === 'correct' ? screen.options.find(o => o.correct) : b;
      await press(loc(page, 'radio', next.label));
      await press(button('Check'));
      expected = mode === 'correct' ? 'assisted' : 'revealed';
    }
    // The photo-speed miss presents a diagnostic hint. Only Why? shows the calculation.
    const expectedLabel = mode === 'correct' ? 'Correct' : step === 'photo-speed-si' ? 'Not quite' : 'Answer shown';
    await check('Continue', expectedLabel);
    const before = await read();
    assert.equal(before.index, index);
    assert.deepEqual(before.outcomes, { [step]: expected });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await enter();
    await check('Continue', expectedLabel);
    const after = await read();
    assert.deepEqual(after.outcomes, before.outcomes);
    assert.deepEqual(after.marks, before.marks);
    assert.deepEqual(after.wrong, before.wrong);
    assert.equal(after.index, before.index);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);
    if (process.env.QA_SHOTS) {
      await page.screenshot({ path: process.env.QA_SHOTS + '/' + [viewport.width, step, mode].join('-') + '.png' });
    }
    assert.deepEqual(errors, []);
    console.log('PASS', viewport.width, large ? '150%' : '100%', motion, step, mode, expected);
  } finally { await context.close(); }
}

try {
  for (const profile of [
    { viewport: { width: 320, height: 568 }, motion: 'reduce', large: true, theme: 'dark' },
    { viewport: { width: 1024, height: 600 }, motion: 'no-preference', large: true, theme: 'light' },
    { viewport: { width: 390, height: 844 }, motion: 'no-preference', large: false, theme: 'light' },
  ]) {
    for (const step of ['photo-speed-si', 'recall-scale-trip'])
      for (const mode of ['correct', 'miss']) if (!process.env.QA_ONLY || [profile.viewport.width, step, mode].join('-') === process.env.QA_ONLY) await exercise(profile, lessons['average-speed'], step, mode);
    if (!process.env.QA_ONLY || process.env.QA_ONLY === [profile.viewport.width, 'first-a', 'correct'].join('-'))
      await exercise(profile, lessons['f-ma'], 'first-a', 'correct');
  }
} finally { await browser.close(); }
