// Run against a locally served production web export. Never touch a learner's profile.
// PLAYWRIGHT_MODULE and PLAYWRIGHT_CHROMIUM may point to an existing installation.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const base = new URL(process.argv[2] || 'http://127.0.0.1:8421/physicsapp/');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname));
const route = new URL(base.pathname.replace(/\/$/, '') + '/daily-lab', base).href;

// Independently calculated values: Δp, upthrust, moment, static friction,
// work, elastic energy, fall time and Stokes-limit terminal speed.
const cases = [
  [1, '0.60 kg·m/s', '1.20 kg·m/s'], [2, '10 N', '10 N'],
  [2, '1.2 N·m', '1.2 N·m'], [0, '10 N', '20 N'], [0, '12 J', '6 J'],
  [1, '0.50 J', '2.00 J'], [0, '1 s', '1 s'], [1, '4 mm/s', '2 mm/s'],
];
const errors = [], failures = [];
async function branch(browser, day, pick) {
  const page = await browser.newPage({ viewport:{width:320,height:568}, isMobile:true,
    hasTouch:true, reducedMotion:'reduce', colorScheme:'dark', timezoneId:'Europe/Moscow' });
  page.on('pageerror', err => errors.push(err.message));
  page.setDefaultTimeout(5000);
  const id = name => page.getByTestId(name).and(page.locator(':not([inert],[inert] *)')).first();
  const btn = name => page.getByRole('button',{name,exact:true});
  const settle = () => page.evaluate(async () => {await document.fonts.ready;
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  });
  const visible = async (target) => {
    await target.waitFor(); await settle();
    const box=await target.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return { x:r.x,y:r.y,w:r.width,h:r.height,hide:!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),vw:innerWidth,vh:innerHeight };
    });
    assert.ok(!box.hide && box.w>=43.5 && box.h>=43.5 && box.x>=-1 && box.y>=-1
      && box.x+box.w<=box.vw+1 && box.y+box.h<=box.vh+1, JSON.stringify(box));
  };
  const press=async target => {await visible(target);await target.tap();await settle();};
  async function fit(stage) {
    await settle();
    const excess=await id('daily-lab').evaluate(el=>[...el.querySelectorAll('*')]
      .filter(e=>e.clientHeight>0 && ['auto','scroll'].includes(getComputedStyle(e).overflowY))
      .map(e=>e.scrollHeight-e.clientHeight));
    assert.ok(excess.every(px=>px<=2),stage+': hidden content requires scrolling ('+excess.join(',')+' px)');
  }
  const store=()=>page.evaluate(()=>({...localStorage}));
  try {
    await page.route(route,async req=>{
      const r=await req.fetch();await req.fulfill({response:r,body:(await r.text()).replace('</head>',
        '<style>*{-webkit-text-size-adjust:150%!important;text-size-adjust:150%!important}</style></head>')});
    });
    await page.clock.setFixedTime(new Date('2026-12-'+(21+day)+'T12:00:00+03:00'));
    await page.goto(route);await id('daily-predict').waitFor();
    assert.equal(await id('daily-result').count(),0);
    const before=await store();await fit('setup');await press(id('daily-predict'));
    await fit('prediction');assert.ok(await id('daily-check').isDisabled());
    for (let i=0;i<3;i++) await visible(id('daily-option-'+i));
    await press(id('daily-option-'+pick));await press(id('daily-check'));
    await id('daily-done').waitFor();
    assert.match(await id('daily-done').innerText(),pick===cases[day][0]?/Correct/:/Not quite/);
    await fit('verdict');await visible(id('daily-done'));
    const after=await store(); const receipts=Object.entries(after).filter(([k])=>k.startsWith('daily-lab/v1/'));
    assert.equal(receipts.length,1);assert.equal(JSON.parse(receipts[0][1]).pick,pick);
    assert.deepEqual(Object.fromEntries(Object.entries(after).filter(([k])=>!k.startsWith('daily-lab/v1/'))),before);
    await press(btn('See measurements'));await fit('measurements');
    const readout=await id('daily-readout').innerText();
    for (const val of new Set(cases[day].slice(1))) assert.equal(readout.split(val).length-1,
      cases[day].slice(1).filter(x=>x===val).length, readout);
    await page.reload();await id('daily-done').waitFor();await fit('restored verdict');
    assert.equal(await id('daily-option-0').count(),0);assert.deepEqual(await store(),after);
  } finally {await page.close();}
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM||undefined});
  try {for(let day=0;day<cases.length;day++) for(let pick=0;pick<3;pick++) {
    try{await branch(browser,day,pick);}catch(e){failures.push({day:21+day,pick,error:e.message});}
  }} finally {await browser.close();}
  console.log(JSON.stringify({scenarios:24,passed:24-failures.length,failures,errors},null,2));
  if(failures.length||errors.length) process.exitCode=1;
})().catch(err=>{console.error(err);process.exitCode=1;});
