// Guest flow through the public Home and Practice screens; no seeded history.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { unitOneCheck: bank, unitOneCases } = require('../../src/content/diagnostic/unit-one.ts');
const { READINESS_KEY } = require('../../src/practice/readiness.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8583');
assert.ok(origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const tidy = s => s.replaceAll(/\s+/gu, ' ');

async function visit(browser, width, height, keyboard, large = false) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: !keyboard, isMobile: !keyboard,
    reducedMotion: width === 320 ? 'reduce' : 'no-preference', colorScheme: width === 320 ? 'dark' : 'light' });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', r => { if (new URL(r.url()).origin !== origin.origin || r.method() !== 'GET') errors.push(r.method() + ' ' + r.url()); });
  const role = (type, name) => page.getByRole(type, { name, exact: typeof name === 'string' })
    .and(page.locator(':not([inert], [inert] *)')).filter({ visible: true });
  const button = name => role('button', name);
  const tap = async (target, key = 'Enter') => keyboard ? target.press(key) : target.tap();
  const press = name => tap(button(name));
  const settled = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  const stored = () => page.evaluate(() => Object.entries(localStorage).sort());
  const snap = async name => {
    await settled();
    const spill = await page.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll('[data-testid="phone-page-body"],[role="heading"],[role="button"],[role="radio"]')) {
        const r = el.getBoundingClientRect();
        if (el.closest('[inert],[aria-hidden=true]') || !r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        const actionable = el.matches('[role="button"],[role="radio"]');
        if (r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ||
          (actionable && (r.height < 43.9 || r.width < 43.9)) || el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
          bad.push([el.getAttribute('aria-label') || el.getAttribute('data-testid') || el.innerText, r.toJSON(), [el.scrollHeight, el.clientHeight]]);
        }
      }
      return bad;
    });
    assert.deepEqual(spill, [], name);
    if (process.env.READINESS_SHOTS) {
      await page.screenshot({path: path.join(process.env.READINESS_SHOTS, width + (large ? '-large-' : '-') + name + '.png')});
    }
  };
  const lastPart = async () => {
    await settled();
    for (let i = 0; await button('Next part').isVisible(); i++) {
      assert.ok(i < 5, 'part loop');
      await press('Next part');
      await settled();
    }
  };
  const choose = async option => {
    const radio = role('radio', tidy(option.label));
    await tap(radio, 'Space');
    await button('Check').and(page.locator(':not([aria-disabled="true"])')).waitFor();
    assert.equal(await radio.getAttribute('aria-checked'), 'true');
    await press('Check');
  };
  try {
    await page.goto(origin.href);
    await button('Skip to Home').waitFor(); // The guest can go straight to Practice.
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
    await tap(role('tab', 'Practice'));
    await button('Try 1 question').waitFor();
    await press(/^Unit 1 check.*6 questions/);
    await page.waitForURL(/\/readiness-check/);
    // Deliberately leave an assisted answer and one revealed answer.
    for (const [i, item] of bank.entries()) {
      const good = item.options.find(o => o.id === item.correctId);
      const wrong = item.options.filter(o => o.id !== item.correctId);
      await choose(i < 2 ? wrong[0] : good);
      if (i < 2) {
        await press('Try again');
        await choose(i ? wrong[1] : good);
      }
      await press(i === bank.length - 1 ? 'See results' : 'Next question');
    }
    const result = role('heading', '4/6 on first try');
    await result.waitFor();
    const receipt = await stored();
    assert.equal(JSON.parse(receipt.find(([k]) => k === READINESS_KEY)[1]).state.stage, 'complete');
    if (large) await page.addStyleTag({ content: '[dir="auto"]{font-size:24px!important;line-height:32px!important;}' });
    const details = async item => {
      await settled();
      const topic = button(new RegExp('^' + item.label + '\\.'));
      if (!await topic.isVisible()) await lastPart();
      await tap(topic);
      await role('heading', tidy(item.prompt)).waitFor();
      await lastPart();
      await button('Try a new case').waitFor();
    };
    for (const [i, item] of bank.entries()) {
      await details(item);
      await snap(item.id + '-review');
      await press('Try a new case');
      const variant = unitOneCases[item.id];
      const good = variant.options.find(o => o.id === variant.correctId);
      const wrong = variant.options.filter(o => o.id !== variant.correctId);
      const heading = role('heading', tidy(variant.prompt));
      await heading.waitFor();
      await page.getByText('Unscored', { exact: true }).waitFor();
      if (!large) {
        await page.getByTestId('readiness-givens').waitFor();
        await settled();
        assert.equal(await button('Next part').count(), 0, 'prompt, picture and choices belong together');
      }
      await lastPart();
      await snap(variant.id + '-open');
      assert.ok(await button('Check').isDisabled());
      assert.equal(await button('Why?').count(), 0);
      assert.equal(await page.getByTestId('readiness-worked').count(), 0, 'no early reveal');
      if (i === 0) {
        if (keyboard) await page.keyboard.press('Escape');
        else await press('Back');
        await role('heading', tidy(item.prompt)).waitFor();
        await lastPart();
        await press('Try a new case');
        await heading.waitFor();
        await lastPart();
      }
      if (width === 390) await choose(good);
      else {
        await choose(wrong[0]);
        await button('Try again').waitFor();
        await snap(variant.id + '-hint');
        assert.equal(await button('Why?').count(), 0);
        assert.equal(await page.getByTestId('readiness-worked').count(), 0);
        assert.ok(tidy(await page.locator('body').innerText()).includes(tidy(wrong[0].hint)));
        await press('Try again');
        await lastPart();
        await snap(variant.id + '-retry');
        assert.ok(await role('radio', tidy(wrong[0].label) + ', incorrect').isDisabled());
        await choose(keyboard ? wrong[1] : good);
      }
      await role('heading', width === 390 ? 'Correct' : keyboard ? 'Not quite' : 'Correct on retry').waitFor();
      await button('Why?').waitFor();
      await snap(variant.id + '-verdict');
      await press('Why?');
      await (keyboard ? button('Hide explanation') : page.getByTestId('answer-explanation')).waitFor();
      await page.getByTestId('readiness-worked').last().waitFor();
      assert.ok(tidy(await page.locator('body').innerText()).includes(tidy(variant.why)));
      if (keyboard) await press('Hide explanation');
      else {
        await snap(variant.id + '-why');
        await press('Back to answer');
      }
      await press('Back to results');
      await result.waitFor();
      assert.deepEqual(await stored(), receipt, item.id + ' changed stored evidence');
    }
    await lastPart();
    await press('Back to Practice');
    await button(/^Unit 1 check.*View results/).waitFor();
    await page.reload();
    await press(/^Unit 1 check.*View results/);
    await result.waitFor();
    assert.deepEqual(await stored(), receipt, 'reload changed the first attempts');
    assert.deepEqual(errors, []);
    console.log('PASS guest → Practice → six first tries → six new cases → reload', width, height, large ? '24/32' : 'normal');
  } catch (e) {
    console.error(width, page.url(), await page.locator('body').innerText(), errors);
    if (process.env.READINESS_SHOTS) await page.screenshot({ path: path.join(process.env.READINESS_SHOTS, width + '-cases-error.png') });
    throw e;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const spec of [[320,568,false], [390,844,false], [900,850,true], [320,568,false,true]]) {
      await visit(browser, ...spec);
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
