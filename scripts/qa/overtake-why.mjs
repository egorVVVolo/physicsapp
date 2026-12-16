// Exercise the graded numeric response at its real player checkpoint.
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

const id = 'another-seat', part = 'overtake', key = 'progress/v2/' + id;
const lesson = lessons[id], items = itemsOf(lesson);
const index = items.findIndex(it => it.screen?.id === part);
assert.ok(index >= 0);
const profiles = [
  { width: 320, dark: true, still: true, entry: '4 s', rear: -20 },
  { width: 390, entry: '10 s', rear: 40 },
  { width: 320, large: true, entry: '3 s', rear: -30 },
  { width: 390, dark: true, still: true, entry: '6.0005 s', accepted: true },
  { width: 320, still: true, entry: '0 s', rear: -60 },
  { width: 390, dark: true, entry: '12 s', rear: 60 },
  { width: 320, entry: '4 m' },
  { width: 390, still: true, entry: '4' },
  { width: 320, dark: true, still: true, entry: '-1 s' },
  { width: 390, entry: '5000 s' },
  { width: 320, entry: '1e999 s', malformed: true },
];
const failures = [], tags = [];

async function grade({ width, dark, still, large, entry, rear, accepted, malformed }, tag) {
  const page = await browser.newPage({ viewport: { width, height: width === 320 ? 568 : 844 },
    colorScheme: dark ? 'dark' : 'light', reducedMotion: still ? 'reduce' : 'no-preference', isMobile: true, hasTouch: true });
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => failures.push(tag + ': ' + e.message));
  const exact = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const forward = page.getByRole('button', { name: /^(Next part|View next part)$/ }).filter({ visible: true });
  const field = page.getByRole('textbox', { name: 'Value and unit' }).filter({ visible: true });
  const player = page.getByTestId('lesson-step-' + id + '-' + part);
  const worked = page.getByTestId('overtake-why');
  const dialog = page.getByTestId('answer-explanation');
  const check = exact('Check answer');
  const why = exact('Why?');
  const readout = worked.getByTestId('overtake-why-reading');
  const save = () => page.evaluate(k => JSON.parse(localStorage[k]).state, key);
  const settle = () => page.evaluate(async () => { await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
  const snap = async name => { if (folder) await page.screenshot({ path: join(folder, tag + '-' + name + '.png') }); };
  async function seek(node) {
    for (let turn = 0; turn < 7; turn++) {
      await settle();
      if (await node.isVisible()) return;
      if (!await forward.isVisible() || !await forward.isEnabled()) break;
      await forward.tap();
    }
    await node.waitFor();
  }
  async function assertExposed(control, label) {
    const geometry = await control.evaluate(el => {
      const r = el.getBoundingClientRect();
      const p = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { x:r.left, y:r.top, width:r.width, height:r.height,
        usable: !!p && el.contains(p) && r.top >= -1 && r.bottom <= innerHeight+1 };
    });
    assert.ok(geometry.usable && geometry.height >= 43.5, label + ' is clipped: ' + JSON.stringify(geometry));
  }
  async function plainBeforeGrade() {
    assert.equal(await worked.count(), 0, 'a worked snapshot mounted before the check');
    assert.equal(await why.count(), 0);
    assert.equal((await save()).outcomes[part], undefined);
  }
  const measurement = async () => {
    const plot = worked.getByTestId('overtake-why-plot');
    const attr = (node, name) => node.getAttribute(name).then(Number);
    const back = await attr(plot.getByTestId('overtake-why-rear'), 'x1');
    const cyclist = await attr(plot.getByTestId('overtake-why-cyclist'), 'cx');
    const train = await attr(plot.getByTestId('overtake-why-train'), 'width');
    assert.ok(train > 0);
    // One scale for train, rear marker and rider: the train is 60 m long.
    return { signed: 60 * (back - cyclist) / train, cyclist, train, box: await plot.boundingBox(),
      description: await plot.getAttribute('aria-label') };
  };
  async function assertPicture(expected, elapsed) {
    const m = await measurement();
    assert.ok(Math.abs(m.signed - expected) < 1e-7, 'SVG rear position mismatch: ' + JSON.stringify(m));
    assert.match(m.description || '', new RegExp('at ' + elapsed + ' seconds', 'i'));
    assert.match(m.description || '', expected < 0 ? /behind the cyclist/i : expected > 0 ? /ahead of the cyclist/i : /level with the cyclist/i);
    const expectedReading = expected === 0 ? '0' : expected < 0 ? '−' + -expected : '+' + expected;
    assert.ok((await readout.innerText()).replaceAll('\u00a0', ' ').includes('Rear ' + expectedReading + ' m'));
    return m;
  }
  const route = () => page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
  try {
    await page.addInitScript(({ saved, key, large }) => {
      if (!sessionStorage.getItem('overtake-why-prepared')) {
        sessionStorage.setItem('overtake-why-prepared', '1');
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
    await plainBeforeGrade();
    await seek(field);
    await field.fill(entry);
    await field.blur();
    await page.waitForFunction(({ key, part, entry }) => JSON.parse(localStorage[key]).state.picks[part]?.includes(entry),
      { key, part, entry });
    await page.reload();
    await player.waitFor();
    await plainBeforeGrade();
    await seek(field);
    assert.equal(await field.inputValue(), entry);
    await seek(check);
    await snap('draft');
    if (malformed) {
      assert.equal(await check.isEnabled(), false, 'a non-finite entry enabled Check');
      console.log('PASS ' + tag);
      return;
    }
    await assertExposed(check, 'Check action');
    await check.tap();
    const stance = accepted ? 'independent' : 'revealed';
    await page.waitForFunction(({ key, part, stance }) => JSON.parse(localStorage[key]).state.outcomes[part] === stance, { key, part, stance });
    const scored = await save();
    assert.equal(scored.index, index);
    assert.deepEqual(scored.marks[part], [accepted ? 1 : 0, 1]);
    if (!accepted) assert.equal(scored.wrong[part].at(-1), entry);
    await seek(why);
    await why.tap();
    await dialog.waitFor();
    await settle();
    const yours = dialog.getByRole('button', { name: 'Your time', exact: true });
    const level = dialog.getByRole('button', { name: 'Rear level', exact: true });
    if (accepted || rear !== undefined) {
      assert.ok(await worked.isVisible(), 'Why did not go directly to the rider-frame evidence');
      const observed = await assertPicture(rear ?? 0, rear === undefined ? 6 : Number.parseFloat(entry));
      const reason = worked.getByText('The rear starts 60 m back and gains 10 m each second.', { exact: true });
      const reasonClip = await reason.evaluate(el => {
        const r = el.getBoundingClientRect();
        let top = 0, bottom = innerHeight;
        for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
          const bounds = node.getBoundingClientRect();
          if (/(auto|scroll|clip|hidden)/.test(getComputedStyle(node).overflowY)) {
            top = Math.max(top, bounds.top); bottom = Math.min(bottom, bounds.bottom);
          }
        }
        return Math.max(0, top - r.top, r.bottom - bottom);
      });
      assert.ok(reasonClip < 2, 'The reason is clipped without scrolling: ' + reasonClip);
      await snap('checked');
      if (rear !== undefined) {
        await assertExposed(level, 'Rear-level control');
        await level.tap();
        await settle();
        const aligned = await assertPicture(0, 6);
        assert.equal(aligned.cyclist, observed.cyclist, 'the cyclist moved between views');
        assert.equal(aligned.train, observed.train, 'the scale changed between views');
        assert.deepEqual(aligned.box, observed.box, 'the apparatus moved between views');
        await snap('level');
        await assertExposed(yours, 'Own-time control');
        await yours.tap();
        await assertPicture(rear, Number.parseFloat(entry));
      } else {
        assert.equal(await yours.count(), 0, 'an accepted rounded input was shown as literal alignment');
        assert.equal(await level.count(), 0, 'an accepted input offers duplicate snapshots');
      }
    } else {
      assert.equal(await worked.count(), 0, 'an unsafe or unrecognised value produced a made-up seconds snapshot');
      assert.match(await dialog.innerText(), /10\s*m\s*\/\s*s|10\s*m\s*s[⁻−-]/u, 'the original explanation was lost');
      await snap('fallback');
    }
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    assert.ok(await why.evaluate(el => el === document.activeElement), 'Why did not restore keyboard focus');
    for (const k of ['index', 'picks', 'outcomes', 'marks', 'wrong']) assert.deepEqual((await save())[k], scored[k]);
    await page.reload();
    await player.waitFor();
    assert.equal((await save()).outcomes[part], stance);
    await seek(why);
    await why.tap();
    await dialog.waitFor();
    if (accepted || rear !== undefined) await assertPicture(rear ?? 0, rear === undefined ? 6 : Number.parseFloat(entry));
    else assert.equal(await worked.count(), 0);
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await seek(exact('Continue'));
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
  for (const p of profiles) {
    const tag = [p.width, p.entry.replaceAll(' ', '-'), p.large ? 'large' : 'default'].join('-');
    if (!filter.test(tag)) continue;
    tags.push(tag);
    await grade(p, tag);
  }
} finally { await browser.close(); }
assert.ok(tags.length);
assert.deepEqual(failures, []);
