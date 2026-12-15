// Run against the local static export in disposable profiles only.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { unitOneCheck: bank } = require('../../src/content/diagnostic/unit-one.ts');
const { READINESS_KEY } = require('../../src/practice/readiness.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8583');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const tidy = s => s.replaceAll(/\s+/gu, ' ');

async function run(browser, width, height, touch) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: touch, isMobile: touch,
    reducedMotion: width === 320 ? 'reduce' : 'no-preference', colorScheme: width === 320 ? 'dark' : 'light' });
  page.setDefaultTimeout(7500);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' })
    .and(page.locator(':not([inert], [inert] *)'));
  const button = name => role('button', name);
  const tap = async item => touch ? item.tap() : item.press('Enter');
  const press = name => tap(button(name));
  const settled = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  const rest = () => page.evaluate(k => Object.entries(localStorage).filter(([key]) => key !== k).sort(), READINESS_KEY);
  const stored = () => page.evaluate(k => JSON.parse(localStorage.getItem(k))?.state, READINESS_KEY);
  async function inspect(name) {
    await settled();
    if (width !== 320) await page.waitForTimeout(300);
    const spill = await page.evaluate(() => {
      const bad = [];
      for (const el of document.querySelectorAll('[data-testid="phone-page-body"],[data-testid="revise-screen"],[role="button"],[role="radio"]')) {
        const r = el.getBoundingClientRect();
        if (el.closest('[inert],[aria-hidden=true]') || !r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
        if (r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 ||
            r.height < 43.9 || r.width < 43.9 || el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2) {
          bad.push([el.getAttribute('aria-label') || el.getAttribute('data-testid') || el.innerText, r.toJSON(), [el.scrollHeight, el.clientHeight]]);
        }
      }
      return bad;
    });
    assert.deepEqual(spill, [], name);
    if (process.env.READINESS_SHOTS) {
      await page.waitForTimeout(225);
      await page.screenshot({path: path.join(process.env.READINESS_SHOTS, width + '-' + name + '.png')});
    }
  }
  try {
    await page.addInitScript(() => {
      if (sessionStorage.seeded) return;
      sessionStorage.seeded = '1';
      localStorage.setItem('prefs/v1', JSON.stringify({mode: 'system', sound: false, haptics: false}));
      localStorage.setItem('streak/v1', JSON.stringify({ days: ['2026-01-03'] }));
      localStorage.setItem('finished/v1', JSON.stringify(['average-speed']));
    });
    await page.goto(new URL('/revise', origin).href);
    await button('Start 3 new questions').waitFor();
    assert.equal(await button(/^Unit 1 check/).count(), 1, 'Practice needs one optional Unit 1 check entry');
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
    await inspect('hub');
    const before = await rest();
    await press(/^Unit 1 check/);
    await page.waitForURL(/\/readiness-check/);
    await button('Check').waitFor();
    assert.equal(await stored(), undefined);
    assert.deepEqual(await rest(), before);
    const quiet = async () => {
      await button('Skip the opening animation').waitFor({ state: 'hidden' });
      await settled();
    };
    const seen = async () => tidy(await page.locator('body').innerText());
    const reload = async target => {
      const row = await stored();
      await page.reload();
      await target.waitFor();
      await quiet();
      assert.deepEqual(await stored(), row, 'reload cannot spend another attempt');
    };
    const choose = async (option, key = 'Space') => {
      const radio = role('radio', tidy(option.label));
      if (touch) await radio.tap();
      else await radio.press(key);
      await page.waitForFunction(([k, id]) => JSON.parse(localStorage.getItem(k))?.state.choice === id, [READINESS_KEY, option.id]);
      await settled();
      assert.equal(await radio.getAttribute('aria-checked'), 'true');
      if (!touch) assert.equal(await radio.evaluate(el => document.activeElement === el), true, 'selection keeps keyboard focus');
    };
    let independent = 0;
    for (const [i, item] of bank.entries()) {
      const good = item.options.find(o => o.id === item.correctId);
      const wrong = item.options.filter(o => o.id !== item.correctId);
      const firstTry = width === 390 || (width === 900 && i % 2);
      const corrected = !firstTry && i % 2 === 0;
      const chosen = firstTry ? good : wrong[0];
      await role('heading', tidy(item.prompt)).waitFor();
      await button('Check').waitFor();
      await quiet();
      assert.ok(await button('Check').isDisabled());
      assert.equal(await button('Why?').count(), 0);
      assert.equal(await page.getByTestId('readiness-worked').count(), 0);
      assert.ok(!(await seen()).includes(tidy(item.why)));
      await inspect(item.id + '-open');
      if (!touch && !i) {
        await page.evaluate(() => new Promise(ready => {
          void navigator.locks.request('study-finish/v1', () => new Promise(release => {
            window.releaseReadiness = release;
            ready();
          }));
        }));
        const first = role('radio', tidy(item.options[0].label));
        await first.press('Space');
        await page.getByText('Saving…').waitFor();
        assert.equal(await first.evaluate(el => document.activeElement === el), true, 'slow save keeps keyboard focus');
        await page.evaluate(() => window.releaseReadiness());
        await page.waitForFunction(k => JSON.parse(localStorage.getItem(k))?.state.choice, READINESS_KEY);
        await settled();
        assert.equal(await first.evaluate(el => document.activeElement === el), true, 'saved selection keeps keyboard focus');
        await page.keyboard.press('ArrowDown');
        await page.waitForFunction(([k, id]) => JSON.parse(localStorage.getItem(k)).state.choice === id, [READINESS_KEY, item.options[1].id]);
      }
      await choose(chosen);
      if (width === 320 && !i) {
        await press('Back');
        await button(/^Unit 1 check.*Resume at 1 of 6/).waitFor();
        await press(/^Unit 1 check/);
        await page.waitForURL(/\/readiness-check/);
        await role('radio', tidy(chosen.label)).waitFor();
        await reload(role('radio', tidy(chosen.label)));
        assert.equal(await role('radio', tidy(chosen.label)).getAttribute('aria-checked'), 'true');
      }
      if (!i && touch) {
        const pos = await button('Check').boundingBox();
        await press('Check');
        await page.touchscreen.tap(pos.x + pos.width / 2, pos.y + pos.height / 2);
      } else if (i === 2) await button('Check').evaluate(el => { el.click(); el.click(); });
      else await press('Check');
      if (!firstTry) {
        await button('Try again').waitFor();
        assert.equal(await button('Why?').count(), 0);
        assert.equal(await page.getByTestId('readiness-worked').count(), 0);
        assert.equal((await stored()).stage, 'hint');
        assert.ok((await seen()).includes(tidy(chosen.hint)));
        await inspect(item.id + '-hint');
        if (width === 320 && !i) await reload(button('Try again'));
        await press('Try again');
        await button('Check').waitFor();
        assert.ok(await button('Check').isDisabled());
        assert.ok(await role('radio', tidy(chosen.label) + ', incorrect').isDisabled());
        await inspect(item.id + '-retry');
        await choose(corrected ? good : wrong[1]);
        if (width === 320 && !i) await reload(button('Check'));
        await press('Check');
      } else independent++;
      await role('heading', firstTry ? 'Correct' : corrected ? 'Correct on retry' : 'Not quite').waitFor();
      await button('Why?').waitFor();
      const entry = await stored();
      assert.equal(entry.stage, 'settled');
      assert.equal(entry.answers.length, i + 1);
      assert.equal(entry.answers[i].first, chosen.id);
      if (!firstTry) assert.equal(entry.answers[i].second, corrected ? good.id : wrong[1].id);
      await inspect(item.id + '-verdict');
      if (!i && touch) await reload(button('Why?'));
      await press('Why?');
      await (touch ? page.getByTestId('answer-explanation') : button('Hide explanation')).waitFor();
      assert.ok((await seen()).includes(tidy(item.why)));
      if (touch) {
        await inspect(item.id + '-why');
        if (!i) await page.keyboard.press('Escape');
        else await press('Back to answer');
      } else await press('Hide explanation');
      await button('Why?').waitFor();
      assert.deepEqual(await stored(), entry, 'an explanation is read-only');
      const action = button(i === bank.length - 1 ? 'See results' : 'Next question');
      if (i === 2) {
        // Closing Why? can beat the verdict's tap guard. Wait for a real target,
        // then deliver both clicks in the same frame without Playwright spacing them out.
        await action.click({ trial: true });
        await action.evaluate(el => { el.click(); el.click(); });
      } else await tap(action);
    }
    const result = role('heading', independent + '/' + bank.length + ' on first try');
    await result.waitFor();
    await inspect('result');
    const receipt = await stored();
    assert.equal(receipt.stage, 'complete');
    assert.deepEqual(await rest(), before, 'practice, streak and graded records must stay unchanged');
    await reload(result);
    for (const item of bank) {
      await press(new RegExp('^' + item.label + '\\.'));
      await role('heading', tidy(item.prompt)).waitFor();
      await inspect(item.id + '-detail');
      for (let part = 2; await button('Next part').isVisible(); part++) {
        assert.ok(part <= 5, 'review should never get stuck on one page');
        await press('Next part');
        await inspect(item.id + '-detail-' + part);
      }
      if (item.levelId === 'motion') {
        await button('Open lesson').waitFor();
        await press('Open lesson');
        await page.waitForURL(new RegExp('/lesson/' + item.lessonId));
        await press('Close the lesson');
        if (await button('Leave').isVisible()) await press('Leave');
        await page.waitForURL(/\/readiness-check/);
        await button('Open lesson').waitFor();
        assert.deepEqual(await stored(), receipt);
      } else {
        assert.equal(await button('Open lesson').count(), 0);
        assert.ok((await seen()).includes('Finish Motion first.'));
        assert.ok(!(await seen()).includes('Finish Motion to unlock.'), 'Motion alone does not unlock all five later sections');
      }
      if (touch) await press('Back'); else await page.keyboard.press('Escape');
      await result.waitFor();
    }
    await press('Back to Practice');
    await button(/^Unit 1 check.*View results/).waitFor();
    await inspect('result-link');
    await press(/^Unit 1 check/);
    await result.waitFor();
    assert.deepEqual(await stored(), receipt);
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(width, page.url(), await page.locator('body').innerText());
    if (process.env.READINESS_SHOTS) await page.screenshot({path: path.join(process.env.READINESS_SHOTS, width + '-error.png')});
    throw e;
  } finally { await page.close(); }
}

