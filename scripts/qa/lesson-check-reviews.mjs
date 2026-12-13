// USE A LOCAL EXPORT. The first page may fit while correction, Retry or saved
// answers clip behind the footer. Exercise both actual taps and all parts.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';
import { shuffled } from '../../src/session/shuffle.ts';
import { boxesOf } from '../../src/session/build.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8143');
assert(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const issues = [];
let parts = 0;
async function review(id, step, width, height, exercise, animate = width > 320) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: true, hasTouch: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: animate ? 'no-preference' : 'reduce' });
  page.setDefaultTimeout(5000);
  const scope = [id, step, width].join(' ');
  const note = problem => issues.push(scope + ': ' + problem);
  page.on('pageerror', e => note(e.message));
  const lesson = lessons[id];
  const items = itemsOf(lesson);
  const index = items.findIndex(x => x.screen?.id === step);
  assert(index >= 0);
  const saved = () => page.evaluate(key => JSON.parse(localStorage[key]).state, 'progress/v2/' + id);
  const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' });
  const button = name => role('button', name);
  const back = button('Previous part');
  const next = page.getByTestId('phone-page-next').getByRole('button').or(button('View next part'));
  const settle = async () => {
    await page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  };
  const enabled = async el => await el.isVisible() && await el.isEnabled();
  const tap = async el => { await el.tap(); await settle(); };
  const first = async () => { for (let i = 0; i < 12 && await enabled(back); i++) await tap(back); };
  async function find(el) {
    if (await el.isVisible()) return;
    await first();
    for (let i = 0; i < 12 && !await el.isVisible() && await enabled(next); i++) await tap(next);
    await el.waitFor();
  }
  async function hit(el) { if (typeof el === 'string') el = button(el); await find(el); await tap(el); }
  async function inspect(stage, read = () => {}) {
    await first();
    for (let i = 1; i <= 12; i++) {
      const by = await page.getByTestId('phone-page-body').evaluate(el => el.scrollHeight - el.clientHeight);
      if (by > 1) note(stage + ' part ' + i + ': +' + by + 'px overflow');
      const badge = page.getByText('PUZZLE SOLVED', { exact: true }).or(page.getByTestId('solved-lab'));
      if (step === 'stop-build' && await badge.isVisible()) note('reward before the rebound question');
      await read();
      parts++;
      if (!await enabled(next)) return;
      await tap(next);
    }
    throw Error('pagination never settled');
  }
  async function reopen() {
    const before = await saved();
    await page.reload();
    await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
    await settle();
    const after = await saved();
    for (const key of ['index', 'picks', 'wrong', 'outcomes', 'marks']) assert.deepEqual(after[key], before[key], key);
  }
  try {
    await page.addInitScript(progress => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = 'yes';
      localStorage['progress/v2/' + progress.lessonId] = JSON.stringify(progress);
      localStorage['prefs/v1'] = JSON.stringify({ mode: 'system', sound: false, haptics: false });
    }, { v: 2, lessonId: id, revision: lesson.progressRevision, state: { ...startState, index }, updatedAt: Date.now() });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + step).waitFor();
    await settle();
    await exercise({ page, screen: items[index].screen, inspect, saved, reopen, note, hit, role, button, find });
  } catch (e) { note(e.stack); } finally { await page.close(); }
}

async function stopBuild({ page, screen, hit, role, button, inspect, saved, reopen, note, find }) {
  const equation = ok => role('radio', screen.choose.options.find(o => !!o.correct === ok).label);
  await hit(equation(false)); await hit('Check'); await inspect('wrong equation');
  await hit('Try again'); await hit(equation(true)); await hit('Check');
  for (const name of boxesOf(screen.equation)) {
    const chip = button(screen.chips.find(c => c.id === screen.boxes[name]).label);
    await find(chip);
    const target = page.getByTestId('build-next-quantity');
    if (!await button(name + ': empty').isVisible() &&
        (!await target.isVisible() || !(await target.innerText()).includes(name))) note('no visible quantity for ' + name);
    await hit(chip);
    if (name === 'm') {
      const placed = button(/0\.80 kg, placed/);
      if (await placed.isVisible() && await placed.isEnabled()) {
        await hit(placed);
        assert.equal(await button('Check').isEnabled(), false);
        assert.equal((await saved()).outcomes[screen.id], undefined);
        await hit(chip);
      } else note('cannot undo where the value was picked');
    }
  }
  await hit('Check'); await button('Continue').waitFor();
  await inspect('settled');
  await hit('Why?'); await hit('Back to lesson');
  await reopen(); await inspect('resumed');
  assert.equal((await saved()).outcomes[screen.id], 'assisted');
  await hit('Continue');
}

