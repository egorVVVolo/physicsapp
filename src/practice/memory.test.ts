import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import type { ChoiceScreen, Question } from '../content/types.ts';
import { addDays } from '../session/streak.ts';
import { bankOf, type Item } from './bank.ts';
import {
  DUE_PILE,
  SECURE_S,
  answer,
  dueDay,
  dueItems,
  emptyMemory,
  fromQueue,
  isDue,
  mistakeOfPick,
  mistakesOf,
  nextStep,
  parseMemory,
  pickReview,
  pickWeighted,
  recall,
  recordAnswers,
  slipsOfPractice,
  slipsOfRun,
  topicState,
  weakSpots,
  type Card,
  type Memory,
  type NextInput,
} from './memory.ts';
import { dueEntries, type Queue } from './review.ts';

const T = '2026-12-01';
const card = (s: number, seen: string, last: Card['last'] = 'independent', n = 2): Card => ({ s, d: 5, seen, n, lapses: 0, last });

/** A made-up choice question with tagged wrong options. */
function q(lessonId: string, id: string, mistakes: string[]): Item {
  const screen: ChoiceScreen = {
    id,
    kind: 'choice',
    prompt: 'Which?',
    options: [{ id: 'r', label: 'right', correct: true }, ...mistakes.map((m, i) => ({ id: `w${i}`, label: 'wrong', hint: 'no', mistake: m }))],
    why: 'because',
  } as unknown as ChoiceScreen;
  return { key: `${lessonId}/${id}`, lessonId, screen: screen as Question };
}

test('recall: 1 on the day, 0.9 after S days, due below 0.85', () => {
  const c = card(10, T);
  assert.equal(recall(c, T), 1);
  assert.ok(Math.abs(recall(c, addDays(T, 10)) - 0.9) < 1e-9);
  assert.equal(isDue(c, addDays(T, 15)), false);
  assert.equal(isDue(c, addDays(T, 16)), true);
  assert.equal(dueDay(c), addDays(T, 16));
  assert.equal(isDue(card(3, T), dueDay(card(3, T))), true);
});

test('a first answer sets S from the outcome: on your own 3 days, with help 1, shown under a day', () => {
  assert.deepEqual(answer(undefined, 'independent', T), { s: 3, d: 4, seen: T, n: 1, lapses: 0, last: 'independent' });
  assert.equal(answer(undefined, 'assisted', T).s, 1);
  assert.equal(answer(undefined, 'revealed', T).s, 0.5);
});

test('S grows when right on your own, more when recalled late and when the question is easy', () => {
  const c = card(4, T);
  const sameDay = answer(c, 'independent', T);
  const onTime = answer(c, 'independent', dueDay(c));
  const late = answer(c, 'independent', addDays(T, 20));
  assert.ok(sameDay.s > 4 && sameDay.s < 6, `same day ${sameDay.s}`);
  assert.ok(onTime.s > sameDay.s, `on time ${onTime.s}`);
  assert.ok(late.s > onTime.s, `late ${late.s}`);
  const hard = answer({ ...c, d: 9 }, 'independent', dueDay(c));
  assert.ok(hard.s < onTime.s);
  assert.ok(onTime.d < c.d);
  // Three reviews, each on its due day: a fresh question becomes secure.
  let x = answer(undefined, 'independent', T);
  for (let i = 0; i < 2; i++) x = answer(x, 'independent', dueDay(x));
  assert.ok(x.s >= SECURE_S, `after two reviews S = ${x.s}`);
  assert.equal(x.n, 3);
});

test('with help S grows a little; a shown answer drops it back and counts a lapse', () => {
  const c = card(20, T);
  const helped = answer(c, 'assisted', addDays(T, 30));
  assert.ok(helped.s > 20 && helped.s <= 24);
  assert.ok(helped.d > c.d);
  const shown = answer(c, 'revealed', addDays(T, 30));
  assert.ok(shown.s <= 1);
  assert.equal(shown.lapses, 1);
  assert.equal(isDue(shown, addDays(T, 31)), true);
});

