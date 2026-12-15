// Real guest journeys, without setting storage or using internal lesson links.
// Serve a static Expo web export on loopback. See docs/qa/first-pilot.md.
const assert = require('node:assert/strict');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8586/');
assert.ok(origin.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)
  && origin.href === origin.origin + '/', 'Use a local HTTP root, not a deployed app');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

async function launch(profile, { width, height, colorScheme, reducedMotion }, errors) {
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH,
    viewport: { width, height }, colorScheme, reducedMotion, hasTouch: true, isMobile: true, serviceWorkers: 'block',
  });
  context.setDefaultTimeout(10000);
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

  return context;
}

async function visit(device, outcome) {
  const { width, height, colorScheme, reducedMotion } = device;
  const retry = outcome === 'corrected' || outcome === 'revealed';
  const full = outcome === 'corrected' || outcome === 'independent';
  const errors = [];
  const profile = mkdtempSync(join(tmpdir(), 'physicsapp-pilot-'));
  let context, page;

  // Expo keeps inactive tabs mounted. Only accept controls from the foreground.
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
  const open = async (fresh = false) => {
    page = await context.newPage();
    const response = await page.goto(origin.href);
    assert.ok(response.ok(), 'Missing export index');
    if (fresh) {
      await button('Skip to Home').waitFor();
      assert.equal(await button('Start').count(), 0, 'No ordinary Home before the first experiment');
      if (full) {
        await tap(retry ? 'Dropped ball' : 'Together');
        await button('Start first lesson').waitFor();
      } else {
        await tap('Skip to Home');
        await button('Start').waitFor();
      }
    } else {
      await role('heading', 'Average speed').waitFor();
      assert.equal(await button('Skip to Home').count(), 0, 'No repeat experiment after reopening');
    }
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
  const lesson = async () => {
    await tap('Start first lesson');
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
    await role('img', 'Original run. 8 s').waitFor();
    assert.ok(await button('Run with the wait').isDisabled());
    assert.equal(await role('img', '4 s at the gate. 12 s').count(), 0, 'No answer before testing the delay');
    const before = await saved(progressKey);
    await tap(retry ? 'Higher' : 'Lower');
    await tap('Run with the wait');
    await role('img', '4 s at the gate. 12 s').waitFor();
    await page.getByText(retry ? 'You chose: Higher' : 'Your prediction fits', { exact: true }).waitFor();
    assert.deepEqual(await saved(progressKey), before, 'A prediction is not a mark');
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
    return paused.state.index;
  };
  const explain = async () => {
    await tap('Why?');
    // The accessible derivation and the decorative lane graphic both carry the readings.
    await page.getByText(/^Jo averages 24.*1\.2\s*m\/s.*Sam averages 21.*1\.05\s*m\/s/).waitFor();
    await page.getByTestId('swim-averages').waitFor();
    await tap('Back to answer');
  };
  const reachChoices = async () => {
    // At 320 px a hint can take its own page. Use the same control as the learner.
    const choice = role('radio', 'Jo');
    await button('Next part').or(choice).first().waitFor();
    if (await button('Next part').isVisible()) await tap('Next part');
    await choice.waitFor();
  };
  try {
    context = await launch(profile, device, errors);
    await open(true);
    assert.equal(await saved(progressKey), null);
    assert.equal(await saved(practiceKey), null);
    const pausedAt = full ? await lesson() : undefined;
    await tap('Practice', 'tab');
    await tap('Try 1 question');
    assert.ok(await button('Check').isDisabled());
    if (outcome === 'assisted') {
      await tap('Hint');
      await page.getByText('Compare the distances covered in the same time.', { exact: true }).waitFor();
      await reachChoices();
    }
    if (retry) {
      await tap('Sam', 'radio');
      await tap('Check');
      await role('heading', 'Not quite').waitFor();
      await page.getByText('The whistle tells you the final speed, not the whole swim.', { exact: true }).waitFor();
      await page.reload();
      await role('heading', 'Not quite').waitFor();
      if (outcome === 'revealed') await explain();
      await tap('Try again');
      assert.ok(await button('Check').isDisabled(), 'A retry needs a new answer');
    }
    await tap('Jo', 'radio');
    await page.waitForFunction(k => JSON.parse(localStorage.getItem(k)).active.attempts[0].draft.choice === 'a', practiceKey);
    const draft = await saved(practiceKey);
    assert.equal(draft.active.attempts[0].checked, false);
    assert.equal(draft.active.attempts[0].checks, retry ? 1 : 0);

    // Reopen the same disposable profile in a new browser process. No injected storage or direct route.
    await context.close();
    context = await launch(profile, device, errors);
    await open();
    await tap('Practice', 'tab');
    await button('Continue practice').waitFor();
    const status = retry ? 'Retry in progress' : '0 of 1 checked';
    assert.ok(await page.getByText(status, { exact: true }).isVisible(), 'Expected active status: ' + status);
    await tap('Continue practice');
    await reachChoices();
    assert.equal(await role('radio', 'Jo').getAttribute('aria-checked'), 'true');
    assert.deepEqual(await saved(practiceKey), draft, 'Reopening must not submit or forget the draft');
    await tap('Check');
    await role('heading', 'Correct').waitFor();
    await explain();
    await tap('See result');
    const score = outcome === 'independent' ? '1 of 1 on your own' : '0 of 1 on your own';
    const result = 'At the whistle. ' + {
      independent: 'On your own', corrected: 'Corrected on retry',
      assisted: 'With a hint', revealed: 'Correct after seeing the solution',
    }[outcome];
    await role('heading', score).waitFor();
    await button(result).waitFor();
    const receipt = await saved(practiceKey);
    assert.equal(receipt.active, null);
    assert.equal(receipt.history.length, 1);
    const [attempt] = receipt.history[0].attempts;
    assert.equal(attempt.outcome, outcome);
    assert.equal(attempt.firstAnswer.choice, retry ? 'b' : 'a');
    assert.equal(attempt.submitted.choice, 'a');
    assert.equal(attempt.usedHint, outcome === 'assisted');
    assert.equal(attempt.checks, retry ? 2 : 1);
    assert.equal(attempt.firstTryCorrect, !retry);
    assert.equal(attempt.solutionBeforeCorrect, outcome === 'revealed', 'Only Why? before a correct answer changes the mark');
    await page.reload();
    await role('heading', score).waitFor();
    await button(result).waitFor();
    assert.deepEqual(await saved(practiceKey), receipt, 'Reload must not reissue or repeat a score');
    await tap(result);
    await page.getByText(/Your answer: Jo/).waitFor();
    if (retry) await page.getByText(/First answer: Sam/).waitFor();
    await tap('Back to results');
    await tap('Done');
    assert.deepEqual(await saved(practiceKey), receipt, 'Review is read-only');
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
    await button(full ? 'Continue' : 'Start').waitFor();
    assert.equal((await saved(progressKey))?.state.index, pausedAt, 'Keep lesson position');
    assert.equal(await saved('runs/v1/average-speed'), null, 'No unearned lesson result');
    assert.deepEqual(errors, []);
    console.log('PASS', width, height, colorScheme, reducedMotion, full ? 'guest → flight → cart → resume →' : 'guest → skip →',
      'Practice → browser restart →', result, '→ review → preferences → Home');
  } catch (e) {
    console.error('FAIL', width, page && new URL(page.url()).pathname, errors);
    throw e;
  } finally {
    try { await context?.close(); }
    finally { rmSync(profile, { recursive: true, force: true, maxRetries: 3 }); }
  }
}

(async () => {
  const small = { width: 320, height: 568, colorScheme: 'dark', reducedMotion: 'reduce' };
  const large = { width: 390, height: 844, colorScheme: 'light', reducedMotion: 'no-preference' };
  await visit(small, 'corrected');
  await visit(large, 'independent');
  await visit(small, 'assisted');
  await visit(large, 'revealed');
})().catch(error => { console.error(error); process.exitCode = 1; });