async function ordered({ screen, hit, inspect, role, note, reopen }) {
  const [first, second, ...rest] = screen.steps;
  for (const item of [second, first, ...rest]) await hit(item.text);
  await hit('Check');
  for (const pass of ['retry', 'restored retry']) {
    const marked = [];
    await inspect(pass, async () => {
      marked.push(...await role('button', /^Row \d+: .*, incorrect$/).allTextContents());
    });
    if (marked.length !== 1) note(pass + ': ' + marked.length + ' rows rejected for one known mismatch');
    if (pass === 'retry') await reopen();
  }
  await hit('Try again');
  for (const item of screen.steps) await hit(item.text);
  await hit('Check');
  await inspect('corrected order');
}

async function arrow({ screen, hit, role, inspect, note, find }) {
  const missed = screen.options.find(o => !o.correct).label.toLowerCase();
  const correct = screen.options.find(o => o.correct).label.toLowerCase();
  await hit(role('radio', missed)); await hit('Check'); await inspect('wrong arrow');
  await hit('Try again'); await find(role('radio', correct));
  const rejected = role('radio', missed + ', incorrect');
  if (!await rejected.isVisible() || await rejected.isEnabled()) note('rejected arrow looks tappable');
  await hit(role('radio', correct)); await hit('Check'); await inspect('corrected arrow');
}

async function sorted({ screen, hit, role, note, page, find, inspect }) {
  const pool = shuffled(screen.items, screen.id);
  for (const [i, item] of pool.entries()) {
    await hit(role('radio', screen.bins.find(bin => (bin.id === item.bin) !== (i === 0)).label));
  }
  await hit('Check'); await inspect('wrong category');
  await hit('Next item');
  const first = pool[0];
  if (first.hint && (await page.locator('body').innerText()).includes(first.hint)) note('hint still refers to another item');
  await hit('Try again');
  const item = page.getByTestId('phone-sort-item');
  await find(item);
  if ((await item.innerText()).trim() !== first.label.trim()) note('retry did not return to missed item');
}

async function choose({ screen, role, hit, inspect }) {
  await hit(role('radio', screen.options.find(o => o.correct).label)); await hit('Check');
  await inspect('correct answer');
}

async function notebook({ screen, role, hit, inspect }) {
  const wrong = screen.lines.findIndex(l => l.wrong);
  await hit(role('radio', 'Line ' + (wrong + 1) + ': ' + screen.lines[wrong].text));
  await hit('Check'); await inspect('correction');
}

async function graph({ screen, role, hit, inspect }) {
  await hit(role('radio', 'Graph ' + screen.graphs.find(o => o.correct).id));
  await hit('Check'); await inspect('time axis');
}

async function estimate({ screen, role, find, hit, inspect, note, page }) {
  const slider = role('slider', screen.scale.label);
  await find(slider);
  await slider.press('Home');
  if (screen.id === 'reading') {
    await hit('Check'); await inspect('lift diagram');
    return;
  }
  const value = Number(await slider.getAttribute('aria-valuenow'));
  const n = Math.round((screen.answer - value) / screen.scale.step);
  for (let i = 0; i < Math.abs(n); i++) await slider.press(n > 0 ? 'ArrowRight' : 'ArrowLeft');
  assert(Math.abs(Number(await slider.getAttribute('aria-valuenow')) - screen.answer) < 1e-8);
  await hit('Check'); await inspect('estimate');
  if ((await page.locator('body').innerText()).includes('Close:')) note('exact value described as close');
  if (screen.id === 'seesaw') {
    // At 29/39 type the previous and next labels used to print over
    // “Part 2 of 3”. A page turn is not an edit to the stored estimate.
    await page.addStyleTag({ content: '[dir="auto"] { font-size:29px!important; line-height:39px!important }' });
    const back = role('button', 'Previous part');
    const next = role('button', 'View next part');
    for (let i = 0; i < 10 && await back.isVisible() && await back.isEnabled(); ++i) await hit(back);
    const counter = page.getByTestId('phone-page-indicator');
    await counter.waitFor();
    for (let i = 0; i < 10; ++i) {
      const centre = await counter.boundingBox();
      if (await back.isEnabled()) {
        const b = await back.boundingBox();
        if (b.x + b.width > centre.x || b.height < 44 || b.width < 44) note('back hits part count');
      }
      if (!await next.isVisible()) break;
      const b = await next.boundingBox();
      if (b.x < centre.x + centre.width || b.height < 44 || b.width < 44) note('next hits part count');
      await hit(next);
    }
  }
}

