// Verify the same self-marked response through the actual lesson player.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8648');
assert.ok(['127.0.0.1', 'localhost'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const folder = process.env.QA_SHOTS;
if (folder) mkdirSync(folder, { recursive: true });
const filter = new RegExp(process.env.QA_FILTER || '.');

const id = 'constant-acceleration', part = 'assume', key = 'progress/v2/' + id;
const lesson = lessons[id], items = itemsOf(lesson);
const index = items.findIndex(it => it.screen?.id === part);
assert.ok(index >= 0);
const profiles = [
  { width: 320, height: 568, colorScheme: 'dark', reducedMotion: 'reduce', self: true },
  { width: 320, height: 568, colorScheme: 'light', reducedMotion: 'no-preference', self: false },
  { width: 390, height: 844, colorScheme: 'light', reducedMotion: 'no-preference', self: true },
  { width: 390, height: 844, colorScheme: 'dark', reducedMotion: 'reduce', self: false },
  { width: 320, height: 568, colorScheme: 'dark', reducedMotion: 'no-preference', self: false, large: true },
];
const failures = [], tags = [];

async function grade(profile, tag) {
  const { width, height, colorScheme, reducedMotion, self, large } = profile;
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => failures.push(tag + ': ' + e.message));
  const exact = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const forward = page.getByRole('button', { name: /^(Next part|View next part)$/ }).filter({ visible: true });
  const trace = page.getByTestId('assume-trace');
  const compare = page.getByTestId('assume-trace-compare');
  const field = page.getByRole('textbox', { name: 'Your explanation' }).filter({ visible: true });
  const player = page.getByTestId('lesson-step-' + id + '-' + part);
  const draft = self ? 'The slope changes. Displacement is the signed area under the observed trace.' : 'The endpoints are all I need to know.';
  const stance = self ? 'independent' : 'revealed';
  const save = () => page.evaluate(k => JSON.parse(localStorage[k]).state, key);
  const settle = () => page.evaluate(async () => { await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
  const snap = async name => { if (folder) await page.screenshot({ path: join(folder, tag + '-' + name + '.png') }); };
  async function seek(node, next = forward) {
    for (let turn = 0; turn < 7; turn++) {
      await settle();
      if (await node.isVisible()) return;
      if (!await next.isVisible() || !await next.isEnabled()) break;
      await next.tap();
    }
    await node.waitFor();
  }
  async function assertExposed(control, label) {
    // A Playwright tap can silently scroll a partially clipped control into
    // view. Require the real viewport hit before dispatching that input.
    const geometry = await control.evaluate(el => {
      const r = el.getBoundingClientRect();
      const p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { x:r.left, y:r.top, width:r.width, height:r.height,
        usable: !!p && el.contains(p) && r.top >= -1 && r.bottom <= innerHeight+1 };
    });
    assert.ok(geometry.usable && geometry.height >= 43.5, label + ' is clipped: ' + JSON.stringify(geometry));
  }
  async function plainBeforeMark() {
    assert.equal(await compare.count(), 0, 'comparison mounted before the self-mark');
    assert.equal(await exact('Why?').count(), 0);
    const words = await player.innerText();
    assert.doesNotMatch(words, /\b(?:3|6|9)\s*m\b(?!\s*(?:\/\s*s|s[⁻−-]))/u, 'worked distance exposed before the self-mark');
    const ink = await trace.getAttribute('aria-label');
    if (ink) assert.doesNotMatch(ink, /chord|straight.line|overestimate|nonconstant|displacement/i);
  }
  async function assertReasonFits() {
    const reason = compare.getByText(/(?:Changing slope|Slope changes)/i);
    const clipped = await reason.evaluate(el => {
      const r = el.getBoundingClientRect();
      let top = 0, bottom = innerHeight;
      for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
        const rect = node.getBoundingClientRect();
        if (/(auto|scroll|clip|hidden)/.test(getComputedStyle(node).overflowY)) {
          top = Math.max(top, rect.top);
          bottom = Math.min(bottom, rect.bottom);
        }
      }
      return Math.max(0, top - r.top, r.bottom - bottom);
    });
    assert.ok(clipped < 2, 'Why reasoning is offscreen without scrolling: ' + clipped);
  }
  async function geometry() {
    return compare.locator('svg').first().evaluate(svg => [...svg.querySelectorAll('path,line,polygon,rect')]
      .map(e => ['d', 'x1', 'y1', 'x2', 'y2', 'fill', 'stroke', 'stroke-dasharray', 'opacity'].map(k => e.getAttribute(k)).join('/')).join('|'));
  }
  const route = () => page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
  try {
    await page.addInitScript(({ saved, key, large }) => {
      if (!sessionStorage.getItem('curved-trace-prepared')) {
        sessionStorage.setItem('curved-trace-prepared', '1');
        localStorage.setItem(key, JSON.stringify(saved));
        localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      }
      if (large) document.addEventListener('DOMContentLoaded', () => {
        const style = document.createElement('style');
        style.textContent = '[dir=auto]{font-size:29px!important;line-height:37px!important}';
        document.head.append(style);
      }, { once: true });
    }, { saved: { v: 2, lessonId: id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() }, key, large: !!large });
    await route();
    await player.waitFor();
    await settle();
    assert.ok(await trace.isVisible(), 'the sensor trace is missing on the initial question');
    if (!large) {
      assert.ok(await field.isVisible(), 'the observed trace and answer field were separated at normal type');
      assert.equal(await page.getByTestId('phone-page-indicator').count(), 0);
    }
    await plainBeforeMark();
    await snap('question');
    await seek(field);
    await field.fill(draft);
    await field.blur();
    await page.waitForFunction(({ key, part, draft }) => JSON.parse(localStorage[key]).state.picks[part]?.includes(draft), { key, part, draft });
    await page.reload();
    await player.waitFor();
    await plainBeforeMark();
    await seek(field);
    assert.equal(await field.inputValue(), draft);
    await seek(exact('Compare with mark point'));
    await exact('Compare with mark point').tap();
    const selfMark = exact(self ? 'My explanation covers this' : 'I missed this point');
    await seek(selfMark);
    await plainBeforeMark();
    assert.equal((await save()).outcomes[part], undefined, 'opening the rubric graded a written answer');
    await snap('mark-point');
    await assertExposed(selfMark, 'Self-mark choice');
    await selfMark.tap();
    const verdict = page.getByRole('heading', { name: 'Self-assessed · ' + (self ? '1/1' : '0/1'), exact: true });
    await verdict.waitFor();
    const scored = await save();
    assert.equal(scored.outcomes[part], stance);
    assert.equal(scored.index, index);

    const why = exact('Why?');
    await why.tap();
    const dialog = page.getByTestId('answer-explanation');
    await dialog.waitFor();
    await settle();
    assert.ok(await compare.isVisible(), 'Why did not go directly to the curve comparison');
    const mode = label => dialog.getByRole('button', { name: label, exact: true })
      .or(dialog.getByRole('radio', { name: label, exact: true }));
    assert.match(await compare.innerText(), /\b6\s*m\b(?!\s*\/\s*s)/u);
    const actual = await geometry();
    await assertExposed(mode('Straight line'), 'Straight-line control');
    await mode('Straight line').tap();
    await settle();
    assert.match(await compare.innerText(), /\b9\s*m\b/u);
    await assertReasonFits();
    assert.notEqual(await geometry(), actual, 'switching the model did not change the trace or the shaded area');
    await snap('straight');
    await assertExposed(mode('Observed curve'), 'Observed-curve control');
    await mode('Observed curve').tap();
    await settle();
    assert.equal(await geometry(), actual);
    await assertReasonFits();
    await snap('observed');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await why.evaluate(el => el === document.activeElement), 'Why did not restore keyboard focus');
    const checked = await save();
    for (const k of ['index', 'picks', 'outcomes', 'marks', 'wrong']) assert.deepEqual(checked[k], scored[k]);
    await page.reload();
    await verdict.waitFor();
    assert.equal((await save()).outcomes[part], stance);
    await exact('Continue').tap();
    await page.getByTestId('lesson-step-' + id + '-' + items[index + 1].screen.id).waitFor();
    console.log('PASS ' + tag);
  } catch (e) {
    failures.push(tag + ': ' + e.message);
    console.error('FAIL', tag, e.message.slice(0, 330));
    await snap('fail');
  } finally { await page.close(); }
}

try {
  for (const profile of profiles) {
    const tag = [profile.width, profile.reducedMotion === 'reduce' ? 'still' : 'motion',
      profile.self ? 'met' : 'missed', profile.large ? 'large' : 'default'].join('-');
    if (!filter.test(tag)) continue;
    tags.push(tag);
    await grade(profile, tag);
  }
} finally { await browser.close(); }
assert.ok(tags.length);
assert.deepEqual(failures, []);
