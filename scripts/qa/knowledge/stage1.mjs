// Disposable fixtures only. Pass the isolated I52 checkout to include the compatibility audit.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { lessons } from '../../../src/content/lessons.ts';
import { itemsOf, runOf, startState } from '../../../src/session/logic.ts';
import { readyRefs } from '../../../src/session/progress.ts';
import { readProgressPacket } from '../../../src/session/read-progress.ts';
import { dayKey } from '../../../src/session/streak.ts';
import { bindings, registry, skillsById } from '../../../src/session/knowledge/catalogue.ts';
import { createShadowReader, startingKey } from '../../../src/session/knowledge/shadow.ts';
import { FRESH_COURSE_ID, freshItem } from '../../../src/practice/fresh-bank.ts';
import { createFreshStore, FRESH_KEY, readFreshSnapshot } from '../../../src/practice/fresh-state.ts';
import { gradeFresh } from '../../../src/practice/fresh-player.ts';
import { emptyMemory, answer } from '../../../src/practice/memory.ts';
import { resultAction } from '../../../src/me/resultAction.ts';
import { courseEvidence, lastCheckScore } from '../../../src/me/lessonEvidence.ts';
import { skillTrail } from '../../../src/me/skillTrail.ts';

const day = 86400000, base = Date.UTC(2026,10,5,12);
const old = process.argv[2] && resolve(process.argv[2]);
const load = file => import(pathToFileURL(resolve(old,'src',file + '.ts')));
const io = data => ({
  getItem: async k => data.get(k) ?? null,
  setItem: async (k,v) => { data.set(k,v); },
});
async function project(data,now,starting) {
  const view = await createShadowReader().read(io(data),{profile:'fixture', now, starting},true);
  assert.equal(view.status,'ready',JSON.stringify(view.gaps));
  return view;
}
const inventory = readFileSync('docs/roadmap/specs/inventory.md','utf8');
const expected = [];
let lesson;
for (const line of inventory.split('\n')) {
  if (line.startsWith('## L')) lesson = line.split(' · ')[1];
  if (/^\| \d+ \|/.test(line)) expected.push([lesson,...line.split('|').slice(1,-1).map(s=>s.trim())]);
}
const rows = registry();
const actual = rows.filter((r,i) => !i || rows[i-1].lesson!==r.lesson || rows[i-1].index!==r.index)
  .map(r=>[r.lesson,String(r.index+1),r.screen,r.phase,r.kind]);
