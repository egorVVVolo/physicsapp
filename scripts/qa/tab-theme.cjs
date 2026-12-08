// Static-export regression: test hydrated pixels/foregrounds rather than the React theme object.
// Requires Playwright in the development environment. The base URL must serve the Expo web export.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname), 'Use a local export; this test seeds disposable preferences.');
const darkPage = 'rgb(16, 20, 25)';
const lightPage = 'rgb(255, 255, 255)';

const mainTabs = page => page.getByRole('tablist').filter({has:page.getByRole('tab',{name:'Home',exact:true})});

async function read(page) {
  return mainTabs(page).evaluate(bar => {
    const data = [...bar.querySelectorAll('[role=tab]')].map(tab => {
      const label = [...tab.querySelectorAll('*')].find(el => !el.children.length && el.textContent === tab.getAttribute('aria-label'));
      const svg = tab.querySelector('svg');
      if (!label || !svg) throw Error('A tab is missing its label or icon.');
      return { label: getComputedStyle(label).color, icon: getComputedStyle(svg).color };
    });
    return { bg: getComputedStyle(bar).backgroundColor, data };
  });
}
function luminance(rgb) {
  const values = rgb.match(/\d+/g).slice(0, 3).map(Number).map(x => (x/=255) <= 0.04045 ? x/12.92 : ((x+0.055)/1.055)**2.4);
  return values[0]*0.2126 + values[1]*0.7152 + values[2]*0.0722;
}
async function check(page, expected, description, selected = 'Learn') {
  const { bg, data } = await read(page);
  assert.deepEqual(await mainTabs(page).getByRole('tab', {selected:true}).allTextContents(), [selected], description+': selected tab');
  const labels = ['Home','Learn','Revise','Tutor','Me'];
  assert.deepEqual(await mainTabs(page).getByRole('tab').allTextContents(), labels);
  assert.equal(await mainTabs(page).getByRole('tab', {selected:false}).count(), labels.length - 1);
  assert.equal(bg, expected === 'dark' ? darkPage : lightPage, description);
  assert.equal(data.length, labels.length);
  for(const tab of data) for(const fg of [tab.label, tab.icon]) {
    const a=luminance(fg), b=luminance(bg);
    assert.ok((Math.max(a,b)+0.05)/(Math.min(a,b)+0.05)>=4.5, description+': unreadable tab');
  }
}
async function scenario(browser, system, mode, motion, path) {
  const context = await browser.newContext({viewport:{width:390,height:844}, colorScheme:system, reducedMotion:motion});
  try {
    const page = await context.newPage();
    if (mode!=='system') await page.addInitScript(mode => localStorage.setItem('prefs/v1',JSON.stringify({mode,sound:false,haptics:false})),mode);
    await page.goto(new URL(path, origin).href);
    const tab=name=>page.getByRole('tab',{name,exact:true});
    await tab('Learn').waitFor();
    const skip=page.getByRole('button',{name:'Skip the opening animation'}); await skip.waitFor({state:'hidden',timeout:12000});
    if(path==='/') await tab('Learn').click();
    await page.getByRole('button',{name:/Open course map/}).waitFor();
    const effective=mode==='system'?system:mode;
    await check(page,effective,'first paint after interactive course: '+[system,mode,motion,path].join('/'));
    await tab('Me').click(); await page.waitForURL(/\/me$/);
    await check(page,effective,'opened Me','Me');
    await tab('Learn').click(); await page.waitForURL(/\/learn$/);
    await check(page,effective,'returned to Learn');
    // A real OS change must still follow system mode, or leave an explicit preference alone.
    const other=system==='dark'?'light':'dark';
    await page.emulateMedia({colorScheme:other}); const expected=mode==='system'?other:mode;
    await page.waitForFunction(bg=>getComputedStyle(document.querySelector('[role=tab][aria-label=Home]').closest('[role=tablist]')).backgroundColor===bg,expected==='dark'?darkPage:lightPage,{timeout:3500});
    await check(page,expected,'OS appearance changed');
    console.log('PASS', {system,mode,motion,path});
  } finally { await context.close(); }
}
(async()=>{
  const browser=await chromium.launch(process.env.PLAYWRIGHT_CHROMIUM ? {executablePath:process.env.PLAYWRIGHT_CHROMIUM} : {});
  try {
    for(const [system,mode,motion,path] of [
      ['dark','system','no-preference','/learn'],['dark','system','reduce','/learn'],
      ['dark','dark','no-preference','/'],['dark','light','no-preference','/learn'],
      ['light','dark','no-preference','/learn'],['light','system','no-preference','/learn']
    ]) await scenario(browser,system,mode,motion,path);
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
