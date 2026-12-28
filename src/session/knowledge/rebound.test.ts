import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createReboundStore, replay, tasks } from './rebound.ts';
import { projectSkills, week } from './model.ts';
import { bank } from './bank.ts';
import type { Run } from '../logic.ts';

const id = 'rebound.a';
const run: Run = { at: 1, ms: 40, prediction: null, feel: null, wrong: { [id]: ['plus'] },
  outcomes: { [id]: 'assisted' }, marks: { [id]: [1, 2] } };

function device() {
  let data: string | null = null;
  let latest: Run | undefined = run;
  const store = () => createReboundStore({
    getItem: async () => data, setItem: async (_, value) => { data = value; },
  }, task => task(), async () => latest);
  return { store, setRun: (r?: Run) => { latest = r; }, damage: () => { data = '{'; } };
}

test('eligible without diagnostics, missing or independent marks do not trigger recovery', async () => {
  const d = device();
  assert.equal((await d.store().load(2))?.topic, 'sign');
  d.setRun({ ...run, wrong: { [id]: ['grams'] } });
  assert.equal((await d.store().load(2))?.topic, 'mass');
  d.setRun({ ...run, wrong: {} });
  assert.equal((await d.store().load(2))?.topic, undefined);
  d.setRun({ ...run, marks: {} });
  assert.equal(await d.store().load(2), null);
  d.setRun({ ...run, outcomes: { [id]: 'independent' }, marks: { [id]: [2,2] }, wrong: {} });
  assert.equal(await d.store().load(2), null);
  d.setRun();
  assert.equal(await d.store().load(2), null);
});

test('restart, duplicate check, delayed inverse problem, exhausted bank and reset', async () => {
  const d = device();
  const first = (await d.store().load(1))!;
  const started = await d.store().act(first.log, { at: 2, action: 'start' });
  assert.deepEqual(await d.store().load(3), started);
  const event = { at: 4, action: 1 };
  const answered = await d.store().act(started.log, event);
  await assert.rejects(d.store().act(started.log, event));
  assert.equal(answered.rows[0].result, 'solo');
  assert.equal(answered.rows[0].family, bank.find(p => p[3] === -10 && p[0] === 'change')?.[1]);
  assert.equal(projectSkills([...answered.rows, ...answered.rows], 4).profiles.change.evidence.length, 1);
  assert.deepEqual(await d.store().load(5), answered);
  await assert.rejects(d.store().act(answered.log, { at: week + 3, action: 'start' }));
  const later = await d.store().act(answered.log, { at: week + 4, action: 'start' });
  const done = await d.store().act(later.log, { at: week + 5, action: 2 });
  assert.equal(done.phase, 'done');
  assert.deepEqual(done.rows.map(r => r.result), ['solo', 'solo']);
  await assert.rejects(d.store().act(done.log, { at: 3 * week, action: 'start' }));
  assert.deepEqual(run.marks[id], [1, 2]);
  d.setRun();
  await assert.rejects(d.store().act(done.log, { at: 3 * week, action: 'start' }));
  assert.equal(await d.store().load(3 * week), null);
});

test('optional review, hint, reserve and sign, units or subtraction feedback stay distinct', () => {
  const play = (...actions: Parameters<typeof replay>[0]['events'][number]['action'][]) =>
    replay({ source: 0, events: actions.map((action, at) => ({ action, at })) }, 50);
  assert.match(play('difference').explanation, /zero/);
  assert.match(play('mass').explanation, /1000/);
  assert.match(play('sign').explanation, /negative|−0.6/);
  assert.match(play('start', 0).explanation, /right/);
  assert.match(play('start', 2).explanation, /kilogram/);
  assert.equal(play('start', 3).rows[0].result, 'miss');
  const reserve = play('sign', 'start', 'hint', 1, 'start', 0);
  assert.deepEqual(reserve.rows.map(r => r.result), ['assisted', 'solo']);
  assert.equal(projectSkills(reserve.rows, 50).profiles.change.families, 0);
  assert.deepEqual([tasks[0].answers[1], tasks[1].answers[0], tasks[2].answers[2]], [-1 - 3, 1 - (-2), -4 + 6 / 2]);
});

test('unreadable history and impossible actions never become a blank attempt', async () => {
  const d = device();
  d.damage();
  await assert.rejects(d.store().load(4));
  assert.throws(() => replay({ source: 1, events: [{ at: 2, action: 1 }] }, 3));
});

test('a failed write cannot turn a hint into a solo answer or replace the last saved step', async () => {
  let saved: string | null = null;
  let offline = false;
  const store = createReboundStore({
    getItem: async () => saved,
    setItem: async (_, value) => {
      if (offline) throw Error('No space');
      saved = value;
    },
  }, task => task(), async () => run);
  const offer = (await store.load(1))!;
  const question = await store.act(offer.log, { at: 2, action: 'start' });
  const hint = await store.act(question.log, { at: 3, action: 'hint' });
  offline = true;
  await assert.rejects(store.act(hint.log, { at: 4, action: 1 }));
  assert.deepEqual(await store.load(5), hint);
  offline = false;
  assert.equal((await store.act(hint.log, { at: 6, action: 1 })).rows[0].result, 'assisted');
});
