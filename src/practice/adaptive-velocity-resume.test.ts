import { test } from 'node:test';
import { lessons } from '../content/lessons.ts';
import { itemsOf, parseProgress, startState } from '../session/logic.ts';
import assert from 'node:assert/strict';
import {
  velocityAdaptiveEntry as entry, velocityAdaptiveRetry as retry, velocityAdaptiveTransfer as transfer,
} from '../content/motion/adaptive-velocity-cases.ts';
import { hintAdaptiveVelocity, startAdaptiveVelocity, submitAdaptiveVelocity, type VelocityAreaCase } from './adaptive-velocity-policy.ts';
import { ADAPTIVE_VELOCITY_KEY, createAdaptiveVelocityPilotStore, readAdaptiveVelocityResume, writeAdaptiveVelocityResume, type AdaptiveVelocityResume } from './adaptive-velocity-resume.ts';

const cases = { entry, retry, transfer };
const empty = { positive: '', negative: '', net: '' };
const answers = (c: VelocityAreaCase) => ({ positive: String(c.expected.positive), negative: String(c.expected.negative), net: String(c.expected.net) });
const begin = (): AdaptiveVelocityResume => ({
  step: 'intro', checkpoint: startAdaptiveVelocity(entry), entryDraft: empty, followupDraft: empty,
});
const roundTrip = (s: AdaptiveVelocityResume) => readAdaptiveVelocityResume(writeAdaptiveVelocityResume(s), cases);
const offer = (): AdaptiveVelocityResume => ({
  ...begin(), step: 'offer', checkpoint: submitAdaptiveVelocity(startAdaptiveVelocity(entry), entry, answers(entry)).state, entryDraft: answers(entry),
});
const supported = (): AdaptiveVelocityResume => {
  const draft = { ...answers(entry), negative: String(Math.abs(entry.expected.negative)) };
  return { ...begin(), step: 'support', checkpoint: submitAdaptiveVelocity(startAdaptiveVelocity(entry), entry, draft).state, entryDraft: draft };
};

test('isolated store and intro only restore a pristine unstarted checkpoint', () => {
  assert.equal(ADAPTIVE_VELOCITY_KEY, 'progress/pilot/velocity-adaptive/v1');
  const intro = begin();
  assert.deepEqual(roundTrip(intro), intro);
  assert.equal(roundTrip({ ...intro, entryDraft: { ...empty, net: '-' } }), null);
  assert.equal(roundTrip({ ...intro, checkpoint: hintAdaptiveVelocity(intro.checkpoint) }), null);
});

test('half-entered numbers and the spent hint survive reload without promoting to a shortcut', () => {
  const s: AdaptiveVelocityResume = {
    ...begin(), step: 'entry', checkpoint: hintAdaptiveVelocity(begin().checkpoint),
    entryDraft: { positive: '4,0', negative: '−', net: '' },
  };
  const restored = roundTrip(s);
  assert.deepEqual(restored, s);
  const completed = submitAdaptiveVelocity(restored!.checkpoint, entry, answers(entry)).state;
  assert.equal(completed.checkpoint, 'support');
  assert.equal(completed.reason, 'hint');
  assert.deepEqual(roundTrip({ ...s, step: 'support', checkpoint: completed, entryDraft: answers(entry) })?.checkpoint, completed);
});

test('a submitted wrong attempt resumes its support screen, not an unspent entry', () => {
  const s = supported();
  const after = roundTrip(s);
  assert.deepEqual(after, s);
  assert.equal(after?.checkpoint.reason, 'negative');
  assert.deepEqual(submitAdaptiveVelocity(after!.checkpoint, entry, answers(entry)).state, after?.checkpoint);
  assert.equal(roundTrip({ ...s, step: 'entry' }), null);
  assert.equal(roundTrip({ ...s, step: 'offer' }), null);
});

test('the harder route requires validated, independent entry evidence and resumes the exact step', () => {
  const passed = offer();
  assert.deepEqual(roundTrip(passed), passed);
  const d = answers(transfer);
  const harder: AdaptiveVelocityResume = { ...passed, step: 'transfer', followup: startAdaptiveVelocity(transfer), followupDraft: d };
  assert.deepEqual(roundTrip(harder), harder);
  assert.equal(roundTrip({ ...harder, step: 'transfer-result' }), null);
  assert.equal(roundTrip({ ...harder, entryDraft: empty }), null);
  assert.equal(roundTrip({ ...harder, checkpoint: { ...passed.checkpoint, hintUsed: true } }), null);
  assert.equal(roundTrip({ ...harder, ...supported(), step: 'transfer', followupDraft: d }), null);

  const graded: AdaptiveVelocityResume = {
    ...harder, step: 'transfer-result', followup: submitAdaptiveVelocity(harder.followup!, transfer, d).state,
  };
  assert.deepEqual(roundTrip(graded), graded);
  assert.equal(roundTrip({ ...graded, step: 'transfer' }), null);
});

