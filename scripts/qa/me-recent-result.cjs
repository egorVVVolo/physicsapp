const assert = require('node:assert/strict');
const fs = require('node:fs');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8517');
if (!origin.pathname.endsWith('/')) origin.pathname += '/';
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const route = new URL('me', origin).href;
const output = process.env.QA_SHOTS;
if (output) fs.mkdirSync(output, { recursive: true });
const stable = {
  'app-tour/v2': 'done',
  'prefs/v1': JSON.stringify({mode:'system', sound:false, haptics:false}),
  'profile/v1': JSON.stringify({exam:'2027-05', onboarded:true}),
};
const saved = {
  'finished/v1': '["position-graph","average-speed","velocity-graph"]',
  'runs/v1/average-speed': JSON.stringify([{at:Date.UTC(2026,11,15),ms:73000,
    outcomes:{'photo-speed-si':'revealed','inspection-window':'independent'},marks:{'photo-speed-si':[0,1],'inspection-window':[1,1]},
    wrong:{},feel:null,prediction:null}]),
  'runs/v1/position-graph': JSON.stringify([{at:Date.UTC(2026,11,16),ms:91000,
    outcomes:{'stop-at-seven':'independent','sled-tangent':'assisted'},marks:{'sled-tangent':[1,2]},
    wrong:{},feel:null,prediction:null}]),
  'runs/v1/velocity-graph': JSON.stringify([{at:Date.UTC(2026,11,17),ms:99000,outcomes:{},marks:{},wrong:{},feel:null,prediction:null}]),
};

