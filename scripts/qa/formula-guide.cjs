// Run against an Expo web export. All taps and storage stay in disposable contexts.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { formulaTopics } = require('../../src/notebook/formulas.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8581');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function fit(page, where) {
  const issues = await page.evaluate(() => {
    const bad = [];
    for (const el of document.querySelectorAll('div, [role=button], [role=radio]')) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || el.closest('[aria-hidden=true]') || r.right <= 0 || r.left >= innerWidth) continue;
      if (el.scrollHeight > el.clientHeight + 2 && /scroll|auto/.test(getComputedStyle(el).overflowY)) bad.push('scroll');
      if (r.left < -1 || r.right > innerWidth + 1) bad.push('horizontal overflow: ' + el.textContent.slice(0, 40));
      if (el.matches('[role=button], [role=radio]') && (r.top < -1 || r.bottom > innerHeight + 1 || r.width < 44 || r.height < 44))
        bad.push('target: ' + (el.getAttribute('aria-label') || el.textContent));
    }
    return bad;
  });
  assert.deepEqual(issues, [], where);
}

async function run(browser, width, height, colorScheme) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, reducedMotion: 'reduce', isMobile: true, hasTouch: true });
  const errors = [];
  page.setDefaultTimeout(7500);
  page.on('pageerror', e => errors.push(e.message));
  const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' }).filter({ visible: true });
  const button = name => role('button', name);
  const heading = name => role('heading', name).waitFor();
  const tap = name => button(name).tap();
  const doubleTap = async name => {
    const target = button(name);
    await target.tap({ trial: true });
    const r = await target.boundingBox();
    // Hit the same physical spot, even if the second tap now targets another action.
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(r.x + r.width / 2, r.y + r.height / 2);
  };
  const text = line => page.getByText(line, { exact: true }).filter({ visible: true }).waitFor();
  const go = path => page.goto(new URL(path, origin).href);
  const saved = () => page.evaluate(() => Object.entries(localStorage).sort());
  try {
    await go('/revise');
    await tap('Notebook');
    await button('Go to Learn').waitFor();
    await fit(page, 'Empty Notebook');
    await tap('Formulas');
    await heading('Unit 1 formulas');
    await fit(page, 'Topic index');
    const before = await saved();
    for (const topic of formulaTopics) {
      await tap(topic.title);
      await heading(topic.title);
      await fit(page, topic.title);
      for (const row of topic.entries) await button(row.name).waitFor();
      await tap(topic.entries[0].name);
      for (const [i, row] of topic.entries.entries()) {
        await heading(row.name);
        await role('math', row.spoken).waitFor();
        await text(row.question);
        await button('Show working').waitFor();
        assert.equal(await role('radio').count(), 2);
        assert.equal(await page.getByText(row.working, { exact: true }).count(), 0, 'solution hidden: ' + row.id);
        await fit(page, row.id);
        assert.equal(await button('Previous formula').isDisabled(), i === 0);
        assert.equal(await button('Next formula').isDisabled(), i === topic.entries.length - 1);
        for (const index of [1 - row.correct, row.correct, null]) {
          if (index !== null) {
            await role('radio', row.options[index]).tap();
            assert.equal(await role('radio', row.options[index]).getAttribute('aria-checked'), 'true');
            await tap('Check answer');
          } else await tap('Show working');
          await heading(index === null ? 'Worked example' : index === row.correct ? 'Correct' : 'Not quite');
          await text(row.working);
          await text(row.trap);
          await fit(page, row.id + ' feedback ' + index);
          if (index !== null) await tap('Try again');
        }
        if (i < topic.entries.length - 1) await tap('Next formula');
      }
      await tap('Previous formula');
      await heading(topic.entries.at(-2).name);
      await button('Show working').waitFor();
      await tap('Back');
      await heading(topic.title);
      await tap('Back');
      await heading('Unit 1 formulas');
    }
    assert.deepEqual(await saved(), before, 'guide did not change lesson, practice or notebook state');
    await tap('Back');
    await button('Go to Learn').waitFor();
    const ids = ['average-speed', 'momentum', 'ke-gpe'];
    await page.evaluate(ids => localStorage.setItem('finished/v1', JSON.stringify(ids)), ids);
    await go('/notebook?card=momentum');
    await button('Contents').waitFor();
    await fit(page, 'Earned Notebook');
    await tap('Formulas');
    await tap('Forces');
    await tap('Weight');
    await heading('Weight');
    await page.waitForURL(u => u.searchParams.get('example') === 'weight');
    await page.reload();
    await heading('Weight');
    await tap('Back');
    await heading('Forces');
    await tap('Back');
    await heading('Unit 1 formulas');
    await tap('Back');
    await text('Page 2 of 4');
    assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('finished/v1'))), ids);
    await go('/formulas?example=speed');
    await heading('Average speed');
    await role('radio').first().focus();
    await page.keyboard.press('Space');
    assert.equal(await role('radio').first().getAttribute('aria-checked'), 'true');
    await page.keyboard.press('ArrowRight');
    assert.equal(await role('radio').last().getAttribute('aria-checked'), 'true');
    await page.keyboard.press('Tab');
    assert.ok(await button('Check answer').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Enter');
    await heading('Correct');
    await page.locator('[aria-live="polite"]').filter({ hasText: '4.5 m/s' }).waitFor();
    assert.ok(await button('Try again').evaluate(el => el === document.activeElement));
    await page.keyboard.press('Enter');
    await button('Show working').waitFor();
    assert.equal(await role('radio').first().getAttribute('aria-checked'), 'false');
    assert.equal(await role('radio').last().getAttribute('aria-checked'), 'false');
    await doubleTap('Show working');
    await heading('Worked example');
    await doubleTap('Try again');
    await button('Show working').waitFor();
    assert.equal(await role('radio').count(), 2, 'retry did not immediately give away the answer');
    await go('/formulas?topic=energy');
    await heading('Energy');
    await tap('Work done');
    await heading('Work done');
    await tap('Back');
    await heading('Energy');
    await go('/formulas?example=constructor');
    await heading('Unit 1 formulas');
    assert.deepEqual(errors, [], 'no rendering or hydration errors on fresh links');
    console.log('PASS', width, colorScheme, 'six topics, all examples, wrong, right, reveal, Back and reload, earned and empty states');
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || undefined });
  try {
    await run(browser, 320, 568, 'dark');
    await run(browser, 390, 844, 'light');
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
