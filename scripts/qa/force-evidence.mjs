// Run against a static Expo export. Only an ephemeral phone profile is seeded.
// The optional comparison after a prediction must not give or remove marks.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { forceTrial } from '../../src/lesson/forces/force-trial.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8081');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const folder = process.env.QA_SHOTS;
if (folder) mkdirSync(folder, { recursive: true });
const failures = [];
const experiments = [
  ['free-body', 'steeper'], ['f-ma', 'pull'], ['f-ma', 'coast'], ['normal-reaction', 'slider'],
  ['terminal-velocity', 'opening-run'], ['terminal-velocity', 'speeding'],
];
async function run(id, key, width) {
  const name = `${id}-${key}-${width}`;
  const lesson = lessons[id], items = itemsOf(lesson);
  const index = items.findIndex(it => it.screen?.id === key);
  const screen = learnerScreen(id, items[index].screen);
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 844 },
    hasTouch: true, isMobile: true, colorScheme: width === 320 ? 'dark' : 'light',
    reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.on('pageerror', e => failures.push([name, e.message]));
  page.setDefaultTimeout(4000);
  const button = label => page.getByRole('button', { name: label, exact: true });
  const option = correct => page.getByRole('radio', {
    name: screen.question.options.find(o => !!o.correct === correct).label, exact: true,
  });
  const capture = async suffix => folder && page.screenshot({ path: join(folder, name + '-' + suffix + '.png') });
  const fit = async () => {
    await page.waitForTimeout(width === 320 ? 120 : 210);
    assert.equal(await page.getByTestId('phone-page-fallback').count(), 0, 'scroll fallback');
    const spill = await page.getByTestId('phone-page-body').evaluate(e =>
      Math.max(e.scrollWidth - e.clientWidth, e.scrollHeight - e.clientHeight));
    assert.ok(spill <= 2, 'overflow ' + spill);
  };
  const seek = async target => {
    await fit();
    for (let i = 0; i < 5 && !await target.isVisible() && await button('Next part').isVisible(); i++) {
      await button('Next part').tap();
      await fit();
    }
    await target.waitFor();
  };
  const verifyMarks = async () => {
    const saved = await page.evaluate(id => JSON.parse(localStorage['progress/v2/' + id]).state, id);
    assert.equal(saved.index, index);
    for (const k of ['outcomes', 'wrong', 'picks']) assert.deepEqual(saved[k], {});
  };
  try {
    await page.addInitScript(saved => {
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
      localStorage['progress/v2/' + saved.lessonId] = JSON.stringify(saved);
    }, { v: 2, lessonId: id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=learn', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + key).waitFor();
    await page.evaluate(() => document.fonts.ready);
    if (process.env.QA_LARGE) await page.addStyleTag({ content:
      '[data-testid="phone-page-body"] div[dir="auto"] {font-size:23px!important;line-height:32px!important;}' });
    const slider = page.getByRole('slider');
    await seek(slider);
    const go = button('Go to question');
    assert.ok(await go.isDisabled());
    await slider.press(key === 'pull' ? 'Home' : 'End');
    const value = Number(await slider.getAttribute('aria-valuenow'));
    const trial = forceTrial(screen, value);
    await go.tap();
    await seek(option(false));
    assert.equal(await button(trial.action).count(), 0, 'the test must follow a prediction');
    await capture('prompt');
    await option(false).tap();
    const test = button(trial.action);
    await seek(test);
    assert.ok(!await button('Continue').isVisible() || await button('Continue').isDisabled());
    await capture('wrong');
    await test.tap();
    const drawing = page.getByTestId('force-comparison');
    await seek(drawing);
    const geometry = () => drawing.evaluate(node =>
      [...node.querySelectorAll('path,line,rect,circle,g')].map(e =>
        ['d', 'transform', 'width', 'height', 'cx', 'cy', 'x1', 'y1', 'x2', 'y2'].map(k => e.getAttribute(k))).flat().join('|'));
    const initial = trial.initial ?? 0;
    const [active, other] = [initial, 1 - initial].map(i => button(trial.cases[i].label));
    assert.equal(await active.getAttribute('aria-pressed'), 'true');
    const before = await geometry();
    if (!process.env.QA_LARGE) assert.equal(await page.getByTestId('phone-page-indicator').count(), 0, 'comparison split');
    await capture('trial');
    await other.tap();
    await fit();
    assert.equal(await other.getAttribute('aria-pressed'), 'true');
    assert.notEqual(await geometry(), before, 'only a caption changed');
    await capture('switch');
    await seek(page.getByText(trial.cases[1 - initial].reason, { exact: true }));
    await verifyMarks();
    await seek(button('Back to question'));
    await button('Back to question').tap();
    if (key === 'coast') {
      // The verdict has a true Retry button. Reopen choices; the missed
      // option stays unavailable even after a trip to the comparison.
      await seek(button('Try again'));
      await button('Try again').tap();
    }
    await seek(option(true));
    const miss = page.getByRole('radio', { name: screen.question.options.find(o => !o.correct).label + (key === 'coast' ? '' : ', incorrect'), exact: true });
    assert.ok(await miss.isDisabled(), 'miss forgotten after experiment');
    await option(true).tap();
    await seek(test);
    assert.ok(await button('Continue').isEnabled());
    if (!process.env.QA_LARGE) assert.equal(await page.getByTestId('phone-page-indicator').count(), 0, 'receipt split');
    await capture('solved');
    await test.tap();
    await seek(button('Back to question'));
    await button('Back to question').tap();
    await seek(button('Continue'));
    await verifyMarks();
    await button('Continue').tap();
    const next = items[index + 1].screen?.id ?? 'check-intro';
    await page.getByTestId('lesson-step-' + id + '-' + next).waitFor();
    console.log('PASS', name, value, 'wrong, comparison, retry, correct, comparison, next', next);
  } catch (e) {
    failures.push([name, e.message.slice(0, 250)]);
    console.error(name, e.stack.slice(0, 550));
    await capture('failure');
  } finally { await page.close(); }
}
try {
  for (const [id, key] of experiments) {
    if (process.env.QA_FILTER && !new RegExp(process.env.QA_FILTER).test(key)) continue;
    for (const width of [320, 390]) await run(id, key, width);
  }
} finally { await browser.close(); }
assert.deepEqual(failures, []);
