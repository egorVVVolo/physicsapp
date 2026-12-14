// One first-visit journey, without setting storage or using internal lesson links.
// Serve a static Expo web export on loopback. See docs/qa/first-pilot.md.
const assert = require('node:assert/strict');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8586/');
assert.ok(origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
  && origin.href === origin.origin + '/', 'Use a local HTTP root, not a deployed app');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function visit(browser, { width, height, colorScheme, reducedMotion, retry }) {
  const context = await browser.newContext({
    viewport: { width, height }, colorScheme, reducedMotion, hasTouch: true, isMobile: true, serviceWorkers: 'block',
  });
  context.setDefaultTimeout(10000);
  const errors = [];
  context.on('page', p => {
    p.on('pageerror', e => errors.push(e.message));
    p.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  });
  context.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname); });
  await context.route('**/*', route => {
    const req = route.request();
    if (new URL(req.url()).origin === origin.origin && req.method() === 'GET') return route.continue();
    errors.push('Unexpected request: ' + req.method() + ' ' + req.resourceType());
    return route.abort();
  });

  // Expo keeps inactive tabs mounted. Only accept controls from the foreground.
  let page;
  const role = (type, name) => page.getByRole(type, { name, exact: true })
    .and(page.locator(':not([inert], [inert] *)')).filter({ visible: true });
  const button = name => role('button', name);
  const saved = key => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const tap = async (name, type = 'button') => {
    const target = role(type, name);
    await target.tap({ trial: true });
    const scrolled = await target.evaluate(el => {
      for (let node = el; node; node = node.parentElement) {
        if (Math.abs(node.scrollLeft) > 1 || Math.abs(node.scrollTop) > 1) return true;
      }
      return false;
    });
    assert.ok(!scrolled, name + ': control required scrolling');
    const box = await target.boundingBox();
    assert.ok(box && box.width >= 44 && box.height >= 44 && box.x >= -1 && box.y >= -1
      && box.x + box.width <= width + 1 && box.y + box.height <= height + 1, name + ': ' + JSON.stringify(box));
    await target.tap();
  };
  const open = async () => {
    page = await context.newPage();
    const response = await page.goto(origin.href);
    assert.ok(response.ok(), 'Missing export index');
    await role('heading', 'Average speed').waitFor();
    await button('Skip the opening animation').waitFor({ state: 'hidden' });
  };
  const leave = async () => {
    await tap('Close the lesson');
    await tap('Leave');
    await page.waitForURL(origin.href);
    await button('Continue').waitFor();
  };
  const reduced = reducedMotion === 'reduce';
  const progressKey = 'progress/v2/average-speed';
  const practiceKey = 'progress/fresh/v1';
  try {
    await open();
    assert.equal(await saved(progressKey), null);
    assert.equal(await saved(practiceKey), null);
    await tap('Start');
    await page.waitForURL(url => url.pathname === '/lesson/average-speed');
    await button('Cart B').waitFor();
    assert.equal(await page.getByText('Cart A arrives first').count(), 0, 'No answer before prediction');
    await tap('Cart B');
    await role('img', 'Cart A finishes in 8 seconds. Cart B finishes in 9 seconds.').waitFor();
    await page.getByText(/You picked B.*less time/).waitFor();
    assert.equal(await button('Replay').isVisible(), !reduced);
    await tap('Continue');
    await tap('Show the speed changes');
    await tap('Compare the times');
    const clock = role('textbox', 'Time for cart B in seconds');
    assert.ok(await button('Check time').isDisabled());
    await clock.fill('3');
    await tap('Check time');
    await page.getByText(/short of the diamond/).waitFor();
    assert.ok(await button('Check time').isDisabled(), 'Unchanged miss cannot be resubmitted');
    await clock.fill('6');
    await tap('Check time');
    await page.getByText(/Correct.*18\s*m.*3\s*m\/s.*6\s*s/).waitFor();
    await tap('Add the faster legs');
    await tap('Compare average speeds');
    await tap('Use the race data');
    await page.getByText(/Only A spends equal time/).waitFor();
    await tap('Test a delayed run');
  await tap('Lower');
  await tap('Run with the wait');
  await tap('Try the steps');
    const order = 'Put the steps in order';
    await role('heading', order).waitFor();
    await tap('Close the lesson');
    await tap('Keep going');
    await role('heading', order).waitFor();
    await leave();
    const paused = await saved(progressKey);

    // Reopen the user-facing root in a new tab in the same disposable profile.
    await page.close();
    await open();
    await tap('Continue');
    await role('heading', order).waitFor();
    await leave();
    await tap('Practice', 'tab');
    await tap('Try 1 question');
    assert.ok(await button('Check').isDisabled());
    if (retry) {
      await tap('Sam', 'radio');
      await tap('Check');
      await role('heading', 'Not quite').waitFor();
      await page.getByText('The whistle tells you the final speed, not the whole swim.', { exact: true }).waitFor();
      await page.reload();
      await role('heading', 'Not quite').waitFor();
      await tap('Try again');
      assert.ok(await button('Check').isDisabled(), 'A retry needs a new answer');
    }
    await tap('Jo', 'radio');
    await tap('Check');
    await role('heading', 'Correct').waitFor();
    await tap('Why?');
    await page.getByText(/1\.2\s*m\/s.*1\.05\s*m\/s/).waitFor();
    await tap('Back to answer');
    await tap('See result');
    const score = retry ? '0 of 1 on your own' : '1 of 1 on your own';
    const result = 'At the whistle. ' + (retry ? 'Corrected on retry' : 'On your own');
    await role('heading', score).waitFor();
    await button(result).waitFor();
    const receipt = await saved(practiceKey);
    assert.equal(receipt.active, null);
    assert.equal(receipt.history.length, 1);
    const [attempt] = receipt.history[0].attempts;
    assert.equal(attempt.outcome, retry ? 'corrected' : 'independent');
    assert.equal(attempt.checks, retry ? 2 : 1);
    assert.equal(attempt.firstTryCorrect, !retry);
    assert.equal(attempt.solutionBeforeCorrect, false, 'Reading Why? afterwards must not change the mark');
    await page.reload();
    await role('heading', score).waitFor();
    await button(result).waitFor();
    assert.deepEqual(await saved(practiceKey), receipt, 'Reload must not reissue or repeat a score');
    await tap('Done');
    await tap('Me', 'tab');
    await tap('Settings');
    const motion = on => page.getByLabel('Reduced motion: ' + (on ? 'on' : 'off') + '. Follows your phone\'s setting.', { exact: true });
    await motion(reduced).waitFor();
    await page.emulateMedia({ reducedMotion: reduced ? 'no-preference' : 'reduce' });
    await motion(!reduced).waitFor();
    await tap('Sound', 'switch');
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('prefs/v1'))?.sound === false);
    await page.reload();
    await motion(!reduced).waitFor();
    assert.equal(await role('switch', 'Sound').getAttribute('aria-checked'), 'false');
    await tap('Back');
    await tap('Home', 'tab');
    await button('Continue').waitFor();
    assert.equal((await saved(progressKey)).state.index, paused.state.index, 'Keep lesson position');
    assert.equal(await saved('runs/v1/average-speed'), null, 'No unearned lesson result');
    assert.deepEqual(errors, []);
    console.log('PASS', width, height, colorScheme, reducedMotion, 'guest → cart → clock → leave → reopen →', result, '→ reload → preferences → Home');
  } catch (e) {
    console.error('FAIL', width, page && new URL(page.url()).pathname, errors);
    throw e;
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH });
  try {
    await visit(browser, { width: 320, height: 568, colorScheme: 'dark', reducedMotion: 'reduce', retry: true });
    await visit(browser, { width: 390, height: 844, colorScheme: 'light', reducedMotion: 'no-preference', retry: false });
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
