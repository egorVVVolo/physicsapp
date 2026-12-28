import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lessons } from '../../content/lessons.ts';
import { freshBank } from '../../practice/fresh-bank.ts';
import { FRESH_KEY } from '../../practice/fresh-state.ts';
import { answer, dueDay } from '../../practice/memory.ts';
import { runOf, startState } from '../logic.ts';
import { dayKey } from '../streak.ts';
import { aliases, bindings, registry, skillsById } from './catalogue.ts';
import { createShadowReader, evidence, startingKey } from './shadow.ts';
import { foldHistory, type Observation } from './model.ts';

const now = new Date(2026,11,15,12).getTime();
const ctx = {now,profile:'one'};
const read = (data:Record<string,string>, context=ctx) =>
  createShadowReader().read({ getItem:async key => data[key] ?? null },context,true);
const run = runOf(lessons['average-speed'], {...startState, outcomes:{'photo-speed-si':'independent',
  'inspection-window':'independent'}},now);
const packet = (runs:unknown[]) => ({'finished/v1':'["average-speed"]','runs/v1/average-speed':JSON.stringify(runs)});

test('each step and exam part is classified, prerequisites are acyclic and aliases preserve identity', () => {
  const rows = registry();
  assert.equal(new Set(rows.map(r => r.lesson)).size,28);
  assert.equal(new Set(rows.map(r => r.lesson + '/' + r.index)).size,463);
  assert.equal(rows.filter(r => r.phase === 'check').length,132);
  assert.equal(rows.filter(r => r.role === 'self').length,7);
  for (const row of rows) {
    if (row.phase === 'check') assert.ok(row.binding || ['self','linked'].includes(row.role));
    else assert.equal(row.binding,undefined);
    if (row.binding) assert.ok(skillsById.has(row.binding.skill));
  }
  for (const item of freshBank) assert.equal(bindings.has('fresh/' + item.id),!item.starter);
  function visit(key:string, path:string[]) {
    const s = skillsById.get(key);
    assert.ok(s && !path.includes(key),key);
    for (const p of s.requires) visit(p,[...path,key]);
    for (const p of s.related) assert.ok(skillsById.has(p));
  }
  for (const id of skillsById.keys()) visit(id,[]);
  for (const id of aliases.values()) assert.ok(skillsById.has(id));
  assert.equal(aliases.get('change'),aliases.get('momentum.change.signed'));
});

test('frozen policy examples include missed, assisted, repeated, tied and delayed evidence', () => {
  const cases: [string,string,string,number,string][] = JSON.parse(readFileSync('scripts/qa/knowledge/oracle.json','utf8'));
  for (const [label,events,level,families,action] of cases) {
    const history: Observation[] = [];
    for (const event of events.split(' ').filter(Boolean)) {
      const [family,value,day] = event.split(':');
      if (['skip','probe','self'].includes(value)) continue;
      const result = ['choice','limited'].includes(value) ? 'solo' : value as Observation['result'];
      history.push({id:event,skill:'speed',family,format:value==='choice'?'recognise':'apply',
        at:Number(day ?? 0)*86400000,result,first:result==='solo'?'right':'wrong',historyLimited:value==='limited'});
    }
    const view = foldHistory(history,false,true,'');
    assert.deepEqual([view.level,view.families,view.action],[level,families,action],label);
  }
});

test('one receipt mirrored in memory stays one fact, a due date changes no grade or eligibility', async () => {
  const card = answer(undefined,'independent',dayKey(new Date(now)));
  const input = {...packet([run,run]),'memory/v1':JSON.stringify({v:1,cards:{'average-speed/photo-speed-si':card},slips:[]})};
  const before = structuredClone(input);
  const a = await read(input);
  const b = await read(input,{...ctx,now:new Date(dueDay(card)+'T00:00:00').getTime()});
  assert.ok(a.status==='ready' && b.status==='ready');
  assert.equal(a.views.flatMap(v => v.evidence).length,1);
  assert.equal(a.views[0].level,'independent');
  assert.equal(b.views[0].level,a.views[0].level);
  assert.equal(a.views[0].reviewDue,false);
  assert.equal(b.views[0].reasonId,'due');
  assert.equal(b.views[0].action,'review');
  assert.deepEqual(input,before);
  const fact = a.views[0].evidence[0];
  assert.throws(() => evidence([fact,{...fact,result:'miss'}],now));
  assert.throws(() => evidence([{...fact,helpBeforeFirst:true}],now));
  assert.throws(() => evidence([{...fact,scoringVersion:2 as 1}],now));
});

test('order, profile identity, truncation and rejected revisions',async () => {
  const old = {...run,at:now-100,outcomes:{...run.outcomes,'photo-speed-si':'assisted'}};
  const a = await read(packet([old,run]));
  const b = await read(packet([run,old]));
  assert.deepEqual(a,b);
  assert.ok(a.status==='ready');
  assert.equal(a.views[0].families,0);
  assert.equal(a.views[0].action,'clarify');
  const other = await read(packet([old,run]),{...ctx,profile:'two'});
  assert.ok(other.status==='ready');
  assert.notDeepEqual(a.views[0].evidenceRefs,other.views[0].evidenceRefs);
  const truncated = await read(packet(Array.from({length:5},(_,i)=>({...run,at:now-i}))));
  assert.ok(truncated.status==='ready');
  assert.equal(truncated.views[0].families,0);
  const unknown = await read(packet([{...run,revision:99}]));
  assert.ok(unknown.status==='partial');
  assert.equal(unknown.views[0].evidence.length,0);
  for (const at of [null,'',now+1,-1]) assert.equal((await read(packet([{...run,at}]))).status,'unavailable');
  assert.equal((await read(packet([run,{...old,at:now}]))).status,'unavailable');
});

