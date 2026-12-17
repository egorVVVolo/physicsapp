// Device-shaped web acceptance. Never use a signed-in profile or a non-loopback origin.
// PLAYWRIGHT_MODULE=/path/to/playwright PLAYWRIGHT_CHROMIUM=/path/to/chrome \
// node scripts/qa/prediction-evidence.mjs http://127.0.0.1:8143
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { predictionAction, predictionPrompt } from '../../src/lesson/predictions/prompts.ts';
import { shuffled } from '../../src/session/shuffle.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8143');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const ids = course.levels.flatMap(s => s.id === 'motion' ? [] : s.lessons.filter(l => l.ready).map(l => l.id));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const shots = process.env.QA_SHOTS;
const errors = [];
let passed = 0;

async function visit(id, width, height) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(6000);
  const compact = width !== 390;
  const name = id + '-' + width;
  const issue = message => errors.push(name + ': ' + message);
  page.on('pageerror', e => issue(e.message));
  page.on('response', r => { if (r.status() >= 400) issue(r.status() + ' ' + r.url()); });
  const button = name => page.getByRole('button', { name, exact: true });
  const hook = page.getByTestId('lesson-step-' + id + '-hook');
  const evidence = hook.getByTestId('prediction-evidence');
  const full = button('View full apparatus');
  const radios = hook.getByRole('radio');
  const save = async label => { if (shots) await page.screenshot({ path: shots + '/' + name + '-' + label + '.png' }); };
  const visible = async (control, label, min = 44) => {
    const b = await control.boundingBox();
    assert.ok(b && b.height >= min && b.width >= min && b.x >= -1 && b.x + b.width <= width + 1
      && b.y >= -1 && b.y + b.height <= height + 1, label + ' outside viewport: ' + JSON.stringify(b));
    if (min >= 44) assert.ok(await control.evaluate(node => {
      const r = node.getBoundingClientRect();
      return node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }), label + ' covered at centre');
  };
  const diagram = async root => {
    const svgs = root.locator('svg');
    const i = await svgs.evaluateAll(list => list.findIndex(svg => {
      const b = svg.getBoundingClientRect();
      return b.width >= 0.7 * innerWidth && b.height >= 120;
    }));
    assert.notEqual(i, -1, 'no full-size diagram (a playback icon is not a diagram)');
    await visible(svgs.nth(i), 'full-size diagram', 1);
  };
  const draft = async (index, pick) => {
    const key = 'progress/v2/' + id;
    await page.waitForFunction(({ key, index, pick }) => {
      const state = JSON.parse(localStorage.getItem(key))?.state;
      return state?.index === index && state.picks.hook === pick;
    }, { key, index, pick });
    const { state, runs } = await page.evaluate(({ id, key }) => ({
      state: JSON.parse(localStorage.getItem(key)).state,
      runs: localStorage.getItem('runs/v1/' + id),
    }), { id, key });
    assert.deepEqual(state.picks, pick ? { hook: pick } : {});
    for (const k of ['outcomes', 'marks', 'wrong']) assert.deepEqual(state[k] ?? {}, {}, k);
    assert.equal(state.finished, false);
    assert.equal(runs, null);
  };
  try {
    const screen = learnerScreen(id, lessons[id].story[1]);
    assert.equal(screen.kind, 'predict');
    const action = compact ? predictionAction(id, screen) : screen.after;
    const labels = shuffled(screen.options, screen.id);
    await page.goto(new URL('/lesson/' + id + '?from=learn', origin).href);
    await button('Make a prediction').tap();
    await hook.waitFor();
    const ready = async () => {
      // A restored wide sheet enters horizontally. Check the settled viewport separately from launch timing.
      if (!compact) await page.waitForFunction(id => {
        const svgs = document.querySelectorAll('[data-testid="lesson-step-' + id + '-hook"] svg');
        return [...svgs].some(svg => {
          const b = svg.getBoundingClientRect();
          return b.width > 0.7 * innerWidth && b.right <= innerWidth;
        });
      }, id);
      await page.evaluate(() => document.fonts.ready.then(() => new Promise(done =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done(true)))))));
      assert.equal(await button('Next part').isVisible(), false, 'detour to a diagram-only page');
      const headings = compact && id === 'collisions'
        ? ['The putty joins A and C.', 'Which way after impact?']
        : [compact ? predictionPrompt(id, screen) : screen.prompt];
      for (const name of headings) await visible(hook.getByRole('heading', { name, exact: true }), 'question', 1);
      if (compact) {
        await visible(evidence, 'evidence', 1);
        await visible(full, 'full apparatus');
      } else {
        assert.equal(await full.count(), 0);
        await diagram(hook);
      }
      assert.deepEqual(await radios.evaluateAll(list => list.map(n => n.getAttribute('aria-label'))), labels.map(o => o.label));
      for (let i = 0; i < labels.length; i++) await visible(radios.nth(i), labels[i].label);
      assert.ok(await page.evaluate(() => document.documentElement.scrollHeight <= innerHeight
        && document.documentElement.scrollWidth <= innerWidth), 'page scroll');
    };
    await ready();
    await draft(1);
    assert.ok(await button(compact ? action : 'Continue').isDisabled());
    await save('question');
    const option = width === 320 ? labels.find(o => !o.correct && o.id !== 'unsure')
      : width === 360 ? labels.find(o => o.correct) : labels.find(o => o.id === 'unsure');
    const selected = radios.nth(labels.indexOf(option));
    if (compact) await radios.last().tap();
    await selected.tap();
    await draft(1, option.id);
    if (compact) {
      await full.tap();
      const dialog = page.getByTestId('prediction-setup-dialog');
      await dialog.waitFor();
      await diagram(dialog);
      // Await the brief repeated-pointer guard without firing a second transition.
      await button('Back to prediction').tap({ trial: true });
      await visible(button('Back to prediction'), 'back to prediction');
      await save('setup');
      if (width === 320) await button('Back to prediction').tap();
      else await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      await ready();
      await draft(1, option.id);
      assert.equal(await selected.getAttribute('aria-checked'), 'true');
    }
    await page.reload();
    await hook.waitFor();
    await ready();
    assert.equal(await selected.getAttribute('aria-checked'), 'true');
    await draft(1, option.id);
    await visible(button(action), 'selected action');
    const trial = hook.getByTestId('prediction-observation');
    assert.equal(await trial.count(), 0, 'a restored choice must not play the experiment');
    await button(action).tap();
    if (id === 'normal-reaction' || id === 'density-upthrust') {
      const lift = id === 'normal-reaction';
      await trial.getByTestId(lift ? 'lift-trial' : 'density-trial').waitFor();
      const advance = button(lift ? 'Check at rest' : 'Continue to overflow');
      await advance.tap({ trial: true });
      await visible(advance, 'leave the experiment without a wait');
      assert.equal(await radios.count(), 0, 'the committed station replaces the controls');
      await draft(1, option.id);
      await save('experiment');
      await advance.tap();
    }
    await page.getByTestId('lesson-step-' + id + '-' + lessons[id].story[2].id).waitFor();
    await draft(2, option.id);
    passed++;
  } catch (e) {
    issue(e.message);
    await save('error');
  } finally { await page.close(); }
}

try {
  if (shots) await mkdir(shots, { recursive: true });
  for (const [w, h] of [[320,568], [360,640], [390,844]]) {
    for (const id of ids) await visit(id, w, h);
    console.log(w, passed, 'cumulative passes;', errors.length, 'issues');
  }
} finally { await browser.close(); }
assert.deepEqual(errors, []);
assert.equal(passed, ids.length * 3);
