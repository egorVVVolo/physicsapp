// Run against a local Expo export using a temporary Chromium profile (no actual learner progress).
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const distanceKey = 'progress/v2/distance-direction';
const draftPrefix = 'build:v1:';
const button = (page, name) => page.getByRole('button', { name, exact: typeof name === 'string' });
// The figure and editable choices may be on separate phone pages.
async function reach(page, target) {
  const next = page.getByTestId('phone-page-next').getByRole('button').or(button(page, 'View next part'));
  for (let i=0; i<10; i++) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    if (await target.isVisible()) break;
    if (await next.isVisible()) await next.click();
  }
  await target.waitFor();
  return target;
}
const press = async (page, name) => (await reach(page, button(page, name))).click();
const select = async (page, name) => (await reach(page, page.getByRole('radio', { name, exact: true }))).click();
const state = (page, key) => page.evaluate(key => JSON.parse(localStorage.getItem(key))?.state, key);

async function draftFor(page, key, id) {
  await page.waitForFunction(({ key, id, draftPrefix }) => JSON.parse(localStorage.getItem(key))?.state?.picks?.[id]?.startsWith(draftPrefix), { key, id, draftPrefix });
  const saved = await state(page, key);
  return JSON.parse(saved.picks[id].slice(draftPrefix.length));
}

async function distance(browser, width) {
  const compact = width === 320;
  const context = await browser.newContext({ viewport: { width, height: compact ? 568 : 844 },
    reducedMotion: compact ? 'reduce' : 'no-preference', colorScheme: compact ? 'dark' : 'light' });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/lesson/distance-direction', origin).href);
    await button(page, 'Skip the opening animation').waitFor({ state: 'hidden', timeout: 12000 });
    for (const boat of ['Direct boat', 'Detour boat']) {
      await press(page, boat);
      if (!compact) await press(page, 'Show distance');
    }
    for (const label of ['See the displacement', 'Draw the displacement', 'Choose a direction', 'Read the positions',
      'West is positive', 'Compare the averages', 'Use the displacement', 'Try a return trip']) await press(page, label);
    for (const answer of ['Speed is positive; velocity is zero.', '8 m east']) {
      await select(page, answer); await press(page, 'Check'); await press(page, 'Continue');
    }
    await page.getByRole('heading', { name: 'Skill check', exact: true }).waitFor();
    await press(page, 'Start');
    const before = await state(page, distanceKey);
    const id = 'yard-distance';
    const assertUngraded = async (filled, checkEnabled = false) => {
      const draft = await draftFor(page, distanceKey, id);
      const saved = await state(page, distanceKey);
      assert.deepEqual(draft.filled, filled);
      assert.equal(draft.status, 'answering');
      assert.equal(draft.boxMisses, 0);
      assert.deepEqual(saved.outcomes, before.outcomes);
      assert.deepEqual(saved.wrong, before.wrong);
      assert.deepEqual(saved.marks, before.marks);
      assert.equal(await button(page, 'Check').isEnabled(), checkEnabled);
      assert.equal(await page.getByText(/^Distance = 18\s*m$/).count(), 0);
    };

    // A plausible but incorrect chip is a draft, not a mistake, until Check.
    await press(page, '8 m');
    await assertUngraded({ 'S to T': 'turn-size', 'T to F': null });
    await page.reload();
    await reach(page, button(page, 'S to T: 8 m'));
    await assertUngraded({ 'S to T': 'turn-size', 'T to F': null });
    await press(page, 'S to T: 8 m');
    await assertUngraded({ 'S to T': null, 'T to F': null });
    await page.reload();
    await reach(page, button(page, 'S to T: empty'));

    // Explicit placement into the second box survives too; transient focus does not need saving.
    await press(page, 'T to F: empty');
    if (compact) await press(page, '6 m');
    else { await button(page, '6 m').focus(); await page.keyboard.press('Enter'); }
    await assertUngraded({ 'S to T': null, 'T to F': 'back' });
    await press(page, '12 m');
    await assertUngraded({ 'S to T': 'out', 'T to F': 'back' }, true);
    await page.reload();
    await reach(page, button(page, 'S to T: 12 m'));
    await reach(page, button(page, 'T to F: 6 m'));
    await assertUngraded({ 'S to T': 'out', 'T to F': 'back' }, true);
    await press(page, 'Check');
    await reach(page, page.getByText(/Distance = 18\s*m/).first());
    const graded = await state(page, distanceKey);
    assert.equal(graded.outcomes[id], 'independent');
    assert.deepEqual(graded.marks[id], [1, 1]);
    assert.deepEqual(graded.wrong, before.wrong);
    await press(page, 'Continue');
    await page.getByRole('heading', { name: /Calculate the average velocity/ }).waitFor();
    console.log(`${width}px fresh Distance: unchecked fill, clear, explicit target and full board survive; one real mark awarded by Check`);
  } finally { await context.close(); }
}