test('topics: not started, learning, secure, fading', () => {
  const keys = ['a/1', 'a/2'];
  const m = (cards: Record<string, Card>): Memory => ({ v: 1, cards, slips: [] });
  assert.equal(topicState(emptyMemory(), keys, false, T), 'not-started');
  assert.equal(topicState(emptyMemory(), keys, true, T), 'learning');
  assert.equal(topicState(m({ 'a/1': card(10, T) }), keys, true, T), 'learning', 'one question not met yet');
  assert.equal(topicState(m({ 'a/1': card(10, T), 'a/2': card(3, T) }), keys, true, T), 'learning', 'one question not known for a week');
  const both = m({ 'a/1': card(10, T), 'a/2': card(12, T) });
  assert.equal(topicState(both, keys, true, addDays(T, 5)), 'secure');
  assert.equal(topicState(both, keys, true, addDays(T, 30)), 'fading');
});

test('mistake ids: found on the wrong answers, not on the figure; a run gives its slips', () => {
  const it = q('f-ma', 's1', ['F-MASS-WEIGHT', 'K-SIGN-CONV']);
  assert.deepEqual(mistakesOf(it.screen), ['F-MASS-WEIGHT', 'K-SIGN-CONV']);
  assert.equal(mistakeOfPick(it.screen, 'w1'), 'K-SIGN-CONV');
  assert.equal(mistakeOfPick(it.screen, 'r'), undefined);
  const lesson = { ...lessons['f-ma'], story: [it.screen], skillCheck: [] };
  assert.deepEqual(slipsOfRun(lesson, { s1: ['w0', 'r'], nope: ['w0'] }, T), [{ mistake: 'F-MASS-WEIGHT', key: 'f-ma/s1', day: T }]);
});

test('weak spots: the same mistake in two lessons, cleared by two right answers after the last slip', () => {
  const bank = [q('f-ma', 'a', ['F-MASS-WEIGHT']), q('momentum', 'b', ['F-MASS-WEIGHT']), q('balance', 'c', ['F-MASS-WEIGHT']), q('balance', 'd', ['E-HALF'])];
  const slip = (key: string, day = T) => ({ mistake: 'F-MASS-WEIGHT', key, day });
  const one: Memory = { v: 1, cards: {}, slips: [slip('f-ma/a'), slip('f-ma/x')] };
  assert.deepEqual(weakSpots(one, bank), [], 'twice in one lesson is not yet a pattern');
  const two: Memory = { v: 1, cards: {}, slips: [slip('f-ma/a'), slip('momentum/b')] };
  assert.deepEqual(weakSpots(two, bank), [{ mistake: 'F-MASS-WEIGHT', lessons: 2, times: 2 }]);
  const later = addDays(T, 2);
  const oneRight = { ...two, cards: { 'balance/c': card(3, later) } };
  assert.equal(weakSpots(oneRight, bank).length, 1);
  const twoRight = { ...two, cards: { 'balance/c': card(3, later), 'f-ma/a': card(3, later) } };
  assert.deepEqual(weakSpots(twoRight, bank), []);
  const sameDay = { ...two, cards: { 'balance/c': card(3, T), 'f-ma/a': card(3, T) } };
  assert.equal(weakSpots(sameDay, bank).length, 1, 'answers on the day of the slip do not clear it');
});