assert.deepEqual(actual,expected);
console.log('Inventory',actual.length,'steps,',rows.length,'rows including parts,',skillsById.size,'skills,',bindings.size,'bindings');
const labels = {
  transition:'Enter the check', explanation:'Read the explanation', prediction:'Predict before viewing the result',
  optional:'Try the challenge', self:'Compare against a rubric', linked:'Explain a shown result',
};
const labs = {
  cycle:'Predict which cart arrives first', cycleSwitch:'Compare segments and elapsed times',
  route:'Trace the path and locate the endpoints', position:'Read the position at a marked time',
  slope:'Set a tangent and read its slope', velocityGlide:'Read velocity and direction at one instant',
  velocitySlope:'Compare two velocity readings over an interval', velocitySketch:'Construct a velocity trace',
  velocityJourney:'Compare signed portions of a journey', frame:'Observe the same journey from another frame',
  equations:'Relate the velocity strip to the equation', brakes:'Measure the braking interval',
  throw:'Track velocity through the apex', drop:'Measure the fall time for a known height',
  map:'Place displacement arrows in sequence', components:'Resolve along the chosen axes',
  bench:'Compare fall times from one bench', flight:'Use a common time for both axes',
};
const pilot = {
  'cart-prediction':'Predict which cart arrives first', 'whole-distance':'Combine both track segments',
  'compare-times':'Compare the two journey times', 'average-rule':'Choose the whole-trip denominator',
  'air-track':'Read velocity and direction at a time', 'brake-slope':'Find two velocity coordinates and their gradient',
  'sketch-velocity':'Construct a velocity trace', 'velocity-graph/turn':'Compare signed portions of a journey',
  'momentum/bounce':'Compare signed momenta before and after the bounce',
};
const columns = ['lesson','index','revision','screen','part','phase','kind','role','action','skill','requires','family','inference'];
const audit = rows.map(r => {
  const s = itemsOf(lessons[r.lesson])[r.index].screen;
  const b = r.binding;
  const desc = b && skillsById.get(b.skill);
  const action = pilot[r.lesson+'/'+r.screen] ?? pilot[r.screen] ?? labs[s?.experiment] ?? b?.prompt ?? s?.prompt
    ?? s?.title ?? s?.heading ?? labels[r.role] ?? r.kind;
  const prerequisite = desc?.requires.map(k=>skillsById.get(k).action).join(' + ') || 'No required skill edge';
  return [r.lesson,r.index+1,r.revision??'legacy',r.screen,r.part,r.phase,r.kind,r.role,action,b?.skill,
    prerequisite,b?.family,b ? desc.action + ' (' + {apply:'numerical answer',guided:'substitution only',recognise:'selection only'}[b.format] + ')'
      : r.role === 'practice' ? 'Coached story, no check credit' : labels[r.role]+' only'];
});
if(process.env.STAGE1_TABLE) writeFileSync(process.env.STAGE1_TABLE,[columns,...audit].map(r=>r.map(s=>String(s??'').replace(/[\t\r\n]+/g,' ')).join('\t')).join('\n')+'\n');

function receipt(id,at,part,failed) {
  const outcomes = {}, marks = {};
  for(const s of lessons[id].skillCheck) {
    for(const p of s.parts ?? [s]) {
      const key = s.parts ? s.id+'.'+p.id : p.id;
      const total = bindings.get(id+'/'+key)?.marks ?? p.marks ?? 1;
      outcomes[key] = key===part && failed ? 'revealed':'independent';
      marks[key] = [outcomes[key]==='revealed'?0:total,total];
    }
  }
  return runOf(lessons[id],{...startState,outcomes,marks,wrong:failed?{[part]:[part==='rebound.a'?'plus':'unknown']}:{}},at);
}
const fixtures = [
  ['average-speed','photo-speed-si','pace-turn','pace-laps'],
  ['velocity-graph','greenhouse-cart.displacement','area-belt','area-duration'],
  ['f-ma','rocket','mass-glider','mass-supply'],
  ['momentum','rebound.a','mv-rewind',null],
  ['conservation','coaster','budget-sled','budget-ball'],
  ['density-upthrust','forces','float-anchor','float-twins'],
  ['hooke','launcher','spring-parcel','spring-chain'],
];
const big = new Map([['finished/v1',JSON.stringify(readyRefs.map(x=>x.r.id))]]);
for(const {r} of readyRefs) big.set('runs/v1/'+r.id,JSON.stringify(Array.from({length:5},(_,i)=>receipt(r.id,base+i))));
const scope = new Set(readyRefs.map(x=>x.r.id));