async function recovery(browser) {
  const context = await browser.newContext({ viewport: { width: 375, height: 667 }, reducedMotion: 'reduce' });
  context.setDefaultTimeout(7500);
  const a = await context.newPage();
  const b = await context.newPage();
  const errors = [];
  for (const page of [a, b]) page.on('pageerror', e => errors.push(e.message));
  const open = async page => {
    await page.goto(new URL('/readiness-check', origin).href);
    await page.getByRole('button', { name: 'Check', exact: true }).waitFor();
  };
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const radio = (page, n) => page.getByRole('radio', { name: tidy(bank[0].options[n].label), exact: true });
  const read = () => a.evaluate(key => localStorage.getItem(key), READINESS_KEY);
  try {
    await open(a);
    await open(b);
    await a.evaluate(key => {
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k, v) {
        if (k === key) {
          Storage.prototype.setItem = set;
          throw new DOMException('No space', 'QuotaExceededError');
        }
        set.call(this, k, v);
      };
    }, READINESS_KEY);
    await radio(a, 0).click();
    await button(a, 'Try again').waitFor();
    assert.equal(await read(), null, 'a failed draft is not a checked answer');
    await button(a, 'Try again').click();
    await button(a, 'Check').click();
    await button(a, 'Try again').waitFor();
    const first = await read();
    assert.equal(JSON.parse(first).state.stage, 'hint');
    await radio(b, 1).click();
    await button(b, 'Load latest answers').waitFor();
    assert.equal(await read(), first, 'a stale tab cannot replace an answer');
    await button(b, 'Load latest answers').click();
    await button(b, 'Try again').waitFor();
    assert.ok(tidy(await b.locator('body').innerText()).includes(tidy(bank[0].options[0].hint)));
    await a.evaluate(key => localStorage.setItem(key, 'damaged'), READINESS_KEY);
    await a.reload();
    await button(a, 'Try without saving').click();
    await a.setViewportSize({ width: 320, height: 568 });
    await a.addStyleTag({ content: '[dir="auto"]{font-size:24px!important;line-height:32px!important;}' });
    await radio(a, 0).click();
    await button(a, 'Check').click();
    await button(a, 'Try again').click();
    if (await button(a, 'Next part').isVisible()) await button(a, 'Next part').click();
    await radio(a, 2).click();
    await button(a, 'Check').click();
    await button(a, 'Why?').waitFor();
    await a.getByText('Correct answer:', { exact: false }).waitFor();
    assert.equal(await read(), 'damaged', 'temporary check leaves damaged data alone');
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    await recovery(browser);
    console.log('PASS failed write, stale tab and temporary check');
    for (const [width, height, touch] of [[320,568,true], [390,844,true], [900,850,false]]) {
      await run(browser, width, height, touch);
      console.log('PASS', width, height);
    }
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