test("today's review: due ones weakest first, a weak-spot question, then new ones; mixed across lessons", () => {
  const bank = bankOf(['f-ma', 'momentum']);
  const cards: Record<string, Card> = {
    [bank[0].key]: card(1, addDays(T, -10)),
    [bank[1].key]: card(2, addDays(T, -4)),
    [bank[2].key]: card(30, T),
  };
  const mem: Memory = { v: 1, cards, slips: [] };
  assert.deepEqual(dueItems(mem, bank, T).map((it) => it.key), [bank[0].key, bank[1].key]);
  const pick = pickReview(mem, bank, T, 5);
  assert.equal(pick.length, 5);
  assert.ok(pick.some((p) => p.key === bank[0].key) && pick.some((p) => p.key === bank[1].key));
  assert.ok(!pick.some((p) => p.key === bank[2].key), 'a fresh secure card is not asked again');
  for (let i = 1; i < pick.length; i++) if (pick[i].lessonId === pick[i - 1].lessonId) assert.ok(pick.slice(i).every((p) => p.lessonId === pick[i].lessonId));

  const tagged = [q('f-ma', 'a', ['F-MASS-WEIGHT']), q('momentum', 'b', ['F-MASS-WEIGHT']), q('balance', 'c', ['F-MASS-WEIGHT'])];
  const weak: Memory = { v: 1, cards, slips: [{ mistake: 'F-MASS-WEIGHT', key: 'f-ma/a', day: T }, { mistake: 'F-MASS-WEIGHT', key: 'momentum/b', day: T }] };
  const withSpot = pickReview(weak, [...bank, ...tagged], T, 3);
  assert.ok(withSpot.some((p) => tagged.some((t) => t.key === p.key)), 'the weak spot gets a question');

  const weighted = pickWeighted(mem, bank, T, 4);
  assert.ok(!weighted.some((p) => p.key === bank[2].key), 'the best-known question is left out');
});

test('nextStep: every branch, with its reason', () => {
  const bank = bankOf(['vectors-signs']);
  const base: NextInput = { mem: emptyMemory(), bank, topics: [], nextLesson: 'motion-graphs' };
  const old = addDays(T, -60);

  // Fading topic with something due → review.
  const fadingMem: Memory = { v: 1, cards: { [bank[0].key]: card(10, old) }, slips: [] };
  const fading = nextStep({ ...base, mem: fadingMem, topics: [{ name: 'Scalars and vectors', state: 'fading' }, { name: 'X', state: 'secure' }] }, T);
  assert.equal(fading.kind, 'review');
  assert.equal(fading.reason, 'Scalars and vectors is fading.');
  const two = nextStep({ ...base, mem: fadingMem, topics: [{ name: 'A', state: 'fading' }, { name: 'B', state: 'fading' }] }, T);
  assert.equal(two.reason, '2 topics are fading.');

  // A pile of due questions → review even without a fading topic.
  const pile: Memory = { v: 1, cards: Object.fromEntries(Array.from({ length: DUE_PILE }, (_, i) => [`x/${i}`, card(1, old)])), slips: [] };
  const many = bankOf(['f-ma', 'momentum', 'collisions']);
  const pileMem: Memory = { v: 1, cards: Object.fromEntries(many.slice(0, DUE_PILE).map((it) => [it.key, card(1, old)])), slips: [] };
  assert.equal(nextStep({ ...base, bank: many, mem: pileMem }, T).kind, 'review');
  assert.equal(nextStep({ ...base, mem: pile }, T).kind, 'start', 'cards outside the bank do not count');

  // A lesson begun → continue.
  assert.deepEqual(nextStep({ ...base, inProgress: 'suvat' }, T), { kind: 'continue', lessonId: 'suvat', reason: 'Pick up where you left off.' });

  // A mistake in two lessons → practise it.
  const tagged = [q('f-ma', 'a', ['F-MASS-WEIGHT']), q('momentum', 'b', ['F-MASS-WEIGHT'])];
  const slips = [{ mistake: 'F-MASS-WEIGHT', key: 'f-ma/a', day: T }, { mistake: 'F-MASS-WEIGHT', key: 'momentum/b', day: T }];
  const weak = nextStep({ ...base, bank: [...bank, ...tagged], mem: { v: 1, cards: {}, slips } }, T);
  assert.equal(weak.kind, 'practise');
  assert.equal(weak.reason, 'You mixed up mass and weight twice, in 2 lessons.');

  // Three questions of the last lesson needed help → practise them; once practised, move on.
  const shaky: Memory = { v: 1, cards: Object.fromEntries(bank.slice(0, 3).map((it) => [it.key, { ...card(1, T, 'assisted'), n: 1 }])), slips: [] };
  const help = nextStep({ ...base, mem: shaky, lastLesson: 'vectors-signs' }, T);
  assert.equal(help.kind, 'practise');
  assert.equal(help.reason, 'You needed help on 3 questions in Which way is positive?');
  const practised: Memory = { ...shaky, cards: Object.fromEntries(Object.entries(shaky.cards).map(([k, c]) => [k, answer(c, 'independent', T)])) };
  assert.equal(nextStep({ ...base, mem: practised, lastLesson: 'vectors-signs' }, T).kind, 'start');

  // Otherwise the next lesson.
  assert.deepEqual(nextStep(base, T), { kind: 'start', lessonId: 'motion-graphs', reason: 'Next: Reading motion graphs.' });

  // The course done: whatever is due, then rest.
  const end = { ...base, nextLesson: undefined };
  const oneDue: Memory = { v: 1, cards: { [bank[0].key]: card(1, old) }, slips: [] };
  assert.deepEqual([nextStep({ ...end, mem: oneDue }, T).kind, nextStep({ ...end, mem: oneDue }, T).reason], ['review', '1 question is due.']);
  const fresh: Memory = { v: 1, cards: { [bank[0].key]: card(3, T) }, slips: [] };
  assert.deepEqual(nextStep({ ...end, mem: fresh }, T), { kind: 'rest', reason: 'All caught up. Next review in 5 days.' });
  assert.deepEqual(nextStep(end, T), { kind: 'rest', reason: 'All caught up.' });
});

