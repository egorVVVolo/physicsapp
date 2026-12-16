// Real Home → Practice → Mixed attempt. Fixtures give eligibility only, never answers.
const assert = require('node:assert/strict');
const { join } = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { mixedCases } = require('../../src/content/mixed/index.ts');
const { MIXED_KEY } = require('../../src/practice/mixed-storage.ts');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8240/');
assert.ok(['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname));
const profiles = [
  {width: 320, height: 568, px: 0, dark: true, reduced: true},
  {width: 390, height: 844, px: 0, dark: false, reduced: false},
  {width: 320, height: 568, px: 24, dark: false, reduced: false},
  {width: 320, height: 568, px: 29, dark: true, reduced: true},
  {width: 390, height: 844, px: 29, dark: false, reduced: false},
  {width: 568, height: 320, px: 29, dark: true, reduced: true},
  {width: 844, height: 390, px: 29, dark: false, reduced: false},
  {width: 320, height: 568, px: 29, dark: false, reduced: false, longest: true},
];
const normalize = s => s.replace(/\s+/gu, ' ').trim();
const facts = [];
const selectedProfiles = new RegExp(process.env.MIXED_PART_FILTER || '.*');
const labelOf = ({width,height,px,longest}) => `${width}x${height}-${px || 'default'}${longest ? '-long-cue' : ''}`;
async function profile(browser, {width, height, px, dark, reduced, longest = false}) {
  const landscape = width > height;
  const entryViewport = landscape ? {width:height,height:width} : {width,height};
  const page = await browser.newPage({ viewport: entryViewport, isMobile: true, hasTouch: true,
    colorScheme: dark ? 'dark' : 'light', reducedMotion: reduced ? 'reduce' : 'no-preference' });
  const tag = labelOf({width,height,px,longest});
  page.setDefaultTimeout(7500);
  const errors = [], events = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
  const visible = locator => locator.filter({ visible: true }).and(page.locator(':not([inert], [inert] *, [aria-hidden=true], [aria-hidden=true] *)'));
  const role = (role, name) => visible(page.getByRole(role, { name, exact: typeof name === 'string' }));
  const btn = name => role('button', name);
  const id = name => visible(page.getByTestId(name));
  const question = id('mixed-question');
  const source = id('mixed-scene');
  const check = btn('Check');
  const retry = btn('Retry');
  const next = id('mixed-part-next').or(btn('Next part'));
  const prev = id('mixed-part-prev').or(btn('Previous part'));
  const casePart = id('mixed-part-case').and(page.locator(':not([aria-checked=true])'));
  const questionPart = id('mixed-part-question').and(page.locator(':not([aria-checked=true])'));
  const why = btn('Why?');
  const choice = i => id(`mixed-choice-${i}`);
  const storage = () => page.evaluate(() => ({...localStorage}));
  const reading = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), MIXED_KEY);
  const still = () => page.evaluate(() => document.fonts.ready.then(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve)))));
  const shot = name => process.env.MIXED_SHOTS && page.screenshot({path:join(process.env.MIXED_SHOTS,`${tag}-${name}.png`)});
  async function box(locator) {
    if (await locator.count() !== 1) return null;
    return locator.evaluate(el => {
      const {x,y,width,height} = el.getBoundingClientRect();
      const hit = document.elementFromPoint(x+width/2,y+height/2);
      let insideClips = true;
      for (let p = el.parentElement; p; p = p.parentElement) {
        const style = getComputedStyle(p);
        const clip = p.getBoundingClientRect();
        if (/auto|scroll|clip|hidden/.test(style.overflowY) && (y < clip.top-1 || y+height > clip.bottom+1)) insideClips = false;
        if (/auto|scroll|clip|hidden/.test(style.overflowX) && (x < clip.left-1 || x+width > clip.right+1)) insideClips = false;
      }
      return {x,y,width,height, hit: !!hit && el.contains(hit),
        physical: insideClips && el.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && x >= -1 && y >= -1
          && x+width <= innerWidth+1 && y+height <= innerHeight+1,
        enabled: !el.hasAttribute('disabled') && el.getAttribute('aria-disabled') !== 'true'};
    });
  }
  async function geometry(label) {
    const spilled = await question.evaluate(root => {
      const active = el => el.clientHeight > 0 && el.checkVisibility({opacityProperty:true,visibilityProperty:true})
        && !el.closest('[inert],[aria-hidden=true]');
      const fields = [root, ...root.querySelectorAll('div')].filter(el => active(el) &&
        /auto|scroll/.test(getComputedStyle(el).overflowY) && el.scrollHeight - el.clientHeight > 2);
      return fields.map(el => [el.getAttribute('data-testid'),el.scrollHeight-el.clientHeight]);
    });
    assert.deepEqual(spilled, [], `${tag} ${label} must use visible parts, not body scrolling`);
  }
  async function center(target, label) {
    await still();
    const r = await box(target);
    assert.ok(r?.hit && r.physical && r.enabled && r.width >= 44 && r.height >= 44,
      `${tag} ${label} not a real visible touch target: ${JSON.stringify(r)}`);
    await page.touchscreen.tap(r.x+r.width/2, r.y+r.height/2);
    events.push({label, ...r});
  }
  async function seen(target, label, {touch = false, backward = false, canPage = true} = {}) {
    let ahead = !backward;
    for (let n = 0; n < 8; n++) {
      await still();
      await geometry(label);
      let b = await box(target);
      // A checked verdict is intentionally locked briefly against a duplicate pointer tap.
      // Do not fake a hit or scroll the target into view while this protection is active.
      if (touch && b?.physical && !(b.enabled && b.hit)) {
        const deadline = Date.now() + 430;
        while (Date.now() < deadline && b?.physical && !(b.enabled && b.hit)) {
          await still();
          b = await box(target);
        }
      }
      const onPage = b?.physical && (touch ? b.enabled && b.hit : true);
      if (onPage) {
        if (touch) await center(target,label);
        return;
      }
      if (!canPage) break;
      const section = target === source ? casePart : questionPart;
      const sectionBox = await box(section);
      if (sectionBox?.enabled && sectionBox.hit && sectionBox.physical) {
        await center(section, target === source ? 'Case readings section' : 'Question or Feedback section');
        continue;
      }
      let nav = ahead ? next : prev;
      let arrow = await box(nav);
      if (!arrow?.enabled || !arrow.hit || !arrow.physical) {
        ahead = !ahead;
        nav = ahead ? next : prev;
        arrow = await box(nav);
      }
      if (!arrow?.enabled || !arrow.hit || !arrow.physical) break;
      await center(nav, ahead ? 'next explicit part' : 'previous explicit part');
    }
    throw Error(`${tag}: no explicit visible route to ${label}`);
  }
  function include(text, all) { for (const phrase of all) assert.ok(normalize(text).includes(normalize(phrase)),phrase); }
  async function originalFacts(item, label) {
    await seen(source,label,{backward:true});
    const missing = new Set([item.scene,...(item.readings ?? [])].map(normalize));
    for (let i=0; i<5; i++) {
      await still();
      await geometry(label);
      const ink = normalize(await question.innerText());
      for (const phrase of missing) if (ink.includes(phrase)) missing.delete(phrase);
      if (!missing.size) return;
      const arrow = await box(next);
      if (!arrow?.enabled || !arrow.hit || !arrow.physical) break;
      await center(next,'Read remaining original case values on explicit next part');
    }
    assert.deepEqual([...missing],[],`${tag} must keep every original case value reachable`);
  }
  try {
    await page.addInitScript(({px, finished}) => {
      window.__railTouches = [];
      document.addEventListener('pointerup', event => {
        const el = event.target instanceof Element && event.target.closest('[data-testid^=mixed-part-]');
        if (el) window.__railTouches.push({id:el.getAttribute('data-testid'), trusted:event.isTrusted, time:performance.now()});
      }, true);
      if (!sessionStorage.getItem('parts-fixture')) {
        sessionStorage.setItem('parts-fixture','1');
        localStorage.setItem('finished/v1',JSON.stringify(finished));
        localStorage.setItem('prefs/v1',JSON.stringify({mode:'system', sound:false,haptics:false}));
      }
      if (px) {
        const install = () => {
          const style = document.createElement('style');
          style.textContent = `[data-testid="mixed-question"] [dir=auto], [data-testid="answer-explanation"] [dir=auto]{font-size:${px}px!important;line-height:${px===29?37:31}px!important}`;
          document.documentElement.append(style);
        };
        if (document.documentElement) install();
        else document.addEventListener('DOMContentLoaded',install,{once:true});
      }
    }, {px, finished: longest ? ['collisions','balance'] : ['average-speed','distance-direction']});
    await page.goto(origin.href);
    await role('tab','Practice').waitFor();
    await center(role('tab','Practice'),'Home → Practice');
    const enter = id('mixed-review-entry'); await enter.waitFor();
    await center(enter,'Practice → Mixed');
    const method = id(/^mixed-.+-method$/);
    await method.waitFor();
    if (landscape) await page.setViewportSize({width,height});
    await still();
    const lesson = (await method.getAttribute('data-testid')).slice(6,-7);
    const item = mixedCases.find(c=>c.lessonId === lesson);
    assert.ok(item);
    assert.equal((await reading()).stage,'pick');
    await geometry('initial question');
    if (!px) {
      assert.equal(await next.count() + await prev.count() + await id('mixed-part-rail').count(),0,
        'No unnecessary parts at default text');
      for (let n=0;n<3;n++) await seen(choice(n),`ordinary option ${n}`, {canPage:false});
    }
    await originalFacts(item,'original case facts');
    assert.equal(await why.count(),0,'No answer explanation before Check');
    await shot('opening');
    if (width === 320 && px === 29 && !longest) {
      const sameBefore = await storage();
      const q = await box(questionPart);
      assert.ok(q?.hit && q.enabled);
      await center(questionPart,'inspect the question rail before the true rapid pair');
      await still();
      const arrow = await box(next);
      assert.ok(arrow?.hit && arrow.enabled);
      await center(casePart,'return to case before same-point hit');
      const l = Math.max(q.x,arrow.x), r = Math.min(q.x+q.width,arrow.x+arrow.width);
      const t = Math.max(q.y,arrow.y), b = Math.min(q.y+q.height,arrow.y+arrow.height);
      assert.ok(r-l >= 10 && b-t >= 10,'The actual live controls overlap at a point');
      await page.evaluate(() => { window.__railTouches = []; });
      await page.waitForTimeout(300);
      await page.touchscreen.tap((l+r)/2,(t+b)/2);
      await page.waitForTimeout(84);
      await page.touchscreen.tap((l+r)/2,(t+b)/2);
      await still();
      const touches = await page.evaluate(() => window.__railTouches);
      assert.deepEqual(touches.map(({id,trusted})=>({id,trusted})), [
        {id:'mixed-part-question',trusted:true},{id:'mixed-part-next',trusted:true},
      ]);
      assert.ok(touches[1].time-touches[0].time < 225,'This was a genuine rapid pair, not a delayed second command');
      assert.equal(await id('mixed-part-count').getAttribute('aria-label'),'Part 1 of 2',
        'A duplicate tap at the same physical point must not skip the first question part');
      assert.deepEqual(await storage(),sameBefore);
      events.push({label:'same-point question/next pair stays on part 1', interval:touches[1].time-touches[0].time});
    }
    assert.equal(lesson, longest ? 'collisions' : 'average-speed');
    const wrong=longest ? 2 : (item.method.correct+1)%3;
    assert.notEqual(wrong,item.method.correct);
    await seen(choice(wrong),'first distractor', {touch:true});
    await choice(wrong).and(page.locator('[aria-checked=true]')).waitFor();
    const selected = await storage();
    assert.equal((await reading()).draft,wrong);
    if (px) {
      await seen(source,'the same real readings from the selected choice',{backward:true});
      assert.deepEqual(await storage(),selected,'Reading does not erase or change a selected option');
    }
    await page.reload();
    await question.waitFor();
    await seen(choice(wrong),'restored selected option');
    assert.equal(await choice(wrong).getAttribute('aria-checked'),'true');
    assert.deepEqual(await storage(),selected);
    await seen(check,'check this selection exactly once',{touch:true});
    await retry.waitFor();
    const hinted = await storage();
    assert.equal((await reading()).stage,'hint');
    assert.equal((await reading()).answers.length,1);
    const cue = item.method.options[wrong].cue;
    const authoredCue = visible(page.getByText(cue,{exact:true}));
    await seen(authoredCue, 'entire original hint ink within physical bounds');
    await shot('hint');
    // The same case facts remain accessible from real feedback, not copied from a second authored answer.
    await originalFacts(item,'same case facts from feedback');
    assert.deepEqual(await storage(),hinted);
    await seen(retry,'explicit Retry from the same feedback',{touch:true});
    await seen(choice(wrong),'the actual wrong option is excluded');
    assert.ok(await choice(wrong).isDisabled());
    await seen(choice(item.method.correct),'the correct different option',{touch:true});
    await choice(item.method.correct).and(page.locator('[aria-checked=true]')).waitFor();
    await seen(check,'check actual retry',{touch:true});
    await why.waitFor();
    const marked = await storage();
    const state=await reading();
    assert.deepEqual(state.answers,[{first:wrong,second:item.method.correct}]);
    assert.equal(state.stage,'settled');
    await seen(why,'open Why after a valid answer',{touch:true});
    const explanation = id('answer-explanation');
    await explanation.waitFor();
    include(await explanation.innerText(),[item.method.why]);
    const reason = visible(explanation.getByText(item.method.why,{exact:true}));
    await reason.waitFor();
    assert.ok((await box(reason))?.physical,'All original explanation text fits the actual dialog');
    await center(btn('Back to question'),'close Why');
    assert.deepEqual(await storage(),marked);
    await seen(btn('Continue'),'advance one original graded subpart',{touch:true});
    await id(`mixed-${lesson}-solve`).waitFor();
    assert.deepEqual((await reading()).answers,state.answers);
    assert.equal((await reading()).stage,'pick');
    assert.deepEqual(errors,[]);
    facts.push({tag, lesson, events, selectedDraftRestored:true, feedbackFactsPreserved:true, answerOutcome:'corrected'});
    console.log('PASS',tag,lesson,events.length,'trusted touch actions; immutable reading/Why');
  } catch(e) { console.error(tag, page.url(), normalize(await page.locator('body').innerText()).slice(0,700),errors); await shot('failure'); throw e; }
  finally { await page.close(); }
}
(async () => {
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM || process.env.CHROMIUM_PATH});
  const failures=[];
  try {
    for (const p of profiles.filter(p => selectedProfiles.test(labelOf(p)))) try { await profile(browser,p); } catch(e) { failures.push(e); }
  } finally { await browser.close(); }
  console.log(JSON.stringify({facts, failures:failures.length}));
  if(failures.length) throw new AggregateError(failures,'Mixed phone parts');
})().catch(err=>{console.error(err);process.exitCode=1;});
