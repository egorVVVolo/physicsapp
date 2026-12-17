// Exercise the actual Momentum station at its player checkpoint. Whole
// Learn journeys and prior-artifact upgrades are separate acceptance checks.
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

const id = 'momentum', station = 'bounce', estimate = 'hook-again', key = 'progress/v2/' + id;
const lesson = lessons[id], items = itemsOf(lesson);
const index = items.findIndex(it => it.screen?.id === station);
assert.equal(items[index + 1]?.screen.id, estimate);
const profiles = [
  { width: 320, dark: true, still: true, order: 'stop-first', touch: true },
  { width: 320, order: 'rebound-first' },
  { width: 390, order: 'stop-first' },
  { width: 390, dark: true, still: true, order: 'rebound-first' },
  { width: 320, dark: true, still: true, order: 'rebound-first', large: true },
  { width: 320, order: 'stop-first', large: true },
  { width: 1366, height: 768, desktop: true, still: true, order: 'rebound-first', },
];
const failures = [], tags = [];

async function grade({ width, height, dark, still, order, large, touch, desktop }, tag) {
  const page = await browser.newPage({ viewport: { width, height: height ?? (width === 320 ? 568 : 844) },
    colorScheme: dark ? 'dark' : 'light', reducedMotion: still ? 'reduce' : 'no-preference', isMobile: !desktop, hasTouch: !desktop });
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => failures.push(tag + ': ' + e.message));
  const exact = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const forward = page.getByRole('button', { name: /^(Next part|View next part)$/ }).filter({ visible: true });
  const slider = name => page.getByRole('slider', { name, exact: true }).filter({ visible: true });
  const speed = slider('Bounce speed');
  const advance = exact('Go to question');
  const player = page.getByTestId('lesson-step-' + id + '-' + station);
  const assessment = page.getByTestId('lesson-step-' + id + '-' + estimate);
  const question = page.getByRole('heading', { name: /Which setting changes A’s momentum the most/i }).filter({ visible: true });
  const save = () => page.evaluate(k => JSON.parse(localStorage[k]).state, key);
  const packet = () => page.evaluate(k => localStorage[k], key);
  const settle = () => page.evaluate(async () => { await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
  const snap = async name => { if (folder) await page.screenshot({ path: join(folder, tag + '-' + name + '.png') }); };
  async function seek(node) {
    for (let turn = 0; turn < 7; turn++) {
      await settle();
      if (await node.isVisible()) return;
      if (!await forward.isVisible() || !await forward.isEnabled()) break;
      if (desktop) await forward.press('Enter');
      else await forward.tap();
    }
    await node.waitFor();
  }
  async function tap(control) {
    await seek(control);
    const geometry = await control.evaluate(el => {
      const r = el.getBoundingClientRect();
      const p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { x:r.left, y:r.top, width:r.width, height:r.height,
        usable: !!p && el.contains(p) && r.top >= -1 && r.bottom <= innerHeight+1 };
    });
    assert.ok(geometry.usable && geometry.height >= 43.5, 'clipped action: ' + JSON.stringify(geometry));
    if (desktop) await control.press('Enter');
    else await control.tap();
    await settle();
  }
  async function setting(expected, input) {
    await seek(speed);
    if (touch) {
      const r = await speed.boundingBox();
      const x = r.x + 15 + (r.width - 30) * expected / 1.5, y = r.y + r.height / 2;
      assert.ok(await speed.evaluate((el, point) => el.contains(document.elementFromPoint(point.x, point.y)), { x, y }),
        'the slider endpoint was not hit-testable');
      await page.touchscreen.tap(x, y);
    } else {
      for (const key of input) await speed.press(key);
    }
    await settle();
    assert.equal(Number(await speed.getAttribute('aria-valuenow')), expected);
  }
  async function gate(open) {
    await seek(advance);
    assert.equal(await advance.isEnabled(), open, open ? 'both endpoint readings did not unlock the question' :
      'the question could be opened before comparing both endpoint readings');
    assert.equal(await question.count(), 0, 'question exposed on the model before Go');
  }
  function signed(text, number) {
    const token = number.toFixed(2).replace('-', '[-−]');
    return new RegExp('(?:Δp\\s*=|Change)\\s*' + token.replace('.', '\\.') + '(?![\\d.])', 'iu').test(text);
  }
  async function expectReading(value) {
    const drawing = page.getByRole('img', { name: /Right, towards the wall, is positive/i }).filter({ visible: true });
    await seek(drawing);
    const spoken = await drawing.getAttribute('aria-label') || '';
    const ink = await drawing.evaluate(svg => [...svg.querySelectorAll('text')].map(e => e.textContent).join(' '));
    if (value === 0 || value === 1.5) {
      const deltaP = value === 0 ? -1.2 : -2.4;
      assert.ok(signed(ink, deltaP) && signed(spoken, deltaP), 'one endpoint lacked its real Δp in visual or accessible ink');
    } else {
      assert.doesNotMatch(ink, /Δp\s*=\s*[+-−]?\d/u, 'an intermediate result was printed');
      assert.doesNotMatch(spoken, /(?:Δp\s*=|Change)\s*[+-−]?\d/iu, 'an intermediate result was read out');
    }
    return { spoken, ink };
  }
  const route = () => page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
  try {
    await page.addInitScript(({ saved, key, large }) => {
      // Lens into the real first rendered controls, not a Playwright action
      // that waits for the authored view to settle.
      window.qaReboundOpening = [];
      const observe = () => {
        const panel = document.querySelector('[data-testid="lesson-step-momentum-bounce"]');
        const ruler = panel?.querySelector('[role="slider"][aria-label="Bounce speed"]');
        const r = ruler?.getBoundingClientRect();
        const hit = r && ruler.getAttribute('aria-disabled') !== 'true' &&
          ruler.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
        if (hit && window.qaReboundOpening.length < 12) {
          const ink = panel.querySelector('[data-testid="rebound-ledger-reading"]');
          window.qaReboundOpening.push({ y: r.top, ink: Boolean(ink?.checkVisibility({ opacityProperty: true }) &&
            ink.getBoundingClientRect().width > 0) });
        }
        if (window.qaReboundOpening.length < 12) requestAnimationFrame(observe);
      };
      requestAnimationFrame(observe);
      if (!sessionStorage.getItem('momentum-bounce-prepared')) {
        sessionStorage.setItem('momentum-bounce-prepared', '1');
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
    await speed.waitFor();
    assert.ok(await player.getByRole('heading', { name: 'Compare Δp' }).isVisible(), 'cue isolated from the live apparatus');
    assert.ok(await player.getByRole('img', { name: /Right, towards the wall, is positive/i }).isVisible(), 'reading isolated from the control');
    assert.equal(await player.getByTestId('phone-page-indicator').count(), 0, 'model, directions and slider should fit without paging');
    const raw = await packet();
    if (!large) {
      assert.equal(await page.getByTestId('phone-page-indicator').count(), 0, 'ordinary model split into phone parts');
      const opening = await page.evaluate(() => window.qaReboundOpening);
      assert.ok(opening.length && opening[0].ink, 'the first actionable ruler had no reading on the shared scale');
      assert.ok(opening.every(f => f.ink && Math.abs(f.y - opening[0].y) < 1.5),
        'the ruler moved or lost its reading on opening: ' + JSON.stringify(opening));
    }

    // Old behavior allowed this at one small motion; neither endpoint has
    // been selected. Try the disabled coordinate as a real learner.
    await setting(0.1, ['ArrowRight']);
    await gate(false);
    const r = await advance.boundingBox();
    if (desktop) await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    else await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
    assert.equal(await question.count(), 0);
    await expectReading(0.1);
    await snap('one-tick');

    if (order === 'stop-first') {
      await setting(0, ['Home']);
      await expectReading(0);
    } else {
      await setting(1.5, ['End']);
      await expectReading(1.5);
    }
    await gate(false);
    await setting(1, order === 'stop-first' ? ['PageUp'] : Array(5).fill('ArrowLeft'));
    await expectReading(1);
    await snap('intermediate');
    await gate(false);
    if (order === 'stop-first') {
      await setting(1.5, ['End']);
      await expectReading(1.5);
    } else {
      // Home selects a genuinely different endpoint here; the earlier
      // intermediate change must not have manufactured this observation.
      await setting(0, ['Home']);
      await expectReading(0);
    }
    await gate(true);
    await snap('both');
    assert.equal(await packet(), raw, 'exploration wrote a saved decision');

    await tap(advance);
    await question.waitFor();
    const wrong = page.getByRole('radio', { name: 'Stopping dead', exact: true }).filter({ visible: true });
    await tap(wrong);
    const retry = exact('Back to the model');
    await seek(retry);
    assert.match(await retry.innerText(), /Not quite/);
    await tap(retry);
    await expectReading(order === 'stop-first' ? 1.5 : 0);
    if (!desktop) await advance.tap({ trial: true });
    await gate(true);
    await tap(advance);
    await question.waitFor();
    const right = page.getByRole('radio', { name: 'Bouncing back as fast as it came', exact: true }).filter({ visible: true });
    await tap(right);
    assert.equal(await packet(), raw, 'answering the observation question assigned a saved result');
    await tap(exact('Continue'));
    await assessment.waitFor();
    await settle();
    assert.equal((await save()).outcomes[station], undefined);
    assert.equal((await save()).outcomes[estimate], undefined);
    assert.doesNotMatch(await assessment.innerText(), /Δp\s*=\s*[−-]2\.00/u, 'the new estimate already pictured the correct answer');
    const inputs = assessment.getByTestId('signed-velocity-ledger');
    assert.ok(await inputs.isVisible(), 'signed velocities must stay with the ruler');
    assert.match(await inputs.innerText(), /Right is positive[\s\S]*\+1\.5\s*m\/s[\s\S]*−1\.0\s*m\/s/u);
    const change = slider("Change in A's momentum");
    await change.waitFor();
    assert.ok(await exact('Check').isVisible(), 'estimate must keep the actual Check action in reach');
    assert.equal(Number(await change.getAttribute('aria-valuenow')), -1);
    await change.press('PageDown');
    assert.equal(Number(await change.getAttribute('aria-valuenow')), -2);
    await tap(exact('Check'));
    await page.waitForFunction(({ key, estimate }) => JSON.parse(localStorage[key]).state.outcomes[estimate] === 'independent', { key, estimate });
    const recorded = await save();
    assert.equal(recorded.estimateChecks[estimate], -2);
    assert.equal(recorded.outcomes[station], undefined);
    await page.reload();
    await assessment.waitFor();
    assert.equal((await save()).estimateChecks[estimate], -2);
    console.log('PASS ' + tag);
  } catch (e) {
    failures.push(tag + ': ' + e.message);
    console.error('FAIL', tag, e.message.slice(0, 330));
    await snap('fail');
  } finally { await page.close(); }
}

try {
  for (const p of profiles) {
    const tag = [p.width, p.order, p.still ? 'still' : 'motion', p.large ? 'large' : 'default'].join('-');
    if (!filter.test(tag)) continue;
    tags.push(tag);
    await grade(p, tag);
  }
} finally { await browser.close(); }
assert.ok(tags.length);
assert.deepEqual(failures, []);