for(const [id,part,first,second] of fixtures) {
  const r = readyRefs.find(x=>x.r.id===id);
  const key = id+'/'+part, skill = bindings.get(key).skill;
  const run = receipt(id,base,part,true);
  const memory = emptyMemory();
  memory.cards[key] = answer(undefined,'revealed',dayKey(new Date(base)));
  const runs = [run];
  const data = new Map([['finished/v1',JSON.stringify([id])],['memory/v1',JSON.stringify(memory)]]);
  const stages = [];
  let tick = base;
  const capture = async tag => {
    data.set('runs/v1/'+id,JSON.stringify(runs));
    const before = structuredClone(data);
    const report = await project(data,tick);
    assert.deepEqual(await project(new Map(JSON.parse(JSON.stringify([...data]))),tick),report);
    const v = report.views.find(v=>v.skill===skill);
    assert.ok(v);
    assert.equal((await createShadowReader().read(io(data),{profile:'fixture',now:tick},false)).status,'off');
    assert.deepEqual(data,before);
    const saved = JSON.parse(data.get('runs/v1/'+id)).at(-1);
    const score = lastCheckScore(lessons[id],saved);
    assert.deepEqual(score,lastCheckScore(lessons[id],runs.at(-1)));
    assert.ok(score);
    const level = r.level?.id ?? r.levelId;
    const oldSignal = skillTrail(level,scope,new Set([id]),memory,{[id]:saved}).find(t=>t.keys.includes(key));
    const state = { loaded:true, registeredFinished:new Set([id]), finished:new Set([id]), started:new Set(),
      memory, lastRuns:{[id]:saved} };
    const {levels}=courseEvidence(state);
    const previous=resultAction(levels,levels.find(t=>t.id===level),{kind:'detail',lessonId:id},state,
      {registeredFinished:state.registeredFinished,fresh:readFreshSnapshot(data.get(FRESH_KEY)??null)},{});
    stages.push([tag,score.earned+'/'+score.available,v.level,v.action,v.reviewDue,v.families,oldSignal?.signal??'unmapped',v.next??v.fallback,previous?.label]);
    return v;
  };
  assert.equal((await capture('miss')).action,'clarify');
  tick++;
  runs.push(receipt(id,tick,part,false));
  memory.cards[key] = answer(memory.cards[key],'independent',dayKey(new Date(tick)));
  data.set('memory/v1',JSON.stringify(memory));
  await capture('repeat');
  const submit = async itemId => {
    const item = freshItem(itemId);
    const store = createFreshStore(io(data),{now:()=>tick,lock:f=>f(),registeredFinished:async()=>new Set([id]),
      select:()=>[item],lookup:freshItem,grade:(_,draft)=>gradeFresh(item,draft),credit:async()=>{}});
    let s = await store.start({courseId:FRESH_COURSE_ID,skillId:item.skillId,lessonId:id});
    assert.equal((await capture('open')).next,undefined);
    const draft = item.screen.kind === 'choice' ? {choice:item.screen.options.find(o=>o.correct).id}
      : {value:item.screen.answer.value+' '+item.screen.answer.unit};
    s = await store.act(s.active,{type:'check',draft,correct:true});
    await store.act(s.active,{type:'next'});
  };
  tick++;
  await submit(first);
  await capture('new');
  tick+=7*day;
  if(second) await submit(second);
  else {
    // The rebound pilot reserves a different setting for day seven.
    data.set('progress/wph11/rebound/v1',JSON.stringify({source:base,topic:'sign',events:[
      {action:'start',at:base+1},{action:1,at:base+2},{action:'start',at:tick},{action:2,at:tick},
    ]}));
  }
  await capture('week');
  assert.deepEqual(JSON.parse(data.get('runs/v1/'+id))[0],run);
  const stored = JSON.stringify([...data]);
  const resumed = await project(new Map(JSON.parse(stored)),tick);
  const oldScore = lastCheckScore(lessons[id],run);
  for (const k of [...data.keys()]) if (k.startsWith('progress/') || k.startsWith('runs/') || ['finished/v1','memory/v1'].includes(k)) data.delete(k);
  assert.ok((await project(data,tick)).views.every(v=>v.level==='unseen'));
  assert.ok(resumed.views.some(v=>v.evidence.length));
  assert.deepEqual(lastCheckScore(lessons[id],run),oldScore);
  console.log(id,JSON.stringify(stages.filter(s=>s[0]!=='open')));
}
// Record a full learner sequence using the actual Fresh writer. The first and last
// phases use different forms of the same operation. Retrying never changes a lesson mark.
async function walk(legacy) {
  const id='average-speed', skill='average-speed.whole', part='photo-speed-si';
  const original=receipt(id,base,part,true);
  const card=answer(undefined,'revealed',dayKey(new Date(base)));
  const data=new Map([['finished/v1',JSON.stringify([id])],['runs/v1/'+id,JSON.stringify([original])],
    ['memory/v1',JSON.stringify({v:1,cards:{[id+'/'+part]:card},slips:[]})]]);
  if(legacy) data.set('progress/v2/'+id,JSON.stringify({v:2,lessonId:id,revision:2,state:{...startState,index:6},updatedAt:base}));
  const initial=readProgressPacket(data.get('progress/v2/'+id)??null,lessons[id],true);
  let tick=base;
  const lines=[];
  const log=async (tag,expected) => {
    const reloaded=new Map(JSON.parse(JSON.stringify([...data])));
    const result=await project(reloaded,tick);
    const v=result.views.find(v=>v.skill===skill);
    assert.deepEqual(result,await project(data,tick));
    assert.deepEqual(readProgressPacket(reloaded.get('progress/v2/'+id)??null,lessons[id],true),initial);
    const score=lastCheckScore(lessons[id],JSON.parse(reloaded.get('runs/v1/'+id))[0]);
    assert.deepEqual(score,lastCheckScore(lessons[id],original));
    assert.equal(v.families,expected);
    lines.push([tag,score.earned,v.level,v.action,v.reviewDue,v.families,v.reasonId]);
    return v;
  };
  await log('miss',0);
  for (const [partId,count] of [['pace-turn',0],['pace-laps',1],['pace-switch',2],['pace-gap',3]]) {
    tick+=count===3?7*day:100;
    const item=freshItem(partId);
    const open=()=>createFreshStore(io(data),{now:()=>tick,lock:f=>f(),registeredFinished:async()=>new Set([id]),
      select:()=>[item],lookup:freshItem,grade:(_,draft)=>gradeFresh(item,draft),credit:async()=>{}});
    let store=open(),state=await store.start({courseId:FRESH_COURSE_ID,skillId:item.skillId,lessonId:id});
    const check=async (value,correct)=>store.act(state.active,{type:'check',draft:{value:value+' '+item.screen.answer.unit},correct});
    if(!count) {
      state=await check(999,false);
      state=await store.act(state.active,{type:'retry'});
      state=await store.act(state.active,{type:'hint'});
      await log('hint',0);
      store=open();
      state=await store.peek();
      assert.equal(state.active.attempts[0].usedHint,true);
      assert.equal(state.active.attempts[0].firstTryCorrect,false);
    }
    state=await check(item.screen.answer.value,true);
    await store.act(state.active,{type:'next'});
    await store.act(state.active,{type:'next'});
    const v=await log(partId,count);
    if(!count) {
      assert.equal(v.evidence.at(-1).first,'wrong');
      assert.equal(v.evidence.at(-1).result,'assisted');
      const repeat=receipt(id,++tick,part,false);
      data.set('runs/v1/'+id,JSON.stringify([original,repeat]));
      await log('familiar',0);
    }
    if(count===3) assert.equal(v.level,'retained');
  }
  return lines;
}
const walkResult=await walk(false);
assert.deepEqual(walkResult,await walk(true));
console.log('Clean and legacy sequences',JSON.stringify(walkResult));
if(old) {
  const contract = resolve(old,'scripts/qa/adaptation-integration/course-contract.mjs');
  const dump = cwd => execFileSync(process.execPath,['--no-warnings',contract],{cwd,encoding:'utf8'});
  assert.equal(dump(old),dump(process.cwd()));
  const [{lessons:legacy},{readProgressPacket:restore},{parseStartingPoint},{stepStartingPoint}] =
    await Promise.all(['content/lessons','session/read-progress','session/adaptation/store','session/adaptation/form'].map(load));
  let migrated=0,current=0;
  for(const {r} of readyRefs) {
    const l=lessons[r.id];
    const maps=[l.resumeFrom,...l.olderResumes??[]].filter(Boolean);
    for(const map of [...maps,{revision:l.progressRevision,indices:itemsOf(l).map((_,i)=>i)}]) {
      for(const [index,target] of map.indices.entries()) {
        if(target>=itemsOf(l).length || !Number.isInteger(target)) continue;
        const raw=JSON.stringify({v:2,lessonId:r.id,revision:map.revision,updatedAt:base,state:{...startState,index}});
        const actual=readProgressPacket(raw,l,true);
        assert.equal(actual.state.index,target);
        assert.deepEqual(actual,restore(raw,legacy[r.id],true));
        if(map.revision===l.progressRevision) current++; else migrated++;
      }
    }
  }
  console.log('Resumes',current,'current and',migrated,'legacy');
  for(const [id,part] of fixtures) {
    const l=lessons[id],r=receipt(id,base,part,true);
    const {lastCheckScore:legacyScore}=await load('me/lessonEvidence');
    assert.deepEqual(legacyScore(legacy[id],r),lastCheckScore(l,r));
    const input=JSON.stringify({v:2,lessonId:id,revision:l.progressRevision,updatedAt:base,
      state:{...startState,index:itemsOf(l).findIndex(i=>i.screen?.id===part.split('.')[0]),
        outcomes:{[part]:r.outcomes[part]},marks:{[part]:r.marks[part]},wrong:r.wrong}});
    const resume=readProgressPacket(input,l,true);
    assert.deepEqual(resume,restore(input,legacy[id],true));
    assert.deepEqual(resume.state.marks,{[part]:r.marks[part]});
  }
  const {collectSignals}=await load('session/adaptation/evidence');
  const starting=(raw,now)=>{
    const book=parseStartingPoint(raw,now);
    return {...book,probes:collectSignals({record:book.wph11},now)};
  };
  let book={},at=base;
  const move = (type,args={})=>{book=stepStartingPoint(book,'wph11',{type,...args,at:++at});};
  move('start',{goal:'fix',experience:'some'});
  move('pick',{choice:'wait'}); move('check'); move('show'); move('next');
  for(let i=0;i<3;i++) move('skip');
  if(book.wph11.draft.phase==='offer') move('declineExtras');
  move('apply');
  const data = new Map([['finished/v1','["average-speed"]'],['runs/v1/average-speed',JSON.stringify([receipt('average-speed',base)])]]);
  const before = await project(data,at);
  for(const mode of ['suggest','full','none']) {
    if(mode==='full') move('mode',{mode});
    if(mode==='none') move('forget');
    data.set(startingKey,JSON.stringify({v:1,stamp:'test',book}));
    const view = await project(data,at,starting);
    const onlyDiagnostic=await project(new Map([[startingKey,data.get(startingKey)]]),at,starting);
    assert.equal(onlyDiagnostic.views[0].offerExplanation,mode==='suggest');
    assert.equal(onlyDiagnostic.views[0].level,'unseen');
    assert.equal(view.views[0].offerExplanation,false);
    assert.equal((await project(new Map([[startingKey,data.get(startingKey)]]),at+15*day,starting)).views[0].offerExplanation,false);
    assert.equal(view.diagnostic,mode);
    assert.deepEqual(view.views[0].evidence,before.views[0].evidence);
  }
  console.log('I52 consent, full and forget preserve lesson facts');
}
for(const [name,data] of [['empty',new Map()],['long',big]]) {
  const times=[];
  for(let i=0;i<110;i++){
    const start=performance.now();
    await project(data,base+8*day);
    if(i>=10) times.push(performance.now()-start);
  }
  times.sort((a,b)=>a-b);
  console.log(name,Buffer.byteLength(JSON.stringify(Object.fromEntries(data))),'bytes, median',times[49].toFixed(3),'ms, p95',times[94].toFixed(3),'ms');
}
