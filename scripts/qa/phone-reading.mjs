// Browse each authored reading phase at phone widths, not just its entry state.
// Run against a local web export; only disposable contexts' localStorage is used.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { course } from '../../src/content/course.ts';
import { lessons } from '../../src/content/lessons.ts';
import { itemsOf } from '../../src/session/logic.ts';
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const origin = new URL(process.argv[2] || 'http://127.0.0.1:8412');
assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname),'local build only');
const compact = s => s.replaceAll('**','').replace(/\s+/gu,' ').trim();
const cases = [];
for (const lv of course.levels) for (const ref of lv.lessons.filter(r => r.ready)) {
  const lesson = lessons[ref.id];
  itemsOf(lesson).forEach((item,index) => {
    if (item.kind !== 'screen') return;
    if ((lv.id !== 'motion' && item.screen.kind === 'text') || item.screen.kind === 'worked') {
      cases.push({ lesson, screen:item.screen,index });
    }
  });
}
const viewportCases = process.env.READER_QUICK ? [[320,568]] : [[320,568],[390,844]];
const shots = process.env.READER_QUICK
  ? cases.filter(({lesson,screen}) => ['density-upthrust','material-graphs'].includes(lesson.id) && ['upthrust','elastic'].includes(screen.id) || screen.kind === 'worked')
  : cases;
assert.ok(shots.length);
const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM || undefined, args:['--no-sandbox']});
const errors=[]; let ok=0, parts=0;
try {
  for (const [width,height] of viewportCases) {
    for (const {lesson,screen,index} of shots) {
      const ctx = await browser.newContext({viewport:{width,height},reducedMotion:'reduce',colorScheme:width===320?'dark':'light'});
      const p=await ctx.newPage(); p.setDefaultTimeout(4500);
      try {
        const seed={id:lesson.id,index,revision:lesson.progressRevision};
        await p.addInitScript(({id,index,revision}) => {
          if (sessionStorage.getItem('reader-seed')) return;
          sessionStorage.setItem('reader-seed','1');
          localStorage.setItem('prefs/v1',JSON.stringify({mode:'system',sound:false,haptics:false}));
          localStorage.setItem('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision,updatedAt:1,state:{index,outcomes:{},picks:{},finished:false,wrong:{},activeMs:100,lastAt:null}}));
        },seed);
        const answer=await p.goto(new URL('/lesson/'+lesson.id,origin).href);
        assert.equal(answer?.status(),200);
        if(lesson.edition!=='motion') await p.getByRole('button',{name:/^Continue ·/}).click();
        await p.getByTestId('phone-lesson-frame').waitFor();
        await p.evaluate(()=>document.fonts.ready.then(()=>{}));
        const getCanonical = () => p.evaluate(id=>JSON.parse(localStorage.getItem('progress/v2/'+id)).state,lesson.id);
        const currentText=async()=>compact((await p.getByTestId('phone-page-body').innerText()).replace(/\n+/gu,' '));
        let readParts=0;
        async function seeAllPieces() {
          const seen=[];
          for (let guard=0;guard<12;guard++) {
            await p.waitForTimeout(70);
            await p.waitForFunction(()=>document.querySelector('[data-testid="phone-page-body"]'));
            const bounds=await p.getByTestId('phone-page-body').evaluate(e=>({h:e.clientHeight,v:e.scrollHeight,w:e.clientWidth,x:e.scrollWidth}));
            assert.ok(bounds.v<=bounds.h+2 && bounds.x<=bounds.w+2,JSON.stringify(bounds)+' '+(await currentText()).slice(0,200));
            const btn=p.getByRole('button',{name:'Next part',exact:true});
            assert.equal((await getCanonical()).index,index,'a local page turn advanced persisted grading progress');
            seen.push(await currentText()); readParts++;
            if (!await btn.count()) return seen.join(' ');
            await btn.click();
          }
          assert.fail('12 physical pages is an unexpected cycle');
        }
        if (screen.kind==='text') {
          for (let i=0;i<screen.body.length;i++) {
            const beat=await seeAllPieces();
            assert.ok(beat.includes(compact(screen.body[i])), 'missing paragraph '+i+': '+beat);
            if(i+1<screen.body.length) {
              assert.ok(!beat.includes(compact(screen.body[i+1])),'next explanation is exposed prematurely');
              await p.getByRole('button',{name:'Continue',exact:true}).click();
            } else if (screen.card) assert.ok(beat.includes(compact(screen.card.term)),'missing definition');
          }
          if(screen.body.length>1) {
            assert.ok(!(await currentText()).includes(compact(screen.body[0])),'first paragraph was stacked again');
            await p.getByRole('button',{name:'Reread the previous step'}).click();
            await seeAllPieces().then(txt=>assert.ok(txt.includes(compact(screen.body[screen.body.length-2]))));
          }
        } else {
          for (let i=0;i<screen.steps.length;i++) {
            const beat=await seeAllPieces();
            assert.ok(beat.includes(compact(screen.steps[i].text)), 'missing step '+i);
            if (i>0) assert.ok(!beat.includes(compact(screen.steps[i-1].text)), 'previous working still stacked');
            if(i+1<screen.steps.length || screen.last) await p.getByRole('button',{name:'Next step',exact:true}).click();
          }
          if (screen.last) {
            const last=await seeAllPieces();
            assert.ok(last.includes(compact(screen.last.prompt)), 'final question not presented');
            assert.ok(!last.includes(compact(screen.steps.at(-1).text)),'answer still stacked below derivation');
            const choice=screen.last.options.find(o=>o.correct);
            await p.getByRole('radio',{name:choice.label,exact:true}).click();
            await p.getByRole('button',{name:'Reread the previous step'}).click();
            await seeAllPieces();
            await p.getByRole('button',{name:'Next step',exact:true}).click();
            await seeAllPieces();
            assert.ok(await p.getByRole('button',{name:'Continue',exact:true}).isEnabled(),'rereading discarded the final choice');
          }
        }
        const state=await getCanonical();
        assert.equal(state.index,index);
        assert.deepEqual(state.outcomes,{});
        parts+=readParts; ok++;
      } catch(e) { errors.push({lesson:lesson.id,item:screen.id,width,error:e.message.slice(0,350)}); }
      finally { await ctx.close(); }
    }
  }
} finally { await browser.close(); }
console.log(JSON.stringify({ok,viewedParts:parts,errors},null,2));
process.exitCode=errors.length?1:0;