async function twoStage(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  const key = 'progress/v2/f-ma';
  try {
    const page = await context.newPage();
    await page.addInitScript(key => {
      if (sessionStorage.buildDraftFixture) return;
      sessionStorage.buildDraftFixture = '1';
      localStorage.setItem(key, JSON.stringify({ v: 2, lessonId: 'f-ma', updatedAt: 1,
        state: { index: 2, outcomes: {}, picks: {}, wrong: {}, finished: false, lastAt: null, activeMs: 1 } }));
    }, key);
    await page.goto(new URL('/lesson/f-ma', origin).href);
    const resume = () => press(page, /^Continue · chapter [12]$/);
    await resume();
    await select(page, 'a = pull ÷ m'); await press(page, 'Check'); await press(page, 'Try again');
    await select(page, 'a = (pull − friction) ÷ m'); await press(page, 'Check');
    const first = page.locator('[aria-label="Values"]').getByRole('button').first();
    await (await reach(page, first)).click();
    const draft = await draftFor(page, key, 'first-a');
    assert.equal(draft.equation, 'confirmed');
    assert.deepEqual(draft.equationMisses, ['pull']);
    assert.equal(draft.boxMisses, 0);
    assert.equal(Object.values(draft.filled).filter(Boolean).length, 1);
    const before = await state(page, key);
    await page.reload();
    await resume();
    await reach(page, page.locator('[aria-label="Values"]'));
    const filled = button(page, /^pull: (?!empty)/);
    if (!await filled.isVisible() && await button(page, 'Previous part').isVisible()) await press(page, 'Previous part');
    await filled.waitFor();
    assert.equal(await filled.count(), 1);
    await reach(page, page.locator('[aria-label="Values"]'));
    const after = await state(page, key);
    assert.deepEqual(after.outcomes, before.outcomes);
    assert.deepEqual(after.wrong, { 'first-a': ['pull'] });
    assert.deepEqual(after.picks, before.picks);
    assert.deepEqual(after.marks, before.marks);
    assert.equal(await button(page, 'Check').isDisabled(), true);
    console.log('Resumed two-stage Build retains checked equation history and one placed value without adding an attempt');
  } finally { await context.close(); }
}

async function practiceIsEphemeral(browser) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    const page = await context.newPage();
    await page.addInitScript(() => {
      if (sessionStorage.buildPracticeFixture) return;
      sessionStorage.buildPracticeFixture = '1';
      localStorage.setItem('finished/v1', '["distance-direction"]');
      localStorage.setItem('memory/v1', JSON.stringify({ v: 1, cards: {
        'distance-direction/yard-distance': { s: 1, d: 5, n: 1, seen: '2026-12-01', lapses: 1, last: 'revealed' },
      }, slips: [] }));
    });
    await page.goto(new URL('/practice/mistakes', origin).href);
    await press(page, 'Start review');
    await press(page, '12 m');
    await reach(page, button(page, 'S to T: 12 m'));
    assert.equal(await state(page, distanceKey), undefined);
    await page.reload();
    await press(page, 'Start review');
    await reach(page, button(page, 'S to T: empty'));
    assert.equal(await state(page, distanceKey), undefined);
    await press(page, '12 m'); await press(page, '6 m'); await press(page, 'Check');
    await reach(page, page.getByText(/Distance = 18\s*m/).first());
    await page.reload();
    await button(page, 'See result').waitFor();
    assert.equal(await button(page, 'Start review').count(), 0, 'saved answers bypass the direct-entry gate');
    assert.equal(await state(page, distanceKey), undefined);
    console.log('Practice discards unchecked placements and preserves checked work without changing the lesson');
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try { await Promise.all([distance(browser, 320), distance(browser, 390), twoStage(browser), practiceIsEphemeral(browser)]); }
  finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
