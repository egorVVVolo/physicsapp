import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { FRESH_COURSE_ID, freshItem, freshItems } from '../practice/fresh-bank.ts';
import { gradeFresh } from '../practice/fresh-player.ts';
import { createFreshStore, FRESH_KEY } from '../practice/fresh-state.ts';
import { firstMix, moveMix, readMix, writeMix } from '../practice/mixed-review.ts';
import { itemsOf } from '../session/logic.ts';
import { resumeWork } from './resume-work.ts';

const average = 'average-speed';
const position = 'position-graph';
const done = new Set([average, position]);
function device(registered: ReadonlySet<string>) {
  let raw: string | null = null, writes = 0, credits = 0;
  let denyCredit = false, denyRead = false;
  const store = createFreshStore({
    async getItem(key) { assert.equal(key, FRESH_KEY); if (denyRead) throw Error('Read denied'); return raw; },
    async setItem(key, value) { assert.equal(key, FRESH_KEY); writes++; raw = value; },
  }, {
    lock: task => task(), registeredFinished: async () => new Set(registered), select: freshItems, lookup: freshItem,
    grade: (id, draft) => {const item = freshItem(id); return item ? gradeFresh(item, draft) : null;},
    credit: async () => {if (denyCredit) throw Error('Credit interrupted'); credits++;},
  });
  return { store, bytes: () => raw, writes: () => writes, credits: () => credits,
    failCredit: () => { denyCredit = true; }, failRead: () => { denyRead = true; } };
}
const request = { courseId: FRESH_COURSE_ID, skillId: 'average-speed' as const };

test('only touched Fresh work appears, including a real starter answer checked before exiting', async () => {
  const d = device(new Set());
  const course = { registeredFinished: new Set<string>(), saved: {} };
  const blank = (await d.store.start(request)).active!;
  assert.ok(blank.starter);
  assert.deepEqual(resumeWork(course, {fresh: blank, mixed: null}), []);
  const malformed = structuredClone(blank);
  malformed.attempts[0].draft = { choice: 'retired-option' };
  assert.deepEqual(resumeWork(course, {fresh: malformed, mixed: null}), [], 'a draft choice must exist in the actual bank');
  const item = freshItem(blank.itemIds[0]);
  assert.ok(item?.screen.kind === 'choice');
  const no = item.screen.options.find(option => !option.correct)!;
  const selection = (await d.store.act(blank, {type: 'draft', draft: {choice: no.id}})).active!;
  assert.equal(resumeWork(course, {fresh: selection, mixed: null})[0]?.position, 'Question 1 of 1');
  const checked = (await d.store.act(selection, {type:'check', draft: {choice: no.id}, correct:false})).active!;
  const bytes = d.bytes(), writes = d.writes();
  assert.deepEqual(resumeWork(course, { fresh: (await d.store.peek()).active, mixed: null }), [
    {kind:'fresh', key:'fresh:' + checked.sessionId, sessionId:checked.sessionId, title:'Average speed', position:'1 of 1 checked'},
  ]);
  assert.equal(d.bytes(), bytes);
  assert.equal(d.writes(), writes);
  assert.equal(d.credits(), 0);
  const retrying = (await d.store.act(checked, {type:'retry'})).active!;
  assert.equal(resumeWork(course, {fresh: retrying, mixed:null})[0]?.position, 'Retry in progress');
  const ended = await d.store.act(retrying, {type:'finish'});
  assert.deepEqual(resumeWork(course, {fresh:ended.active, mixed:null}), [], 'a receipt is not a draft');
});

test('same ids, prerequisites and family must still exist; an unavailable set is never silently replaced', async () => {
  const d = device(done), course = { registeredFinished:done, saved:{} };
  const blank = (await d.store.start(request)).active!;
  assert.equal(blank.starter, false);
  assert.deepEqual(resumeWork(course, {fresh:blank, mixed:null}), []);
  const active = (await d.store.act(blank, {type:'hint'})).active!;
  assert.equal(resumeWork(course, {fresh:active, mixed:null})[0]?.kind, 'fresh');
  assert.deepEqual(resumeWork({...course, registeredFinished:new Set()}, {fresh:active, mixed:null}), []);
  for (const damaged of [
    {...active, courseId:'old-course'},
    {...active, familyIds:active.familyIds.map(id=>id+'-old')},
    {...active, itemIds:active.itemIds.map(id=>id+'-retired')},
    {...active, lessonId:'retired'},
  ]) assert.deepEqual(resumeWork(course, {fresh:damaged, mixed:null}), []);
});

