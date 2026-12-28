import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { freshItem, FRESH_COURSE_ID } from '../../practice/fresh-bank.ts';
import { createFreshStore, FRESH_KEY } from '../../practice/fresh-state.ts';
import { gradeFresh } from '../../practice/fresh-player.ts';
import { answer } from '../../practice/memory.ts';
import { dayKey } from '../streak.ts';
import { startState, runOf, type Run } from '../logic.ts';
import { runSkillCheckIds } from '../run-skill-check.ts';
import { isSelfMarked } from '../self-marking.ts';
import { checks, skills, pilots, practice, graph, type Skill } from './graph.ts';
import { projectSkills, shadowEstimate, week, type Observation } from './model.ts';
import { readKnowledge } from './read.ts';

const now = Date.UTC(2026, 11, 25, 12);
const row = (family: string, at: number, patch: Partial<Observation> = {}): Observation => ({
  id: family + at, family, at, result: 'solo', first: 'right', format: 'apply', skill: 'speed', ...patch,
});
const a = row('a', now - 2*week), b = row('b', now - week);
const miss = row('c', now, { result: 'miss', first: 'wrong' });
const state = (...rows: Observation[]) => projectSkills(rows, now).profiles.speed;

function device() {
  const data = new Map<string,string>([['finished/v1', JSON.stringify(pilots)]]);
  const io = {getItem: async (k: string) => data.get(k) ?? null,
    setItem: async (k: string, v: string) => { data.set(k, v); }};
  async function submit(id: string, value: string, at = now, hint = false, retry?: string) {
    const item = freshItem(id)!;
    assert.equal(item.screen.kind,'response');
    assert.ok('unit' in item.screen.answer);
    const suffix = ' ' + item.screen.answer.unit;
    value += suffix;
    if (retry) retry += suffix;
    const store = createFreshStore(io, {
      now: () => at, lock: task => task(), registeredFinished: async () => new Set<string>(pilots),
      select: () => [item], lookup: freshItem, grade: (_, d) => gradeFresh(item, d), credit: async () => {},
    });
    let s = await store.start({ courseId: FRESH_COURSE_ID, skillId: item.skillId });
    if (hint) s = await store.act(s.active!, {type:'hint'});
    s = await store.act(s.active!, {type:'check', draft:{value}, correct:gradeFresh(item,{value})!});
    if (retry) {
      s = await store.act(s.active!, {type:'retry'});
      s = await store.act(s.active!, {type:'check',draft:{value:retry},correct:true});
    }
    await store.act(s.active!, {type:'next'});
  }
  return {data, io, submit, read: (at = now) => readKnowledge(io, at)};
}
const run = (lesson: string, outcomes: Run['outcomes'], marks: Run['marks'] = {}, wrong: Run['wrong'] = {}) =>
  runOf(lessons[lesson], {...startState, outcomes, wrong, marks}, now - week);