async function review(browser, viewport, fixture, enlarge) {
  const unreadable = fixture === 'closure-unreadable';
  const hasGrade = fixture === 'grade' || unreadable;
  const desktop = viewport.width >= 880;
  const c = await browser.newContext({ viewport, colorScheme: enlarge ? 'dark' : 'light', reducedMotion: 'reduce', isMobile: !desktop, hasTouch: !desktop });
  try {
    const p = await c.newPage(), errors = [];
    p.setDefaultTimeout(7500);
    p.on('pageerror', e => errors.push(e.message));
    p.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
    const data = {...stable, ...(hasGrade ? saved : fixture === 'no-score' ? {
      'finished/v1':'["velocity-graph"]', 'runs/v1/velocity-graph':saved['runs/v1/velocity-graph'],
    } : {})};
    if (unreadable) data['progress/second-look/v1'] = '{bad receipt';
    await p.addInitScript(data => {
      if (sessionStorage.meFixture) return;
      sessionStorage.meFixture = '1';
      for (const [k,v] of Object.entries(data)) localStorage.setItem(k,v);
    }, data);
    if (enlarge && !desktop) await p.route(route, async intercept => {
      const response = await intercept.fetch();
      const body = (await response.text()).replace('</head>', '<style>*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}</style></head>');
      await intercept.fulfill({ response, body });
    });
    if (enlarge && desktop) await p.addInitScript(() => {
      function adjust() {
        for (const el of document.querySelectorAll('[dir=auto]')) {
          if (el.dataset.big || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
          el.dataset.big = '1';
          const s = getComputedStyle(el), line = parseFloat(s.lineHeight);
          el.style.fontSize = parseFloat(s.fontSize) * 1.5 + 'px';
          if (Number.isFinite(line)) el.style.lineHeight = line * 1.5 + 'px';
        }
      }
      new MutationObserver(adjust).observe(document,{subtree:true,childList:true});
    });
    const role = (type, name) => p.getByRole(type, { name, exact: typeof name === 'string' })
      .and(p.locator(':not([inert], [inert] *)')).filter({ visible: true });
    const afterUi = () => p.evaluate(async () => { await document.fonts.ready; for(let i=0;i<8;i++) await new Promise(requestAnimationFrame); });
    const shot = label => output && p.screenshot({path:join(output,[viewport.width,fixture,label].join('-')+'.png')});
    const recent = p.getByTestId('me-recent-result');
    const topic = p.getByTestId('me-topic-label-motion').filter({visible:true});
    const head = p.getByTestId('me-attempt-heading').filter({visible:true});
    const whenFocused = loc => loc.and(p.locator(':focus')).waitFor();

    await p.goto(route);
    await topic.waitFor();
    await afterUi();
    assert.equal(await p.getByTestId(/^me-topic-label-/).filter({visible:true}).count(), 6);
    await shot('overview');
    if (!hasGrade) {
      await role('heading', 'Lesson results').waitFor();
      assert.equal(await recent.count(), 0, 'a draft or a finish without readable marks must leave the empty sheet');
    } else if (desktop) {
      await role('heading', 'Latest marked result').waitFor();
      await role('button', 'Open result for Reading a position graph, 2 of 3 marks').waitFor();
      const box = await recent.boundingBox(), tab = await role('tab', 'Me').boundingBox();
      assert.ok(box.height >= 44 && box.y + box.height <= tab.y && box.x >= 0 && box.x + box.width <= viewport.width);
      await recent.focus(); await p.keyboard.press('Enter');
      await whenFocused(head);
      assert.equal(await head.textContent(), 'Reading a position graph');
      await p.getByText('Final questions: 2/3 marks · 67%', {exact:true}).waitFor();
      assert.equal(new URL(p.url()).hash, '#me=motion&v=detail&q=position-graph');
      if (unreadable) assert.equal(await p.getByTestId('me-next').count(), 0, 'unreadable Second look suppresses only the optional recommendation');
      await shot('attempt');
      await p.keyboard.press('Escape');
      await whenFocused(recent);
      assert.equal(new URL(p.url()).hash, '');
      await p.goForward();
      await head.waitFor();
      await p.goBack();
      await recent.waitFor();
      assert.equal(new URL(p.url()).hash, '');
      await recent.click();
      await role('button','Back to Me').click();
      await whenFocused(recent);
      await topic.click();
      await p.getByTestId('me-result-average-speed').filter({ visible:true }).click();
      await p.getByText('Final questions: 1/2 marks · 50%', {exact:true}).waitFor();
      await afterUi();
      assert.equal(await p.getByText('Average speed', {exact:true}).filter({visible:true}).count(), 1, 'recommendation never repeats current lesson title');
      await role('button','Back to lesson results').waitFor();
    } else {
      assert.equal(await recent.count(), 0, 'only the desktop empty sheet gets the shortcut');
      await topic.tap();
      const position = p.getByTestId('me-result-position-graph').filter({visible:true});
      await role('heading', 'Lesson results').waitFor();
      await afterUi();
      if (!await position.isVisible()) {
        await role('button', /^Show all /).tap();
        for (let i=0; i<6 && !await position.isVisible() && await role('button','Next page').isEnabled(); i++) {
          await role('button','Next page').tap();
        }
      }
      await position.tap();
      await p.getByText('Final questions: 2/3 marks · 67%', {exact:true}).waitFor();
      await role('button','Back to lesson results').tap();
      await role('heading', 'Lesson results').waitFor();
      assert.match(new URL(p.url()).hash, /^#me=motion&v=(?:summary|all)(?:&|$)/);
    }
    await afterUi();
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    for (const [k,v] of Object.entries(data)) {
      if (!k.startsWith('runs/') && k !== 'finished/v1') continue;
      assert.equal(await p.evaluate(k => localStorage.getItem(k),k),v);
    }
    assert.deepEqual(errors,[]);
    console.log(`PASS ${viewport.width}×${viewport.height} ${enlarge ? 150 : 100}% ${fixture}: only latest readable mark, sound history and immutable grades`);
  } finally { await c.close(); }
}

(async()=>{
  const b = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM });
  try {
    for(const [w,h,fixture,scale] of [[1366,768,'empty',false],[980,620,'no-score',true],
      [1366,768,'closure-unreadable',false],[1366,768,'grade',false],[980,620,'grade',true],[390,844,'grade',false],[320,568,'grade',true]])
      await review(b,{width:w,height:h},fixture,scale);
  } finally { await b.close(); }
})().catch(err=>{ console.error(err); process.exitCode = 1; });
