// Run against a local Expo web export. Each case resumes a disposable lesson
// checkpoint, not a component gallery or a real learner's profile.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { lessons } = require('../../src/content/lessons.ts');
const { itemsOf, startState } = require('../../src/session/logic.ts');

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8422/');
assert.ok(origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const cases = [
  ['constant-acceleration', 'westbound-gate', '−√(100−44)', -Math.sqrt(56), '−7.5 m/s'],
  ['measuring-g', 'fit', '2×(0.784−0.196)÷(0.16−0.04)', 9.8, '9.8 m/s²'],
  ['one-clock', 'tray-transfer', '√(1.1÷9.81)', Math.sqrt(1.1 / 9.81), '0.335'],
  ['motion-workout', 'runway-clearance', '25−9.81×2−3', 2.38, '2.38 m'],
  ['motion-workout', 'cp1-raw-g', '0.35×0.35', 0.1225, '9.8 m/s²'],
  ['average-speed', 'photo-speed-si', '0.6÷0.5', 1.2, '1.2 m/s'],
  ['constant-acceleration', 'gate'], // dedicated formula builder
  ['another-seat', 'base'], // ordinary mental arithmetic
];
const keyNames = { '√(': 'Square root', '(': 'Open bracket', ')': 'Close bracket', '×': 'Multiply',
  '÷': 'Divide', '−': 'Subtract', '+': 'Add', '.': 'Decimal point' };

async function check(browser, width, height, [id, q, expression, expected, answer]) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', e => { if (e.type() === 'error') errors.push(e.text()); });
  const button = name => page.getByRole('button', { name, exact: true })
    .and(page.locator(':not([inert], [inert] *)')).filter({ visible: true });
  const input = name => page.getByRole('textbox', { name, exact: true });
  const tap = async name => {
    const b = button(name);
    await b.waitFor();
    const box = await b.boundingBox();
    assert.ok(box && box.width >= 43.9 && box.height >= 43.9 && box.x >= -1 && box.y >= -1
      && box.x + box.width <= width + 1 && box.y + box.height <= height + 1, name + ': ' + JSON.stringify(box));
    await b.tap();
  };
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  const reach = async el => {
    const next = page.getByTestId('phone-page-next').getByRole('button');
    for (let i = 0; i < 6; i++) {
      await settle();
      if (await el.isVisible()) return;
      if (!await next.isVisible()) break;
      await next.tap();
    }
    await el.waitFor();
  };
  const result = page.getByTestId('calculator-result');
  const value = async n => {
    await result.waitFor();
    const text = (await result.innerText()).replace(/[≈=\s]/g, '').replace('−', '-').replace(',', '.');
    assert.ok(Math.abs(Number(text) - n) < 1e-7, q + ' expected ' + n + ', displayed ' + text);
  };
  const lesson = lessons[id];
  const index = itemsOf(lesson).findIndex(it => it.kind === 'screen' && it.screen.id === q);
  assert.ok(index >= 0);
  const key = 'progress/v2/' + id;
  const receipt = () => page.evaluate(k => {
    const { picks, outcomes, wrong, marks, index } = JSON.parse(localStorage.getItem(k)).state;
    return { picks, outcomes, wrong, marks, index };
  }, key);
  const paired = q === 'tray-transfer', photo = q === 'photo-speed-si';
  const field = input(paired ? 'Time to reach tray height' : 'Value and unit');
  try {
    await page.addInitScript(({ key, packet }) => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = 'yes';
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem(key, JSON.stringify(packet));
    }, { key, packet: { v: 2, lessonId: id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: 12345 } });
    await page.goto(new URL('/lesson/' + id + '?from=home', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + q).waitFor();
    if (!expression) {
      await reach(field);
      if (q === 'gate') await button('Build a formula').waitFor();
      assert.equal(await button('Calculator').count(), 0, 'keep the ordinary question uncluttered');
    } else {
      // In the old lesson the bench, wall and raw-data table each needed
      // two small-phone pages. Keep the tool beside the answer, not on a
      // separate page or between the two independent tray readings.
      await reach(button('Calculator'));
      const maxParts = width === 320 && (paired || q === 'runway-clearance' || q === 'cp1-raw-g') ? 2 : 1;
      const [label] = await page.getByText(/^Part \d+ of \d+$/).filter({ visible: true }).allTextContents();
      const parts = label ? Number(label.split(' ').pop()) : 1;
      assert.ok(parts <= maxParts, q + ' now uses ' + parts + ' pages');
      assert.ok(await field.isVisible(), q + ': calculator must share the answer page');
      if (paired) assert.ok(await input('Horizontal distance at tray height').isVisible());
      const before = await receipt();
      await tap('Calculator');
      await button('Close calculator').waitFor();
      const names = expression.match(/√\(|./gu);
      for (const token of names) await tap(keyNames[token] || token);
      await tap('Equals');
      await value(expected);
      if (photo) {
        await tap('Use result');
        assert.equal(await field.inputValue(), answer);
      } else {
        assert.equal(await button('Use result').count(), 0);
        await tap('Close calculator');
        await tap('Calculator');
        await value(expected);
        if (paired) {
          for (const key of ['Multiply', '2', 'Decimal point', '4', 'Equals']) await tap(key);
          await value(expected * 2.4);
        }
        await tap('Close calculator');
        await reach(field);
        assert.equal(await field.inputValue(), '');
        assert.deepEqual(await receipt(), before, 'a scratchpad is not a hint, submission or draft');
        await field.fill(answer);
        if (paired) {
          const second = input('Horizontal distance at tray height');
          await reach(second);
          assert.equal(await second.inputValue(), '');
          await second.fill('0.804');
        }
      }
      const submit = paired ? 'Check both readings' : 'Check answer';
      await reach(button(submit));
      await tap(submit);
      await page.getByTestId('answer-feedback-panel').waitFor();
      const saved = await receipt();
      assert.equal(saved.outcomes[q], 'independent');
      if (paired) assert.deepEqual(saved.marks[q], [2, 2]);
      assert.equal(await button('Calculator').count(), 0);
      await page.reload();
      await page.getByTestId('answer-feedback-panel').waitFor();
      assert.deepEqual(await receipt(), saved, 'unchanged grade after reload');
    }
    assert.deepEqual(errors, []);
    console.log('PASS', width, id, q, photo ? 'explicit copy' : expression ? 'scratch only, checked, reloaded' : 'no scratchpad');
  } finally { await page.context().close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    for (const [width, height] of [[320, 568], [390, 844]]) {
      for (const row of cases) await check(browser, width, height, row);
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