test('off, changing snapshots, cancellation, optional consent and forget',async () => {
  const reader = createShadowReader();
  let calls = 0;
  const device = { getItem:async (key:string) => { calls++; return key==='finished/v1' && calls>32 ? '[]' : null; } };
  assert.equal((await reader.read(device,ctx,false)).status,'off');
  assert.equal(calls,0);
  assert.equal((await reader.read(device,ctx,true)).status,'unavailable');
  const pending = reader.read(device,ctx,true);
  reader.cancel();
  assert.equal((await pending).status,'stale');
  const deviceWithRecord = (value:string|null) => ({getItem:async (key:string) => key===startingKey ? value :
    (packet([run]) as Record<string,string>)[key] ?? null});
  for (const mode of ['full','suggest',null] as const) {
    const data = await reader.read(deviceWithRecord(mode),{...ctx,starting:raw =>
      raw && mode ? {wph11:{applied:{mode,appliedAt:now}}} : {}},true);
    assert.ok(data.status==='ready');
    assert.equal(data.diagnostic,mode ?? 'none');
    assert.equal(data.views[0].evidence.length,1);
  }
  const broken = await reader.read(deviceWithRecord('bad'),{...ctx,starting:()=>{throw Error();}},true);
  assert.ok(broken.status==='partial');
  assert.equal(broken.views[0].families,1);
  assert.equal((await read({})).status,'ready');
  assert.equal((await read({[FRESH_KEY]:'{"v":99}'})).status,'unavailable');
  assert.equal((await read({'memory/v1':'{'})).status,'unavailable');
});

test('unknown cause asks for clarification and cannot be inferred from the number', async () => {
  for (const [chip, pattern] of [['plus',/positive/],['grams',/kilograms/],['unknown',/step/]] as const) {
    const r = runOf(lessons.momentum,{...startState,outcomes:{'rebound.a':'assisted'},
      wrong:{'rebound.a':[chip]},marks:{'rebound.a':[1,2]}},now);
    const result = await read({'finished/v1':'["momentum"]','runs/v1/momentum':JSON.stringify([r])});
    assert.ok(result.status==='partial');
    const v = result.views.find(v=>v.skill==='momentum.change')!;
    assert.equal(v.next,'mv-rewind');
    assert.match(v.explanation,pattern);
    assert.equal(v.families,0);
  }
});

test('finishing a long-open task a week later cannot prove delayed recall', () => {
  const start = now - 7 * 86400000;
  const row: Observation = { id:'1',at:start,skill:'speed',family:'a',first:'right',format:'apply',result:'solo' };
  const confirmation = [row,{...row,id:'2',family:'b'}];
  const level = (earliestAt:number|null) => foldHistory([...confirmation,
    {...row,id:'3',family:'c',at:now,earliestAt}],false,true,'').level;
  assert.equal(level(start),'consistent');
  assert.equal(level(null),'consistent');
  assert.equal(level(now-1),'consistent');
  assert.equal(level(now),'retained');
});

test('a change to the meaning of a retained check ID requires review before transfer', async () => {
  const {createHash} = await import('node:crypto');
  const contract = JSON.parse(readFileSync('scripts/qa/knowledge/i52-contract.json','utf8'));
  const hash = (data:unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
  for (const row of contract.rows) {
    const lesson = lessons[row.id];
    assert.equal(lesson.progressRevision ?? null,row.progressRevision,row.id);
    assert.equal(hash(lesson.skillCheck),row.skillCheckItems,row.id + ' needs an explicit compatibility decision');
    assert.equal(hash([lesson.resumeFrom,lesson.olderResumes]),row.asSaved,row.id);
  }
});

test('a reserved family is unavailable even when there is no completed attempt',async () => {
  const item = freshBank.find(i=>i.id==='mv-rewind')!;
  const data = await read({'finished/v1':'["momentum"]',[FRESH_KEY]:JSON.stringify({
    v:1, history:[], active:null, seenFamilyIds:[item.familyId],
  })});
  assert.ok(data.status==='ready');
  const v = data.views.find(v=>v.skill==='momentum.change')!;
  assert.equal(v.next,undefined);
  assert.equal(v.level,'unseen');
});

test('unknown memory and missing run history are never independent evidence',async () => {
  const v = await read({'finished/v1':'["average-speed"]','memory/v1':JSON.stringify({
    v:1,slips:[],cards:{'average-speed/photo-speed-si':answer(undefined,'independent','2026-10-10')},
  })});
  assert.ok(v.status==='ready');
  assert.equal(v.views[0].level,'unseen');
  assert.equal(v.views[0].families,0);
  assert.equal(v.views[0].reviewDue,true);
});

test('denied optional questionnaire storage leaves ordinary answers readable',async () => {
  const values:Record<string,string> = packet([run]);
  const result = await createShadowReader().read({getItem:async k=>{
    if(k===startingKey) throw Error('Denied');
    return values[k]??null;
  }},{...ctx,starting:()=>({})},true);
  assert.ok(result.status==='partial');
  assert.equal(result.diagnostic,'unavailable');
  assert.equal(result.views[0].level,'independent');
});

test('a later replay cannot fill a gap in the original receipt',async () => {
  const view = await read(packet([{...run,at:now-1,outcomes:{}},run]));
  assert.ok(view.status==='partial');
  assert.equal(view.views[0].families,0);
  assert.equal(view.views[0].evidence[0].seenBefore,'unknown');
});