test('real opened Mix and complete Mix do not qualify; touched Mix and exact registered replays keep stable order', () => {
  const course = {
    registeredFinished: done,
    saved: {
      [average]: { finished:false, index:3, updatedAt:7 },
      'f-ma': { finished:false, index:2, updatedAt:1_000 },
      [position]: { finished:false, index:2, updatedAt:999 },
    },
  };
  const mix = firstMix(done, new Set(), 'abc-xyz')!;
  assert.deepEqual(resumeWork(course, {fresh:null, mixed:mix}).map(x=>x.key), ['lesson:average-speed','lesson:position-graph']);
  const touched = readMix(writeMix(moveMix(mix,{type:'pick', index:0})));
  assert.deepEqual(resumeWork(course, {fresh:null, mixed:touched}).map(x=>x.kind), ['mixed','lesson','lesson']);
  assert.deepEqual(resumeWork(course, {fresh:null, mixed:touched}, average).map(x=>x.key), ['mixed:abc-xyz','lesson:position-graph']);
  assert.deepEqual(resumeWork({...course, registeredFinished:new Set()}, {fresh:null,mixed:touched}), []);
  const complete = {...mix, stage:'complete' as const};
  assert.deepEqual(resumeWork(course, {fresh:null,mixed:complete}).map(x=>x.kind), ['lesson','lesson']);
  const invalid = {...course, saved: {
    [average]: {finished:false,index:0}, [position]:{finished:false,index:itemsOf(lessons[position]).length},
    'f-ma':{finished:true,index:2},
  }};
  assert.deepEqual(resumeWork(invalid, {fresh:null,mixed:null}), []);
});

test('a registered replay uses the same phase words as the Home lesson button', () => {
  const id = 'f-ma', lesson = lessons[id];
  const story = lesson.chapters[1].from;
  const cases = [
    [lesson.story.findIndex(screen => screen.id === story), 'Chapter 2 of 3'],
    [lesson.story.length, 'Skill check'],
    [lesson.story.length + 2, 'Skill check'],
    [itemsOf(lesson).length - 1, 'Optional challenge'],
  ] as const;
  for (const [index, position] of cases) assert.deepEqual(resumeWork(
    {registeredFinished: new Set([id]), saved: {[id]: {index, finished: false}}},
    {fresh: null, mixed: null}
  ), [{kind: 'lesson', lessonId: id, title: lesson.title, key: 'lesson:' + id, position}]);
});

test('peek never credits or rewrites an interrupted ordinary receipt and does not swallow denied reads', async () => {
  const d = device(done);
  let current = (await d.store.start(request)).active!;
  for (const [index, id] of current.itemIds.entries()) {
    const item = freshItem(id);
    assert.ok(item);
    const screen = item.screen;
    const draft = screen.kind === 'choice' ? {choice:screen.options.find(o=>o.correct)!.id}
      : {value:`${screen.answer.value} ${screen.answer.unit}`};
    current = (await d.store.act(current, {type:'check',draft,correct:true})).active!;
    if (index < current.itemIds.length - 1) current = (await d.store.act(current,{type:'next'})).active!;
  }
  d.failCredit();
  await assert.rejects(() => d.store.act(current,{type:'next'}), /Credit interrupted/);
  const original = d.bytes(), writes = d.writes();
  assert.ok((await d.store.peek()).pendingDay);
  assert.equal((await d.store.peek()).active,null);
  assert.equal(d.bytes(), original);
  assert.equal(d.writes(), writes);
  assert.equal(d.credits(), 0);
  d.failRead();
  await assert.rejects(() => d.store.peek(), /Read denied/);
  assert.equal(d.bytes(), original);
});
