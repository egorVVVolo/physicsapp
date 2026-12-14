// Shared Playwright helpers for the paged phone player. Deliberately seed
// pre-studio progress for every old question, then check the actual route.
const assert = require('node:assert/strict');

async function open(page, origin, id, key, mode, baseline = false) {
  const { lessons } = await import('../../src/content/lessons.ts');
  const { itemsOf, startState } = await import('../../src/session/logic.ts');
  const lesson = lessons[id];
  const index = itemsOf(lesson).findIndex(i => i.screen?.id === key);
  assert.ok(index > 0, id + '/' + key);
  const oldIndex = lesson.resumeFrom.indices.indexOf(index);
  const revision = oldIndex < 0 ? lesson.progressRevision : undefined;
  const state = { ...startState, index: oldIndex < 0 ? index : oldIndex };
  page.setDefaultTimeout(11000);
  await page.addInitScript(({ id, state, revision, mode }) => {
    if (sessionStorage.materialFixture) return;
    sessionStorage.materialFixture = '1';
    localStorage.setItem('prefs/v1', JSON.stringify({ mode, sound: false, haptics: false }));
    localStorage.setItem('progress/v2/' + id, JSON.stringify({
      v: 2, lessonId: id, updatedAt: 1, revision, state,
    }));
  }, { id, state, revision, mode });
  await page.goto(new URL('/lesson/' + id + '?from=home', origin).href, { waitUntil: 'domcontentloaded' });
  if (baseline) {
    await page.getByRole('button', { name: 'Skip the opening animation' }).waitFor({ state:'detached' });
    await page.getByRole('button', { name: /Continue ·/ }).click();
  } else {
    await page.getByTestId('lesson-step-' + id + '-' + key).waitFor({ state: 'attached' });
  }
  await settle(page);
  await page.getByRole('button', { name: 'Skip the opening animation' }).waitFor({ state:'detached' });
}

async function settle(page) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

// The answer and the evidence may legitimately be on different pages.
// Find the real control by paging, not by clicking a hidden clone.
async function find(page, loc) {
  if (typeof loc === 'string') loc = page.getByRole('button', { name: loc, exact: true });
  const prev = page.getByTestId('phone-page-back');
  const next = page.getByTestId('phone-page-next').getByRole('button')
    .or(page.getByRole('button', { name: 'View next part' }));
  if (await loc.isVisible()) return loc;
  for (let i = 0; i < 12 && await prev.isVisible() && await prev.isEnabled(); i++) {
    await prev.tap();
    await page.waitForTimeout(80);
  }
  for (let i = 0; i < 12 && !(await loc.isVisible()) && await next.isVisible() && await next.isEnabled(); i++) {
    await next.tap();
    await page.waitForTimeout(80);
  }
  await loc.waitFor({ state: 'visible', timeout: 2200 });
  return loc;
}

async function press(page, loc) {
  await (await find(page, loc)).tap();
  await page.waitForTimeout(175);
}

module.exports = { open, find, press, settle };