async function exam({ screen, role, hit, inspect }) {
  const a = screen.parts[0];
  await hit(role('radio', a.options.find(o => !o.correct).label)); await hit('Check');
  await inspect('first part · wrong answer');
}

async function panel({ page, hit, role, inspect, saved, reopen, note, find, button }) {
  const before = await saved();
  const a = button('A · left support');
  await find(a);
  const sketch = role('img', /Your diagram:/);
  if (!await sketch.isVisible()) note('the editor hides the live sketch');
  if (await page.getByTestId('phone-page-indicator').isVisible()) note('a detached panel control page');
  await hit('Setup'); await inspect('setup'); await hit('Back to sketch');
  await hit(a);
  await hit('Panel on support'); await hit('Down'); await hit('Check diagram');
  if (!await page.getByText(/Is the panel receiving every force/).isVisible()) note('hint hidden by the page change');
  await inspect('panel hint');
  await reopen(); await hit('Compare with model');
  await inspect('model arrows');
  await hit('Show my sketch');
  await role('img', /Your diagram: A: Panel on support down/).waitFor();
  await hit('Back to model');
  await role('img', /Model: A: Support on panel up/).waitFor();
  for (const key of ['index', 'outcomes', 'marks', 'wrong']) assert.deepEqual((await saved())[key], before[key]);
}

async function cart({ page, hit, inspect, reopen, note, button, find }) {
  await hit('−4 N'); await reopen();
  const resultant = button('Check resultant');
  await find(resultant);
  if (!await resultant.isEnabled()) { note('selected resultant lost on reload'); await hit('−4 N'); }
  await hit(resultant);
  await hit('Left'); await reopen();
  const next = button('See 0.5 s');
  await find(next);
  if (!await next.isEnabled()) { note('selected prediction lost on reload'); await hit('Left'); }
  await hit(next);
  if (!await page.getByText(/You chose left/i).isVisible()) note('no comparison with the prediction');
  await inspect('first observation');
}

// A full playback row is taller than the static caption, including on iOS
// with motion on. Check actual controls after a correct answer changes the lab.
async function playback({ screen, role, hit, inspect, find, button, note }) {
  if (screen.kind === 'order') {
    for (const step of screen.steps) await hit(step.text);
  } else {
    const slider = role('slider', screen.scale.label);
    await find(slider); await slider.press('Home');
    const n = Math.round((screen.answer - screen.scale.min) / screen.scale.step);
    for (let i = 0; i < n; ++i) await slider.press('ArrowRight');
  }
  await hit('Check'); await inspect('playing lab');
  const pause = button('Pause the animation');
  await find(pause);
  const target = await pause.boundingBox();
  if (target.width < 44 || target.height < 44) note('small playback target');
  await hit(pause);
  await hit('Play the animation');
}

try {
  await review('normal-reaction', 'reading', 320, 568, playback, true);
  await review('collisions', 'recoil', 320, 568, playback, true);
  for (const [width, height] of [[320, 568], [390, 844]]) {
    await review('free-body', 'panel-diagram', width, height, panel);
    await review('f-ma', 'force-direction', width, height, cart);
    await review('momentum', 'stop-build', width, height, stopBuild);
  }
  for (const [id, step, exercise] of [
    ['free-body', 'wall', arrow], ['free-body', 'forces', sorted], ['terminal-velocity', 'why-steady', ordered],
    ['free-body', 'friction', choose], ['free-body', 'motion', notebook], ['f-ma', 'lab-graph', graph],
    ['balance', 'seesaw', estimate], ['f-ma', 'double', estimate], ['normal-reaction', 'reading', estimate], ['free-body', 'ladder-card', exam],
  ]) await review(id, step, 320, 568, exercise);
} finally { await browser.close(); }
console.log(parts + ' measured pages');
assert.deepEqual([...new Set(issues)], []);
