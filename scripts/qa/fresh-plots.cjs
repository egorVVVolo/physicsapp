// Run against a local Expo web export. All writes are in disposable browser profiles.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { freshBank, freshFeedback, freshItem, freshSkillTitle } = require('../../src/practice/fresh-bank.ts');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8098');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));

async function run(browser, width, height, large = false) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  const errors = [], seen = [];
  let frames = 0, stage;
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.setDefaultTimeout(6000);
  const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' })
    .and(page.locator(':not([inert], [inert] *)'));
  const button = name => role('button', name);
  const back = button('Previous part'), next = button('Next part').or(button('View next part'));
  const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), FRESH_KEY);
  const settle = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))));
  const tap = async el => { await el.tap(); await settle(); };
  const enabled = async el => await el.isVisible() && await el.isEnabled();
  async function first() {
    await settle();
    for (let i = 0; i < 10 && await enabled(back); i++) await tap(back);
  }
  async function find(node) {
    await settle();
    if (!await node.isVisible()) await first();
    for (let i = 0; i < 10 && !await node.isVisible() && await enabled(next); i++) await tap(next);
    await node.waitFor();
    return node;
  }
  const press = async name => tap(await find(button(name)));
  const shot = async name => {
    if (process.env.FRESH_SHOTS) {
      await page.screenshot({path: path.join(process.env.FRESH_SHOTS, width + (large ? '-large-' : '-') + name + '.png')});
    }
  };

  async function inspect(item, action, reveal = false) {
    stage = item.id + '-' + action;
    let diagrams = 0;
    await first();
    for (let i = 1; i <= 10; i++) {
      const flags = await page.getByTestId('fresh-player').evaluate((player, large) => {
        const flags = [];
        const body = player.querySelector('[data-testid="phone-page-body"]');
        if (body.scrollWidth > body.clientWidth + 1 || (!large && body.scrollHeight > body.clientHeight + 1)) flags.push('body overflow');
        for (const el of player.querySelectorAll('[role=button], [role=radio], input')) {
          const r = el.getBoundingClientRect();
          if (!r.height || getComputedStyle(el).visibility === 'hidden') continue;
          for (const text of el.querySelectorAll('div[dir=auto]')) {
            const range = document.createRange();
            range.selectNodeContents(text);
            const ink = range.getBoundingClientRect();
            const inset = text.innerText === 'Try again' ? 10 : -1;
            if (ink.left < r.left + inset || ink.right > r.right - inset) flags.push('clipped control: ' + text.innerText);
          }
          if (r.width < 43.9 || r.height < 43.9 || r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) {
            flags.push([el.getAttribute('aria-label') || el.innerText, r.toJSON()]);
          }
        }
        for (const svg of player.querySelectorAll('[role=img] svg')) {
          if (getComputedStyle(svg).visibility === 'hidden') continue;
          const rect = svg.getBoundingClientRect(), port = body.getBoundingClientRect();
          if (rect.top < port.top - 1 || rect.bottom > port.bottom + 1) flags.push('diagram behind footer');
          const box = svg.viewBox.baseVal;
          const labels = [...svg.querySelectorAll('text')].map(t => t.getBBox());
          for (const [j, b] of labels.entries()) {
            if (b.x < -1 || b.y < -1 || b.x + b.width > box.width + 1 || b.y + b.height > box.height + 1) flags.push('clipped label ' + j);
            if (labels.slice(j + 1).some(q => Math.min(b.x + b.width, q.x + q.width) > Math.max(b.x, q.x) + 1 &&
              Math.min(b.y + b.height, q.y + q.height) > Math.max(b.y, q.y) + 1)) flags.push('overlap at label ' + j);
          }
        }
        return flags;
      }, large);
      const img = role('img', /^(Positive is|Position against time)/);
      if (await img.isVisible()) {
        diagrams++;
        const alt = await img.getAttribute('aria-label');
        assert.equal(/Displacement:|Change:/.test(alt), reveal, stage + ' spoken evidence');
        assert.equal((await img.textContent()).includes('Δx'), reveal, stage + ' drawn evidence');
        if (item.visual?.tangent) assert.match(alt, /Dashed tangent through/);
        if (['ask', 'correct', 'why'].includes(action)) await shot(stage);
      }
      if (flags.length) { await shot(stage + '-part-' + i); errors.push([stage, i, flags]); }
      frames++;
      if (!await enabled(next)) break;
      await tap(next);
    }
    assert.equal(diagrams, item.visual ? 1 : 0, stage);
  }
  async function answer({ screen }, correct) {
    if (screen.kind === 'choice') {
      const option = screen.options.find(o => !!o.correct === correct);
      const radio = await find(role('radio', option.label));
      if (correct) await radio.press('Space'); else await tap(radio);
      await press('Check');
    } else {
      const { value, unit } = screen.answer;
      const field = await find(role('textbox', 'Value and unit'));
      await field.fill((correct ? value : value + 100) + ' ' + unit);
      if (correct) {
        // Model a visual-only keyboard resize as in mobile Safari.
        await page.evaluate(() => {
          Object.defineProperty(visualViewport, 'height', { value: innerHeight - 250, configurable: true });
          visualViewport.dispatchEvent(new Event('resize'));
        });
        await settle(); await settle();
        for (const el of [field, button('Check')]) {
          const fits = await el.evaluate(node => {
            const r = node.getBoundingClientRect();
            return r.top >= 0 && r.bottom <= visualViewport.height + 1 && node.contains(document.elementFromPoint(r.x + r.width / 2, r.bottom - 4));
          });
          if (!fits) { errors.push([stage, 'keyboard']); await shot(stage + '-keyboard'); }
        }
        await page.evaluate(() => { delete visualViewport.height; visualViewport.dispatchEvent(new Event('resize')); });
        await settle(); await field.press('Enter');
      } else await press('Check');
    }
    await role('heading', correct ? 'Correct' : 'Not quite').waitFor();
    await settle(); await settle();
    const { active } = await state(), { itemId, draft } = active.attempts[active.index];
    const item = freshItem(itemId);
    const cue = correct ? item.feedback : freshFeedback(item, draft.choice ?? parseFloat(draft.value));
    if (!await page.getByText(cue, { exact: true }).isVisible()) errors.push([item.id, 'hidden correction', correct, cue]);
  }
  try {
    await page.addInitScript(() => {
      localStorage.setItem('finished/v1', JSON.stringify(['average-speed', 'distance-direction', 'position-graph']));
    });
    for (const skill of ['displacement', 'position-slope']) {
      const expected = freshBank.filter(item => item.skillId === skill);
      assert.ok(expected.some(it => it.visual));
      for (let remaining = expected.length; remaining > 0; remaining -= 3) {
        await page.goto(new URL('/revise', origin).href);
        await press('Choose a topic'); await press(new RegExp('^' + freshSkillTitle(skill)));
        await press(/^Start \d new question/);
        await page.waitForURL(/sessionId=/);
        if (large) await page.addStyleTag({ content: '[data-testid=fresh-player] :is([dir=auto],input){font-size:29px!important;line-height:39px!important}' });
        const active = (await state()).active;
        assert.equal(active.skillId, skill);
        for (const [index, id] of active.itemIds.entries()) {
          const item = freshItem(id);
          seen.push(id);
          await page.getByText((index + 1) + ' of ' + active.itemIds.length, { exact: true }).waitFor();
          await inspect(item, 'ask');
          if (index === 1) {
            await press('Hint'); await settle();
            if (!await page.getByText(item.hint, { exact: true }).isVisible()) errors.push([id, 'hidden hint']);
            await inspect(item, 'hint');
          }
          await answer(item, false); await inspect(item, 'miss');
          if (!large && id === 'slope-tangent') {
            const before = await state();
            await page.reload();
            await role('heading', 'Not quite').waitFor();
            await inspect(item, 'reload');
            assert.deepEqual(await state(), before, 'restored checked answer');
          }
          if (index === 0) {
            await press('Why?'); await inspect(item, 'why', true); await press('Back to answer');
          }
          await press('Try again'); await inspect(item, 'retry', index === 0);
          await answer(item, true); await inspect(item, 'correct', true);
          const saved = (await state()).active.attempts[index];
          assert.equal(saved.checks, 2);
          assert.equal(saved.outcome, ['revealed', 'assisted', 'corrected'][index]);
          await press(index + 1 === active.itemIds.length ? 'See result' : 'Next question');
        }
        const snapshot = await state();
        assert.equal(snapshot.history[0].complete, true);
        for (const item of active.itemIds.map(freshItem)) {
          await press(new RegExp('^' + item.title));
          await inspect(item, 'review', true);
          await press('Back to results');
        }
        assert.deepEqual(await state(), snapshot, 'read-only review');
      }
      assert.deepEqual(seen.splice(0).sort(), expected.map(it => it.id).sort());
    }
    assert.deepEqual(errors, []);
    console.log('PASS', { width, height, large, frames }, 'Practice, diagram labels, Hint, retry, reveal, grading, history');
  } catch (error) {
    console.error(stage, page.url(), (await page.locator('body').innerText()).slice(-400), JSON.stringify(errors));
    await shot('failure'); throw error;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.PLAYWRIGHT_CHROMIUM});
  try {
    for (const profile of [[320, 568], [390, 844], [320, 568, true]]) await run(browser, ...profile);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