test('the old queue carries over: every question due on the same day as before', () => {
  const queue: Queue = {
    'a/1': { key: 'a/1', box: 0, due: '2026-12-02', last: 'assisted' },
    'a/2': { key: 'a/2', box: 2, due: '2026-12-04', last: 'independent' },
    'a/3': { key: 'a/3', box: 4, due: '2026-12-20', last: 'independent' },
  };
  const mem = fromQueue(queue);
  assert.equal(Object.keys(mem.cards).length, 3);
  for (const day of ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-19', '2026-12-20']) {
    const before = dueEntries(queue, day).map((e) => e.key);
    const after = Object.entries(mem.cards).filter(([, c]) => isDue(c, day)).map(([k]) => k).sort();
    assert.deepEqual(after, before.sort(), day);
  }
  assert.equal(mem.cards['a/1'].last, 'assisted');
});

test('saved memory is read back card by card; nothing saved means the old queue', () => {
  const mem = recordAnswers(emptyMemory(), [{ key: 'a/1', outcome: 'independent' }], [{ mistake: 'E-HALF', key: 'a/2', day: T }], T);
  assert.deepEqual(parseMemory(JSON.stringify(mem), {}), mem);
  const queue: Queue = { 'b/1': { key: 'b/1', box: 1, due: T, last: 'independent' } };
  assert.deepEqual(Object.keys(parseMemory(null, queue).cards), ['b/1']);
  assert.deepEqual(Object.keys(parseMemory('{oops', queue).cards), ['b/1']);
  const broken = JSON.stringify({ v: 1, cards: { 'a/1': mem.cards['a/1'], 'a/9': { s: 'x' } }, slips: [{ mistake: 1 }] });
  assert.deepEqual(parseMemory(broken, {}), { v: 1, cards: { 'a/1': mem.cards['a/1'] }, slips: [] });
});

test('the course fed in: point states from every lesson of the point; the lesson in progress and the last one', async () => {
  const { pointState, nextInputOf } = await import('./next.ts');
  const none = { mem: emptyMemory(), finished: new Set<string>(), started: new Set<string>() };
  // point 13 is taught only in "momentum"
  assert.equal(pointState(13, none, T), 'not-started');
  assert.equal(pointState(13, { ...none, started: new Set(['momentum']) }, T), 'learning');
  const keys = bankOf(['momentum']).map((it) => it.key);
  const known: Memory = { v: 1, cards: Object.fromEntries(keys.map((k) => [k, card(10, T)])), slips: [] };
  const done = { mem: known, finished: new Set(['momentum']), started: new Set<string>() };
  assert.equal(pointState(13, done, addDays(T, 3)), 'secure');
  assert.equal(pointState(13, done, addDays(T, 40)), 'fading');

  const run = (at: number) => ({ at, ms: 0, outcomes: {}, wrong: {}, prediction: null, feel: null, marks: {} });
  const x = nextInputOf({ mem: emptyMemory(), finished: new Set(['average-speed', 'distance-direction']), started: new Set(['position-graph', 'average-speed']), lastRuns: { 'average-speed': run(2), 'distance-direction': run(1) } }, T);
  assert.equal(x.inProgress, 'position-graph', 'a replay of a finished lesson is not "in progress"');
  assert.equal(x.lastLesson, 'average-speed');
  assert.equal(x.nextLesson, 'position-graph');
  assert.equal(x.topics.length, 32);
  assert.equal(x.bank.length, bankOf(['average-speed', 'distance-direction']).length);
});