test('fresh retry has its own draft and attempt, and never upgrades the supported entry', () => {
  const s = supported();
  const prepared: AdaptiveVelocityResume = {
    ...s, step: 'retry', followup: startAdaptiveVelocity(retry), followupDraft: { positive: '5', negative: '-4', net: '' },
  };
  assert.deepEqual(roundTrip(prepared), prepared);
  const finished: AdaptiveVelocityResume = {
    ...prepared, step: 'retry-result', followupDraft: answers(retry),
    followup: submitAdaptiveVelocity(prepared.followup!, retry, answers(retry)).state,
  };
  assert.deepEqual(roundTrip(finished), finished);
  assert.equal(roundTrip(finished)?.checkpoint.checkpoint, 'support');
  assert.equal(roundTrip(finished)?.followup?.checkpoint, 'ready');
  assert.equal(roundTrip({ ...finished, step: 'transfer-result' }), null);
  const voluntary: AdaptiveVelocityResume = { ...offer(), step: 'support' };
  assert.deepEqual(roundTrip(voluntary), voluntary);
});

test('invalid envelopes, phases, strings and old cases fail closed', () => {
  const s = offer();
  const stored = JSON.parse(writeAdaptiveVelocityResume(s));
  for (const raw of [null, '{}', '[1,2]', 'xxx', JSON.stringify({ ...stored, v: 0 }),
    JSON.stringify({ ...stored, step: 'finished' }),
    JSON.stringify({ ...stored, checkpoint: { ...s.checkpoint, reason: 'net' } }),
    JSON.stringify({ ...stored, entryDraft: { ...empty, positive: 4 } }),
    JSON.stringify({ ...stored, followupDraft: { ...empty, positive: ' '.repeat(19) } }),
    JSON.stringify({ ...stored, followup: startAdaptiveVelocity(transfer) }),
  ]) assert.equal(readAdaptiveVelocityResume(raw, cases), null);
  assert.equal(readAdaptiveVelocityResume(writeAdaptiveVelocityResume(s), { ...cases, entry: { ...entry, id: 'new-entry' } }), null);
  const assigned: AdaptiveVelocityResume = { ...s, step: 'transfer', followup: startAdaptiveVelocity(transfer) };
  assert.equal(readAdaptiveVelocityResume(writeAdaptiveVelocityResume(assigned), { ...cases, transfer: { ...transfer, id: 'new-transfer' } }), null);
});

test('abandoning an outdated pilot only reads its own key and leaves the active lesson byte-for-byte intact', async () => {
  const lesson = lessons['velocity-graph'];
  const lessonKey = 'progress/v2/velocity-graph';
  const original = JSON.stringify({ v: 2, lessonId: lesson.id, revision: lesson.progressRevision,
    state: { ...startState, index: 1 }, updatedAt: 123 }, null, 2);
  const bytes = new Map([
    [lessonKey, original],
    [ADAPTIVE_VELOCITY_KEY, '{"v":0,"step":"transfer-result"}'],
    ['finished/v1', '["average-speed"]'],
    ['streak/v1', '{ "days": ["2026-12-05"] }'],
  ]);
  const before = [...bytes];
  const touches: Array<[string, string]> = [];
  const store = createAdaptiveVelocityPilotStore({
    async getItem(key) { touches.push(['get', key]); return bytes.get(key) ?? null; },
    async setItem(key, value) { touches.push(['set', key]); bytes.set(key, value); },
  });
  assert.equal(readAdaptiveVelocityResume(await store.loadRaw(), cases), null);
  assert.deepEqual(touches, [['get', ADAPTIVE_VELOCITY_KEY]]);
  assert.deepEqual([...bytes], before);
  const saved = parseProgress(bytes.get(lessonKey) ?? null, lesson);
  const item = itemsOf(lesson)[saved!.state.index];
  assert.ok(item.kind === 'screen' && item.screen.id === 'brake-slope');
});

test('one-key writes stay ordered; a failed write cannot poison a later pilot save', async () => {
  const touches: string[] = [];
  let release!: () => void;
  const hold = new Promise<void>(resolve => { release = resolve; });
  let raw: string | null = null;
  const store = createAdaptiveVelocityPilotStore({
    async getItem(key) { assert.equal(key, ADAPTIVE_VELOCITY_KEY); touches.push('load'); return raw; },
    async setItem(key, next) {
      assert.equal(key, ADAPTIVE_VELOCITY_KEY);
      touches.push(next);
      if (next === 'draft') await hold;
      if (next === 'failed') throw new Error('test write failure');
      raw = next;
    },
  });
  const first = store.saveRaw('draft');
  const failed = store.saveRaw('failed');
  const last = store.saveRaw('hint/result');
  const read = store.loadRaw();
  await Promise.resolve();
  assert.deepEqual(touches, ['draft']);
  release();
  assert.deepEqual(await Promise.all([first, failed, last, read]), [true, false, true, 'hint/result']);
  assert.deepEqual(touches, ['draft', 'failed', 'hint/result', 'load']);
});

test('a failed read is not a confirmed empty pilot record', async () => {
  const store = createAdaptiveVelocityPilotStore({
    async getItem() { throw new Error('test read failure'); },
    async setItem() { assert.fail('loading must not overwrite progress'); },
  });
  await assert.rejects(store.loadRaw(), /test read failure/);
});