test('graph is acyclic and every observation is bound to an existing, graded part', () => {
  function walk(id: Skill, stack: Skill[]) {
    assert.ok(!stack.includes(id));
    for (const dep of graph[id][1]) walk(dep, [...stack,id]);
  }
  skills.forEach(s => walk(s, []));
  for (const id of pilots) {
    const lesson = lessons[id];
    const allowed = runSkillCheckIds(lesson, run(id,{}));
    for (const part of Object.keys(checks[id])) {
      assert.ok(allowed.includes(part), part);
      assert.equal(isSelfMarked(lesson, part), false);
    }
  }
  for (const id of practice.keys()) assert.equal(freshItem(id)?.starter, false);
});
test('a clock change does not erase achievement', () => {
  const before = projectSkills([a,b], now);
  const after = projectSkills([a,b], now + week, new Set(['speed']));
  assert.equal(after.profiles.speed.level, before.profiles.speed.level);
  assert.equal(after.profiles.speed.reviewDue, true);
  assert.equal(after.profiles.speed.action, 'review');
});
test('an exact replay never counts as a new family, regardless of timestamp', () => {
  assert.equal(state(a,a,row('a',now)).families,1);
  assert.equal(state(a,a).evidence.length,1);
  assert.equal(state({...a,result:'assisted',first:'unknown'},row('a',now)).families,0);
});
test('recognition and matching do not prove method selection', () => {
  assert.equal(state({...a,format:'recognise'}, {...b,format:'guided'}).level,'recognised');
});
test('delayed transfer needs a third family and a full interval after confirmation', () => {
  assert.equal(state(a,b,row('d',now-1)).level,'consistent');
  assert.equal(state(row('d',now),b,a).level,'retained');
  assert.equal(state(a,b,row('a',now)).level,'consistent');
});
test('a later miss preserves prior evidence and suppresses shortening', () => {
  assert.equal(state(a,b,miss).action,'clarify');
  assert.equal(state(a,b,miss).level,'consistent');
  assert.equal(state(a,b,miss,row('new',now)).action,'clarify');
  assert.deepEqual(state(a,b,miss),state(miss,b,a));
});
test('conflicting duplicate identities cannot award mastery or shorten', () => {
  const r = projectSkills([a,b,{...b,result:'miss',first:'wrong'}],now);
  assert.equal(r.complete,false);
  assert.equal(r.profiles.speed.families,1);
  assert.equal(r.profiles.speed.action,'reload');
  assert.equal(projectSkills([row('future',now+1)],now).complete,false);
});
test('Bayes stays separate, counts independent first answers only and validates parameters', () => {
  assert.equal(shadowEstimate(state({...a,first:'unknown',result:'assisted'}),.5,.25,.1,0),null);
  const view = state(a, {...b,format:'guided'}, row('a',now));
  const result = shadowEstimate(view,.5,.25,.1,0)!;
  assert.ok(Math.abs(result.probability - 18/23) < 1e-10);
  assert.equal(result.count,1);
  assert.ok(Math.abs(shadowEstimate(state(miss),.5,.25,.1,0)!.probability - 2/17) < 1e-10);
  assert.throws(() => shadowEstimate(view,.5,.9,.2,0));
  assert.equal('probability' in view,false);
});
test('read-only: run + fresh history without onboarding, no double count from memory', async () => {
  const d = device();
  d.data.set('runs/v1/average-speed',JSON.stringify([run('average-speed',
    {'photo-speed-si':'independent','inspection-window':'independent'})]));
  await d.submit('pace-turn','2',now-1000);
  d.data.set('memory/v1',JSON.stringify({v:1,cards:{'average-speed/photo-speed-si':
    answer(undefined,'independent',dayKey(new Date(now)))},slips:[]}));
  const original = [...d.data];
  const r = await d.read();
  assert.equal(r.profiles?.speed.families,2);
  assert.equal(r.profiles?.stop.level,'unseen');
  assert.equal(r.profiles?.speed.action,'offer-shorter');
  assert.equal((await d.read(now+week)).profiles?.speed.action,'review');
  assert.deepEqual(await d.read(),r);
  assert.deepEqual([...d.data],original);
});
test('real Fresh store: retry, hint, and a delayed independent calculation', async () => {
  const d = device();
  await d.submit('pace-wait','45',now-week,false,'15');
  await d.submit('mv-rewind','-3',now,true);
  await d.submit('area-belt','0',now-2*week);
  await d.submit('area-duration','2',now-week);
  await d.submit('area-return','4');
  const r = (await d.read()).profiles!;
  assert.equal(r.stop.evidence[0].result,'corrected');
  assert.equal(r.stop.evidence[0].first,'wrong');
  assert.equal(r.change.evidence[0].result,'assisted');
  assert.equal(r.change.families,0);
  assert.equal(r.area.level,'retained');
});
test('Momentum avoids double credit for one bounce and supports a transfer',async () => {
  const d=device();
  d.data.set('runs/v1/momentum',JSON.stringify([run('momentum',
    {tennis:'independent','rebound.a':'independent','rebound.b':'independent'},
    {'rebound.a':[2,2],'rebound.b':[2,2]})]));
  const change = (await d.read()).profiles!.change;
  assert.equal(change.families,1);
  assert.equal(change.level,'recognised');
  await d.submit('mv-rewind','-3');
  assert.equal((await d.read()).profiles?.change.level,'consistent');
});
test('unit and direction cues depend on actual chips, not inferred neighbouring failures',async () => {
  for (const [chip, pattern] of [['grams',/kilograms/],['plus',/positive/]] as const) {
    const d=device();
    d.data.set('runs/v1/momentum',JSON.stringify([run('momentum',{'rebound.a':'assisted'},
      {'rebound.a':[1,2]}, {'rebound.a':[chip]})]));
    const r=(await d.read()).profiles!;
    assert.match(r.change.cue,pattern);
    assert.equal(r.direction.level,'unseen');
    assert.equal(r.change.evidence[0].result,'partial');
  }
});
test('old exam receipts missing marks cannot establish success',async () => {
  const d=device();
  d.data.set('runs/v1/velocity-graph', JSON.stringify([run('velocity-graph',{'greenhouse-cart.displacement':'independent'})]));
  assert.equal((await d.read()).profiles?.area.families,0);
});
test('inconsistent marks, tampered answers and read failures fail closed',async () => {
  const d=device();
  await d.submit('mv-rewind','-3');
  d.data.set(FRESH_KEY,d.data.get(FRESH_KEY)!.replaceAll('-3 m/s','3 m/s'));
  assert.equal((await d.read()).complete,false);
  d.data.delete(FRESH_KEY);
  d.data.set('runs/v1/momentum',JSON.stringify([run('momentum',{'rebound.a':'independent'},{'rebound.a':[1,2]})]));
  assert.equal((await d.read()).complete,false);
  d.data.set('runs/v1/momentum','{');
  assert.equal((await d.read()).profiles,null);
  assert.equal((await readKnowledge({getItem:async()=>{throw Error('offline');}},now)).complete,false);
  let i=0;
  assert.equal((await readKnowledge({getItem:async()=>++i===1?'[]':null},now)).complete,false);
});

