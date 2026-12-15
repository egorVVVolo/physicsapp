// Disposable browser storage only. Run after an Expo Web export; no device data is touched.
const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8098');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const { freshItem, freshBank } = require('../../src/practice/fresh-bank.ts');
const { FRESH_KEY } = require('../../src/practice/fresh-state.ts');

async function run(browser, width, height, colorScheme) {
  const page = await browser.newPage({ viewport: { width, height }, colorScheme, hasTouch: true, isMobile: true,
    reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(7500);
  const here = page.locator(':not([inert], [inert] *)');
  const role = (role, name) => page.getByRole(role, { name, exact: typeof name === 'string' }).and(here);
  const button = name => role('button', name);
  const state = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), FRESH_KEY);
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  async function find(node) {
    const next = button('Next part').or(button('View next part'));
    // A pending save can leave the previous question on screen for several frames.
    // Wait for either the target or its paging control before deciding where to tap.
    const ready = node.or(next).filter({ visible: true }).first();
    for (let i = 0; i < 5; i++) {
      await settle();
      await ready.waitFor();
      if (await node.isVisible()) break;
      await next.tap();
    }
    await node.waitFor(); return node;
  }
  async function press(name) { await (await find(button(name))).tap(); }
  async function keyboardStarter() {
    const focused = async target => {
      await target.waitFor(); await settle();
      assert.equal(await target.evaluate(el => el === document.activeElement), true, 'lost focus: ' + await target.innerText());
    };
    await page.goto(new URL('/revise', origin).href);
    await button('Try 1 question').press('Enter');
    await page.getByTestId('swim-distances').waitFor();
    assert.equal(await page.getByTestId('swim-averages').count(), 0);
    await inspect('first-comparison');
    await role('radio', 'Sam').press('Space');
    await button('Check').press('Enter');
    await focused(button('Try again'));
    await inspect('keyboard-miss');
    await page.getByText('Shows answer', { exact: true }).waitFor();
    assert.equal(await page.getByTestId('swim-averages').count(), 0);
    assert.equal((await state()).active.attempts[0].solutionSeen, false);
    await button('Why?').press('Enter');
    await focused(button('Back to answer'));
    await page.getByTestId('swim-averages').waitFor();
    await page.keyboard.press('Escape');
    await focused(button('Why?'));
    await button('Try again').press('Enter');
    await focused(role('radio', 'Jo'));
    assert.ok(await button('Check').isDisabled());
    await page.keyboard.press('Space');
    await button('Check').press('Enter');
    await focused(button('Why?'));
    await button('See result').press('Enter');
    const row = button(/^At the whistle\. Correct after seeing the solution$/);
    await focused(row);
    const before = await state();
    assert.equal(before.history[0].attempts[0].outcome, 'revealed');
    await page.keyboard.press('Enter');
    await focused(button('Back to results'));
    await page.keyboard.press('Enter');
    await focused(row);
    assert.deepEqual(await state(), before, 'reviewing the answer must not change the result');
  }
  async function inspect(name) {
    await settle();
    const metrics = await page.evaluate(() => {
      const bodies = [...document.querySelectorAll('[data-testid=phone-page-body]')].filter(el=>el.clientHeight > 0);
      return { spill: Math.max(0, ...bodies.map(b => b.scrollHeight-b.clientHeight)),
        x: document.documentElement.scrollWidth - innerWidth, y: document.documentElement.scrollHeight - innerHeight,
        fallback: document.querySelectorAll('[data-testid=phone-page-fallback]').length };
    });
    assert.ok(Object.values(metrics).every(n => n <= 1) && metrics.fallback === 0, name + ': ' + JSON.stringify(metrics));
    if (process.env.FRESH_SHOTS) {
      await page.waitForTimeout(260);
      await page.screenshot({path: path.join(process.env.FRESH_SHOTS, width + '-' + name + '.png')});
    }
  }
  async function answer(item, good, doubleAt) {
    if (item.screen.kind === 'choice') {
      const option = item.screen.options.find(o => !!o.correct === good);
      await (await find(role('radio', option.label))).tap();
    } else {
      const { value, unit } = item.screen.answer;
      await (await find(role('textbox', 'Value and unit'))).fill((good ? value : value + 100) + ' ' + unit);
    }
    if (doubleAt) {
      // Tap the same screen coordinate, not the same locator: the second tap
      // can hit a new button after the local writer resolves.
      const box = await (await find(button('Check'))).boundingBox();
      const tap = () => page.touchscreen.tap(box.x + box.width * doubleAt, box.y + box.height / 2);
      await tap(); await tap(); await settle();
    } else await press('Check');
    await role('heading', good ? 'Correct' : 'Not quite').waitFor();
    const active = (await state()).active;
    assert.equal(active?.itemIds[active.index], item.id, 'one Check cannot also advance or finish the set');
    assert.ok(active.attempts[active.index].checked, 'one Check cannot also trigger Try again');
  }
  async function interrupted() {
    await page.goto(new URL('/practice/fresh?courseId=mechanics-materials&skillId=braking-signs&count=3', origin).href);
    await page.waitForURL(/sessionId=/);
    const { active, history } = await state();
    const [first, second, third] = active.itemIds.map(freshItem);
    await answer(first, true); await press('Next question');
    const input = role('textbox', 'Value and unit');
    await find(input);
    await page.evaluate(() => {
      for (const op of ['getItem', 'setItem']) {
        const original = Storage.prototype[op];
        Storage.prototype[op] = function (key, ...args) {
          if (this === localStorage && window.deny === op + ':' + key) throw Error('Test: storage unavailable');
          return original.call(this, key, ...args);
        };
      }
    });
    const deny = target => page.evaluate(key => { window.deny = key; }, target);
    const retry = async () => { await button('Try again').waitFor(); await deny(''); await press('Try again'); };
    const value = second.screen.answer.value + ' ' + second.screen.answer.unit;
    await deny('setItem:' + FRESH_KEY);
    await input.fill(value);
    await retry();
    assert.equal(await (await find(input)).inputValue(), value, 'retry recovers the actual draft, not the last stored value');
    assert.equal((await state()).active.attempts[1].checks, 0);
    await deny('setItem:' + FRESH_KEY);
    // One profile fails the Check itself. The other queues edits and Check
    // behind a pending writer to model a slow phone when the first edit fails.
    const queued = width === 390;
    const finalValue = queued ? '+' + value : value;
    if (queued) {
      await page.evaluate(key => new Promise(ready => {
        void navigator.locks.request(key, () => new Promise(release => {
          window.releaseWriter = release;
          ready();
        }));
      }), FRESH_KEY);
      await input.fill('2'); await input.fill(finalValue);
    }
    await press('Check');
    if (queued) {
      assert.ok(await button('Finish now').isDisabled());
      assert.ok(await button('Back').isDisabled());
      await page.evaluate(() => window.releaseWriter());
    }
    await button('Try again').waitFor();
    assert.equal((await state()).active.attempts[1].checks, 0);
    await retry();
    await role('heading', 'Correct').waitFor();
    const saved = (await state()).active.attempts[1];
    assert.equal(saved.checks, 1, 'one submitted answer, one check');
    assert.equal(saved.submitted.value, finalValue);
    await press('Next question'); await answer(third, true);
    await deny('getItem:streak/v1');
    await press('See result');
    await button('Try again').waitFor();
    assert.ok((await state()).pendingDay, 'receipt is durable before streak recovery');
    await retry();
    await role('heading', '3 of 3 on your own').waitFor();
    const done = await state();
    assert.equal(done.pendingDay, undefined);
    assert.equal(done.history[0].sessionId, active.sessionId);
    assert.deepEqual(done.history.slice(1), history, 'one receipt, no history rewrite');
  }
  async function readOnly() {
    const result = (await state()).history[0];
    const raw = JSON.stringify(await state());
    await page.goto(new URL('/revision-library', origin).href);
    await press(/^Practice results/);
    const row = button(/^Signed area\. 1 of 3 on your own\. Today, \d{2}:\d{2}$/);
    await row.waitFor();
    await inspect('history');
    await row.tap();
    await page.waitForURL(new RegExp('resultId=' + result.sessionId));
    await press('Done');
    await role('heading', 'Practice results').waitFor();
    await page.goto(new URL('/practice/fresh?resultId=' + result.sessionId, origin).href);
    await button('Done').waitFor();
    await press(new RegExp('^' + freshItem(result.attempts[0].itemId).title));
    await press('Back to results');
    await button('Done').waitFor();
    assert.equal(JSON.stringify(await state()), raw);
  }
  try {
    await page.goto(new URL('/revise', origin).href);
    await button('Try 1 question').waitFor();
    await press('Try 1 question');
    await page.waitForURL(/sessionId=/);
    const starter = freshBank.find(item => item.starter);
    assert.ok(await (await find(button('Check'))).isDisabled(), 'no answer selected');
    await answer(starter, true, 0.7);
    await press('Why?'); await press('Back to answer');
    await press('See result');
    await role('heading', '1 of 1 on your own').waitFor();
    await page.reload();
    await role('heading', '1 of 1 on your own').waitFor();
    assert.equal((await state()).history.length, 1);
    assert.equal(await page.evaluate(() => localStorage.getItem('streak/v1')), null);
    await press('Done');
    await page.evaluate(() => localStorage.setItem('finished/v1', JSON.stringify(['average-speed','velocity-graph','constant-acceleration'])));
    await page.goto(new URL('/revise', origin).href);
    await press('Choose a topic'); await press(/^Signed area/); await press('Start 3 new questions');
    await page.waitForURL(/sessionId=/);
    const initial = (await state()).active;
    const items = initial.itemIds.map(freshItem);
    await inspect('signed');
    await answer(items[0], false, width === 320 ? 0.07 : 0.7);
    await inspect('miss');
    const advance = await button('Next question').boundingBox();
    const retry = await button('Try again').boundingBox();
    assert.ok(advance && retry && advance.width >= 44 && advance.height >= 44 &&
      advance.x + advance.width < retry.x && retry.x + retry.width <= width,
      'The question advance action is a separate touch target from retry and part navigation');
    assert.ok(!(await page.locator('body').innerText()).includes(items[0].screen.why));
    await press('Why?'); await button('Back to answer').waitFor();
    await inspect('why');
    // Escape used to dismiss an input method or held down must not pop two screens.
    await page.evaluate(() => {
      for (const flags of [{ isComposing:true }, { repeat:true }, {}]) {
        const event = new KeyboardEvent('keydown', { key:'Escape', bubbles:true, cancelable:true, ...flags });
        if (!Object.keys(flags).length) event.preventDefault();
        document.dispatchEvent(event);
      }
    });
    await settle();
    assert.ok(await button('Back to answer').isVisible(), 'A consumed Escape stays on Why');
    await page.keyboard.press('Escape');
    await button('Try again').waitFor();
    await press('Try again');
    assert.ok(await (await find(button('Check'))).isDisabled());
    assert.equal(await page.getByRole('radio', { checked: true }).and(here).count(), 0);
    await page.reload();
    assert.ok(await (await find(button('Check'))).isDisabled(), 'restored retry must still require a new pick');
    assert.equal((await state()).active.attempts[0].checks, 1);
    await answer(items[0], true); await press('Next question');
    const input = role('textbox', 'Value and unit');
    await (await find(input)).press('Enter');
    assert.equal(await page.getByRole('alert').and(here).filter({hasText: /unit|Use |number/i}).count(), 0);
    for (const value of ['abc', '12 kg', '12']) {
      await (await find(input)).fill(value); await press('Check');
      await page.getByRole('alert').and(here).filter({hasText: /unit|Use |number/i}).waitFor();
      assert.equal((await state()).active.attempts[1].checks, 0);
    }
    await press('Back'); await press('Continue practice');
    assert.equal(await (await find(input)).inputValue(), '12');
    await press('Hint'); await answer(items[1], true); await press('Next question');
    await answer(items[2], true); await press('Why?'); await press('Back to answer'); await press('See result');
    await role('heading', '1 of 3 on your own').waitFor();
    await inspect('receipt');
    assert.deepEqual((await state()).history[0].attempts.map(a=>a.outcome), ['revealed', 'assisted', 'independent']);
    await readOnly();
    await page.goto(new URL('/practice/fresh?courseId=mechanics-materials&skillId=average-speed&count=3',origin).href);
    await page.waitForURL(/sessionId=/);
    const item = freshItem((await state()).active.itemIds[0]);
    await answer(item, false); await press('Try again');
    const { value, unit } = item.screen.answer;
    assert.equal(await (await find(input)).inputValue(), (value + 100) + ' ' + unit);
    assert.ok(await (await find(button('Check'))).isDisabled());
    await input.fill((value + 100) + ',00 ' + unit);
    assert.ok(await button('Check').isDisabled(), 'a different number format is not a new answer');
    await input.press('Enter'); await settle();
    assert.equal((await state()).active.attempts[0].checks, 1);
    await inspect('retry');
    await answer(item, true); await press('Next question');
    await press('Finish now'); await press('End set');
    await role('heading','1 of 3 checked').waitFor();
    const partial = (await state()).history[0];
    assert.deepEqual(partial.attempts.map(a=>a.outcome), ['corrected']);
    await inspect('partial');
    const before = JSON.stringify(await state());
    await page.goto(new URL('/practice/fresh?courseId=mechanics-materials&skillId=other',origin).href);
    await button('Back').waitFor();
    assert.equal(JSON.stringify(await state()), before);
    await interrupted();
    // Isolate this fresh guest from the interrupted-session fixtures above.
    await page.goto(new URL('/revise', origin).href);
    await page.evaluate(() => localStorage.clear());
    await keyboardStarter();
    assert.deepEqual(errors, []);
    console.log('PASS', width, colorScheme, 'double taps, Why, changed retries, invalid input, draft, history, early finish, malformed link, storage retry, keyboard handoffs');
  } catch (error) {
    console.error(page.url(), (await page.locator('body').innerText()).slice(-800));
    throw error;
  } finally { await page.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for (const profile of [[320,568,'dark'], [390,844,'light']]) await run(browser, ...profile);
  } finally { await browser.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });
