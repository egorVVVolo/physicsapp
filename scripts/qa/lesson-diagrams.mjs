// SVG text grows to a readable minimum at narrow widths. A vector drawing
// can fit its page even when its enlarged labels collide or leave its viewBox.
// Include the second page of Why and the extremes of live slider diagrams.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8143');
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

const cases = [
  ['free-body/motion', 'checked'], ['free-body/friction', 'checked'], ['f-ma/pull', 'adjust'],
  ['f-ma/lab-a', 'checked'], ['f-ma/force-direction'], ['normal-reaction/contact-pair'],
  ['terminal-velocity/speeding', 'adjust'], ['terminal-velocity/chute-dir', 'checked'],
  ['momentum/head-on', 'checked'], ['moments/bar', 'checked'], ['moments/pole-error', 'checked'],
  ['balance/hook-again', 'checked'], ['ke-gpe/square', 'adjust'], ['ke-gpe/gpe'],
  ['viscosity/fall-method'], ['strain-energy/band', 'checked'],
];
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const issues = [];
let measured = 0;
function audit() {
  const box = el => el.getBoundingClientRect();
  const shown = el => !el.closest('[hidden],[inert]') && box(el).width > 0 &&
    el.checkVisibility({opacityProperty:true,visibilityProperty:true});
  const scope = document.querySelector('[data-testid="answer-explanation"]') || document;
  const figures = [...scope.querySelectorAll('svg')].filter(el => shown(el) && box(el).width >= 90);
  const flags = [];
  for (const fig of figures) {
    const f = box(fig);
    const labels = [...fig.querySelectorAll('text')].filter(shown);
    for (const [i, t] of labels.entries()) {
      const a = box(t);
      const cut = Math.max(f.left - a.left, f.top - a.top, a.right - f.right, a.bottom - f.bottom);
      if (Math.round(cut) > 2) flags.push('clipped: ' + t.textContent);
      for (const u of labels.slice(i + 1)) {
        const b = box(u);
        const dx = Math.min(a.right, b.right) - Math.max(a.left, b.left);
        const dy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (Math.round(dx) > 2 && Math.round(dy) > 2) flags.push(t.textContent + ' vs ' + u.textContent);
      }
    }
  }
  return { count: figures.length, flags };
}
async function inspect(scope, mode, width, height) {
  const [id, step] = scope.split('/');
  const lesson = lessons[id];
  const items = itemsOf(lesson);
  const index = items.findIndex(it => it.screen?.id === step);
  assert(index >= 0);
  const state = { ...startState, index, outcomes: mode === 'checked' ? { [step]: 'independent' } : {} };
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: mode === 'play' ? 'no-preference' : 'reduce' });
  page.setDefaultTimeout(4500);
  const problems = new Set();
  page.on('pageerror', e => problems.add(e.message));
  const btn = name => page.getByRole('button', { name, exact: true });
  const active = async el => await el.isVisible() && await el.isEnabled();
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  const tap = async el => { await el.tap(); await settle(); };
  let n = 0, replayed = false;
  async function check() {
    const result = await page.evaluate(audit);
    result.flags.forEach(flag => problems.add(flag));
    n += result.count;
  }
  try {
    await page.addInitScript(progress => {
      localStorage['progress/v2/' + progress.lessonId] = JSON.stringify(progress);
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
    }, { v: 2, lessonId: id, revision: lesson.progressRevision, state, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
    await settle();
    const back = btn('Previous part');
    const next = btn('View next part').or(page.getByTestId('phone-page-next').getByRole('button'));
    for (let i = 0; i < 10 && await active(back); ++i) await tap(back);
    for (let i = 0; i < 10; ++i) {
      await check();
      if (mode === 'play' && await btn('Pause the animation').isVisible()) {
        const [pause, replay] = await Promise.all([btn('Pause the animation').boundingBox(), btn('Replay').boundingBox()]);
        if (!replay || [pause, replay].some(b => b.width < 44 || b.height < 44) || replay.x + replay.width > pause.x)
          problems.add('playback targets too small or overlapping');
        await tap(btn('Pause the animation'));
        await btn('Play the animation').waitFor();
        await tap(btn('Replay'));
        await btn('Pause the animation').waitFor();
        replayed = true;
      }
      const knob = page.getByRole('slider');
      if (mode === 'adjust' && await active(knob)) {
        for (const key of ['Home', 'End']) {
          await knob.press(key); await settle(); await check();
        }
      }
      if (!await active(next)) break;
      await tap(next);
    }
    if (await active(btn('Why?'))) {
      await tap(btn('Why?'));
      const dialog = page.getByTestId('answer-explanation');
      const more = dialog.getByRole('button', { name: 'Next part' });
      for (let i = 0; i < 10; ++i) {
        await check();
        if (!await active(more)) break;
        await tap(more);
      }
    }
    if (!n) problems.add('no figure reached');
    if (mode === 'play' && !replayed) problems.add('playback controls not exercised');
    measured += n;
  } catch (e) { problems.add(e.message); } finally { await page.close(); }
  for (const flag of problems) issues.push(scope + ' @' + width + ' ' + flag);
}

try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await inspect('f-ma/pull', 'play', width, height);
    for (const [scope, mode] of cases) await inspect(scope, mode, width, height);
  }
} finally { await browser.close(); }
console.log(measured + ' rendered diagrams');
assert.deepEqual(issues, []);