import { planCheck } from './check.ts';

test('a full run buffer cannot establish novelty',async () => {
  const d = device();
  d.data.set('runs/v1/average-speed', JSON.stringify(Array.from({length:5}, (_,i) => ({
    ...run('average-speed',{'photo-speed-si':'independent'}), at: now - week + i
  }))));
  const profile = (await d.read()).profiles!.speed;
  assert.equal(profile.families,0);
  assert.equal(shadowEstimate(profile,.5,.1,.1,.1),null);
  await d.submit('pace-turn','2');
  assert.equal((await d.read()).profiles?.speed.action,'transfer');
});
test('short check requires two distinct solo applications, excludes previous attempts', () => {
  const plan = (rows: Observation[]) => planCheck('average-speed', rows);
  assert.deepEqual(plan([]),{kind:'ask',task:{skill:'speed',difficulty:'medium'}});
  assert.deepEqual(plan([a]),{kind:'ask',task:{skill:'stop',difficulty:'hard'}});
  assert.equal(plan([a,a]).kind,'ask');
  assert.equal(plan([a,{...b,skill:'stop'}]).kind,'confirmed');
  assert.equal(planCheck('average-speed',[a,b],new Set(['a'])).kind,'ask');
  assert.equal(plan([a,a,a,a,a,a]).kind,'retry');
  const empty = planCheck('average-speed',[a],new Set(),(_,excluded)=>!excluded.has('a'));
  assert.ok(empty.kind === 'retry' && empty.reason === 'bank' && empty.canRetryNow);
});
test('ambiguous error probes a prerequisite, a specific slip goes directly to optional review', () => {
  const change = {...miss, skill:'change' as const};
  assert.deepEqual(planCheck('momentum',[change]),{kind:'ask',task:{skill:'momentum',difficulty:'probe'}});
  const result = planCheck('momentum',[change,{...miss,skill:'momentum'}]);
  assert.ok(result.kind === 'retry' && result.skill === 'momentum' && result.canRetryNow);
  const direct = planCheck('momentum',[{...change,cue:'Check signs'}]);
  assert.ok(direct.kind === 'retry' && direct.cue === 'Check signs');
  assert.equal(planCheck('momentum',[{...a,skill:'total'},{...b,skill:'change'}]).kind,'ask');
});

import { bank, nextProblem, gradeNumber } from './bank.ts';

test('three disjoint phone-only checks per lesson, then explicit exhaustion', () => {
  assert.equal(new Set(bank.map(p => p[1])).size,bank.length);
  for (const lesson of pilots) {
    const seen = new Set<string>();
    for (let round=0; round<3; round++) {
      const rows: Observation[] = [];
      while (true) {
        const { decision, problem } = nextProblem(lesson, rows, seen);
        if (decision.kind === 'confirmed') break;
        assert.ok(problem && rows.length < 6);
        const [skill, family] = problem;
        assert.ok(!seen.has(family));
        rows.push(row(family,now,{skill}));
      }
      assert.ok(rows.length >= 2);
      rows.forEach(r => seen.add(r.family));
    }
    const {decision} = nextProblem(lesson,[],seen);
    assert.ok(decision.kind === 'retry' && decision.reason === 'bank');
  }
});
test('numeric input accepts phone punctuation, rejects blank or ambiguous expressions', () => {
  for (const p of bank) {
    assert.equal(gradeNumber(p,String(p[3]).replace('-','−')+',0'),true);
    assert.equal(gradeNumber(p,String(p[3]+1)),false);
    assert.equal(gradeNumber(p,''),null);
    assert.equal(gradeNumber(p,'1+1'),null);
  }
});
