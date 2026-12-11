// Run against a local Expo web export. A fresh Playwright context contains the only seeded progress.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const routes = [
  ['?level=motion', 'Average speed', 'Play again', 'average-speed'],
  ['', 'Reading a position graph', 'Start', 'position-graph'],
  ['?level=unknown', 'Reading a position graph', 'Start', 'position-graph'],
  ['?level=forces', 'Drawing the forces', 'Finish Motion to unlock', null],
];

// Record the first actionable card, not the title that happens to be present once a click auto-waits.
function watchFirstDock() {
  localStorage.setItem('finished/v1', '["average-speed","distance-direction"]');
  localStorage.setItem('course/v1', 'mechanics-materials');
  function read() {
    if (window.__firstMapDock) return;
    const buttons = [...document.querySelectorAll('[role=button],button')];
    const b = buttons.find(e => /^(Start|Play again|Continue|Finish .* to unlock|Coming soon)$/.test(e.textContent.trim()));
    const h = document.querySelector('[data-testid^="learn-puck-"][aria-pressed="true"] [data-testid^="learn-puck-title-"]');
    if (!b || !h) return;
    const box = b.getBoundingClientRect();
    const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    if (!hit || (!b.contains(hit) && !hit.contains(b))) return;
    let opacity = 1;
    for (let a = b; a; a = a.parentElement) opacity *= +getComputedStyle(a).opacity;
    if (opacity < .98) return;
    window.__firstMapDock = [h.textContent.trim(), b.textContent.trim()];
  }
  new MutationObserver(read).observe(document, { subtree: true, attributes: true, childList: true, characterData: true });
  const timer = setInterval(() => { read(); if (window.__firstMapDock) clearInterval(timer); }, 8);
}

async function check(browser, width, [query, title, action, lesson]) {
  const context = await browser.newContext({ viewport: { width, height: width === 320 ? 568 : 844 }, reducedMotion: width === 320 ? 'reduce' : 'no-preference' });
  try {
    const page = await context.newPage();
    await page.addInitScript(watchFirstDock);
    await page.goto(new URL('/learn' + query, origin).href, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__firstMapDock);
    assert.deepEqual(await page.evaluate(() => window.__firstMapDock), [title, action]);
    const button = page.getByRole('button', { name: action, exact: true });
    if (lesson) {
      if (width === 320) await button.click();
      else { await button.focus(); await page.keyboard.press('Enter'); }
      await page.waitForURL(url => url.pathname === '/lesson/' + lesson);
    } else assert.equal(await button.isDisabled(), true);
    console.log(`${width}px /learn${query}: ${title} → ${lesson ?? 'locked'}`);
  } finally { await context.close(); }
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try { for (const width of [320, 390]) for (const route of routes) await check(browser, width, route); }
  finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
