// Run against a local Expo web export. A choice disappearing must never
// rewind to the figure, strand the keyboard or grade a partial order.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { lessons } from '../../src/content/lessons.ts';
import { learnerScreen } from '../../src/content/learner-screen.ts';
import { itemsOf } from '../../src/session/logic.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8094/');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM, args: ['--no-sandbox'] });

async function run(id, sid, keyboard) {
  const page = await browser.newPage({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  page.setDefaultTimeout(7500);
  const lesson = lessons[id], items = itemsOf(lesson), index = items.findIndex(item => item.screen?.id === sid);
  const screen = learnerScreen(id, items[index].screen);
  const order = screen.parts?.find(part => part.kind === 'order') ?? screen;
  const key = 'progress/v2/' + id;
  const button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true });
  const settle = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  async function press(name) {
    const target = button(name);
    await target.waitFor();
    if (keyboard) {
      const focused = () => target.evaluate(node => document.activeElement === node);
      for (let i = 0; i < 16 && !await focused(); i++) await page.keyboard.press('Tab');
      assert.ok(await focused(), 'Unreachable: ' + name);
      await page.keyboard.press('Enter');
    } else await target.tap();
    await settle();
  }
  async function expectTarget(names) {
    for (const name of names) {
      const target = button(name);
      if (await target.isVisible() && (!keyboard || await target.evaluate(node => document.activeElement === node))) return name;
    }
    assert.fail('No visible ' + (keyboard ? 'focused ' : '') + 'target after edit: ' + sid);
  }
  try {
    await page.addInitScript(({ key, save }) => {
      localStorage.setItem(key, JSON.stringify(save));
      const observer = new MutationObserver(() => {
        if (!document.documentElement) return;
        observer.disconnect();
        const style = document.createElement('style');
        style.textContent = '*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}';
        document.documentElement.append(style);
      });
      observer.observe(document, { childList: true, subtree: true });
    }, { key, save: { lessonId: id, v: 2, revision: lesson.progressRevision, updatedAt: 1,
      state: { index, outcomes: {}, wrong: {}, picks: {}, activeMs: 1, finished: false, lastAt: null } } });
    await page.goto(new URL('lesson/' + id + '?from=learn', origin).href);
    await page.getByTestId('lesson-step-' + id + '-' + sid).waitFor();
    await button('Next part').waitFor();
    const available = order.steps.map(step => step.text);
    let next;
    for (let i = 0; !next && i < 8; i++) {
      for (const name of available) if (await button(name).isVisible()) { next = name; break; }
      if (!next) await press('Next part');
    }
    assert.ok(next, 'Expected cards after the introduction');
    const chosen = next;
    while (available.length) {
      await press(next);
      available.splice(available.indexOf(next), 1);
      next = await expectTarget(available.length ? available : ['Check']);
    }
    const row = 'Row 1: ' + chosen;
    for (let i = 0; !await button(row).isVisible() && i < 8; i++) await press('Previous part');
    await press(row);
    await expectTarget([chosen]);
    await press(chosen);
    await expectTarget(['Check']);
    assert.deepEqual(await page.evaluate(k => JSON.parse(localStorage[k]).state.outcomes, key), {});
    await press('Check');
    await page.getByTestId('button-verdict').filter({ visible: true }).waitFor();
    if (await button('Try again').isVisible()) {
      await page.waitForFunction(() => document.querySelector('[aria-label="Try again"]')?.getAttribute('aria-disabled') !== 'true');
      await press('Try again');
      await expectTarget(order.steps.map(step => step.text));
    }
    console.log(id, sid, keyboard ? 'keyboard' : 'touch', 'OK');
  } finally { await page.close(); }
}

try {
  await run('density-upthrust', 'pushed', true);
  await run('strain-energy', 'chain', false);
  await run('viscosity', 'fall-method', true);
} finally { await browser.close(); }
