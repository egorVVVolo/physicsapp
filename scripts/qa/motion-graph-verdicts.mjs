// Device-sized local Expo web export. Check the marked graphs/notes, not just the initial question.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { positionGraph } from '../../src/content/motion/observing.ts';
import { velocityGraph } from '../../src/content/motion/velocity.ts';
import { itemsOf, startState } from '../../src/session/logic.ts';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8641');
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
const failures = [];
let checks = 0;

function attempts(screen) {
  if (screen.kind === 'graphPick') return screen.graphs.map(g => ({
    tag: g.id, choices: ['Graph ' + g.id], outcome: g.correct ? 'independent' : 'revealed',
  }));
  const lines = screen.lines.map((l, i) => ({ wrong: l.wrong, label: new RegExp('^Line ' + (i + 1) + ':') }));
  const error = lines.find(l => l.wrong).label;
  const [first, second] = lines.filter(l => !l.wrong).map(l => l.label);
  return [
    { tag: 'direct', choices: [error], outcome: 'independent' },
    { tag: 'retry', choices: [second, error], outcome: 'assisted' },
    { tag: 'reveal', choices: [first, second], outcome: 'revealed' },
  ];
}

async function check(width, height, lesson, index, screen, attempt) {
  const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true,
    colorScheme: width === 320 ? 'dark' : 'light', reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  page.setDefaultTimeout(11000);
  const key = 'progress/v2/' + lesson.id;
  const tag = [width, screen.id, attempt.tag].join('-');
  const button = name => page.getByRole('button', { name, exact: true });
  const saved = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)).state, key);
  async function fit(stage) {
    await page.waitForTimeout(300);
    const layout = await page.getByTestId('phone-page-body').evaluate(node => ({
      body: node.clientHeight, content: node.scrollHeight,
      fallback: !!node.querySelector('[data-testid="phone-page-fallback"]'),
    }));
    if (layout.fallback || layout.content > layout.body + 2) failures.push({ tag, stage, ...layout });
  }
  try {
    await page.addInitScript(({ key, value }) => {
      localStorage.setItem('prefs/v1', JSON.stringify({ mode: 'system', sound: false, haptics: false }));
      localStorage.setItem(key, JSON.stringify(value));
    }, { key, value: { v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
      state: { ...startState, index }, updatedAt: Date.now() } });
    await page.goto(new URL('/lesson/' + lesson.id, origin).href);
    await button('Close the lesson').waitFor();
    const skip = button('Skip the opening animation');
    if (await skip.isVisible()) await skip.tap();
    await skip.waitFor({ state: 'hidden' });
    await page.evaluate(() => document.fonts.ready);
    for (const [i, name] of attempt.choices.entries()) {
      if (i) {
        await button('Try again').waitFor();
        await fit('hint');
        assert.equal(await button('Why?').count(), 0);
        await button('Try again').tap();
      }
      const radio = page.getByRole('radio', { name, exact: true });
      for (let part = 0; part < 4 && !await radio.isVisible(); part++) {
        await button('Next part').tap();
        await page.waitForTimeout(200);
      }
      await radio.tap();
      await button('Check').tap();
    }
    await button('Why?').waitFor();
    await fit('marked');
    if (process.env.QA_SHOTS) await page.screenshot({ path: join(process.env.QA_SHOTS, tag + '.png') });
    const graph = screen.kind === 'graphPick';
    if (graph) {
      const right = screen.graphs.find(g => g.correct).id;
      await page.getByRole('radio', { name: 'Graph ' + right + ', correct', exact: true }).waitFor();
    } else {
      assert.equal(await page.getByRole('radio').count(), 3);
      await page.getByText(screen.lines.find(l => l.wrong).fix).last().waitFor();
    }
    const before = await saved();
    assert.equal(before.outcomes[screen.id], attempt.outcome);
    await button('Why?').tap();
    const why = page.getByRole('dialog', { name: 'Why?', exact: true });
    const evidence = graph ? (lesson === positionGraph ? /3\s*s.*\+9\s*m.*6\s*s.*−6\s*m\/s/ : /negative/)
      : (lesson === positionGraph ? /2\s*m in 2\s*s/ : /−6\s*m/);
    await why.getByText(evidence).waitFor();
    await why.getByRole('button', { name: 'Hide explanation' }).click();
    assert.deepEqual((await saved()).outcomes, before.outcomes);
    checks++;
  } finally { await page.close(); }
}

try {
  for (const [width, height] of [[320, 568], [390, 844]]) {
    for (const lesson of [positionGraph, velocityGraph]) {
      for (const [index, item] of itemsOf(lesson).entries()) {
        if (item.kind !== 'screen' || !['spotError', 'graphPick'].includes(item.screen.kind)) continue;
        for (const attempt of attempts(item.screen)) await check(width, height, lesson, index, item.screen, attempt);
      }
    }
  }
} finally { await browser.close(); }
assert.equal(checks, 24);
assert.deepEqual(failures, [], 'the marked graph or correction must fit, including the time axis');
console.log('PASS', checks, 'position and velocity checked states: full axes, notes, retries, Why, saved outcomes');