test('a malformed slip date cannot take down Review or turn a valid sibling into a blank history', () => {
  const valid = { mistake: 'E-HALF', key: 'lesson-b/2', day: T };
  const sibling = card(3, T);
  for (const day of [[T], '2026-02-29', '2026-13-01', 123, null]) {
    const raw = JSON.stringify({ v: 1, cards: { 'lesson-c/3': sibling }, slips: [
      { mistake: 'E-HALF', key: 'lesson-a/1', day }, valid,
    ] });
    const parsed = parseMemory(raw, {});
    assert.doesNotThrow(() => pickReview(parsed, [], T));
    assert.deepEqual(parsed, { v: 1, cards: { 'lesson-c/3': sibling }, slips: [valid] });
  }
});

test('one broken Leitner entry cannot create an invalid review date or discard its neighbours', () => {
  const valid = { key: 'a/1', box: 2, due: T, last: 'assisted' } as const;
  const expected = fromQueue({ 'a/1': valid });
  for (const invalid of [{ box: 99 }, { box: 0.1 }, { due: 'soon' }, { due: '2026-11-31' }, { last: 'missing' }]) {
    const queue = { 'a/1': valid, 'a/2': { ...valid, key: 'a/2', ...invalid } } as unknown as Queue;
    assert.deepEqual(fromQueue(queue), expected);
  }
  assert.deepEqual(fromQueue({ 'a/1': { ...valid, key: undefined } } as unknown as Queue), expected);
});

test('the rest date uses only cards in the playable bank, even when archived cards are due sooner', () => {
  const bank = [q('active', 'a', [])];
  const mem: Memory = { v: 1, cards: { 'active/a': card(3, T), 'retired/b': card(0.5, T) }, slips: [] };
  assert.deepEqual(nextStep({ mem, bank, topics: [] }, T), { kind: 'rest', reason: 'All caught up. Next review in 5 days.' });
  assert.deepEqual(nextStep({ mem, bank: [], topics: [] }, T), { kind: 'rest', reason: 'All caught up.' });
});

test('older cards with missing or malformed lapse counts keep the rest of their history', () => {
  const valid = { ...card(4, T), lapses: 1 };
  for (const lapses of [undefined, null, '2', -1, 0.5]) {
    const raw = JSON.stringify({ v: 1, cards: { 'a/1': { ...valid, lapses }, 'b/2': valid }, slips: [] });
    const parsed = parseMemory(raw, {});
    assert.deepEqual(parsed.cards['a/1'], { ...valid, lapses: 0 });
    assert.deepEqual(parsed.cards['b/2'], valid);
    const next = answer(parsed.cards['a/1'], 'revealed', addDays(T, 2));
    assert.equal(next.lapses, 1);
    assert.equal(next.n, valid.n + 1);
  }
});

test('one question counts each misconception once, including a revealed equation and a later substitution', () => {
  const normal = bankOf(['free-body']).find(q => q.key === 'free-body/normal')!;
  const slip = (mistake: string) => ({ mistake, key: normal.key, day: T });
  assert.deepEqual(slipsOfPractice([normal], { [normal.key]: ['plus', 'vertical'] }, T),
    [slip('F-N-EQUALS-W'), slip('X-TRIG')]);
  // Both "cos" and the 60° chip signal the same trigonometry error.
  assert.deepEqual(slipsOfPractice([normal], { [normal.key]: ['cos', 'vertical', 'vertical'] }, T), [slip('X-TRIG')]);
});
