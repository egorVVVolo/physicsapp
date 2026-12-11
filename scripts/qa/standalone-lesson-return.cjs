// Fresh direct links should return to their own map level, not to the Courses picker.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(origin.hostname));
const executablePath = process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH;
const routes = [
  ['average-speed','motion','Average speed'],
  ['free-body','forces','Drawing the forces'],
  ['viscosity','fluids','Density and upthrust'],
];
(async () => {
  const browser = await chromium.launch(executablePath ? { executablePath } : {});
  try {
    for (const [width, height, colorScheme, reducedMotion] of [[320,568,'dark','reduce'],[390,844,'light','no-preference']]) {
      for (const [lesson, level, title] of routes) {
        const context = await browser.newContext({ viewport:{width,height},colorScheme,reducedMotion });
        try {
          const page = await context.newPage();
          const errors = [];
          page.on('pageerror', e => errors.push(e.message));
          await page.goto(new URL('/lesson/'+lesson,origin).href,{waitUntil:'domcontentloaded'});
          await page.getByRole('button',{name:'Close the lesson',exact:true}).click();
          await page.waitForURL(u => u.pathname==='/learn' && u.searchParams.get('level')===level,{timeout:8500});
          await page.getByRole('button',{name:'Back to all courses',exact:true}).waitFor();
          await page.getByTestId('learn-drum-scroll').getByRole('button',{name:new RegExp('^'+title+', '),pressed:true}).waitFor();
          assert.equal(await page.evaluate(()=>localStorage.getItem('course/v1')),null,'do not change the last chosen course');
          assert.deepEqual(errors,[]);
          console.log(`PASS ${width}px /lesson/${lesson} → /learn?level=${level}; focused: ${title}`);
        } finally { await context.close(); }
      }
    }
  } finally { await browser.close(); }
})().catch(err=>{console.error(err);process.exitCode=1;});
