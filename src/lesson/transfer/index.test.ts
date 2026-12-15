import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../../content/lessons.ts';
import { questionIds } from '../../content/types.ts';
import { checkForPart, quickCheckById, quickChecks } from '../../me/quickChecks.ts';
import { entriesOf } from '../../session/breakdown.ts';
import { startState, type LessonState, type Outcome } from '../../session/logic.ts';
import { readyRefs } from '../../session/progress.ts';
import { checkForLessonPart, exampleById, lessonCheck } from './index.ts';
import { motionChecks } from './motion.ts';
import { postMotionChecks } from './post-motion.ts';

const variants = [...motionChecks, ...postMotionChecks];
const active = new Map(readyRefs.flatMap(({ r }) => entriesOf(lessons[r.id])
  .filter(entry => entry.phase === 'check').map(entry => [r.id + '/' + entry.id, entry.prompt] as const)));
const normalized = (s: string) => s.normalize('NFKC').toLowerCase().trim().replace(/\s+/g, ' ');

const stateOf = (outcomes: LessonState['outcomes'], marks?: LessonState['marks']): LessonState =>
  ({ ...startState, finished: true, outcomes, ...(marks && { marks }) });

test('all 132 final parts resolve to a valid exact new or existing example', () => {
  const sources = variants.flatMap(check => check.sources);
  assert.equal(variants.length, 63);
  assert.equal(new Set(sources).size, sources.length, 'only one new check can retarget each exact key');
  assert.equal(sources.length, 69);
  assert.ok(sources.every(key => active.has(key)), 'new sources must be live final parts');
  assert.equal(active.size, 132);
  for (const [partKey, prompt] of active) {
    const example = checkForLessonPart(partKey);
    assert.ok(example, partKey);
    assert.ok(example.sources.includes(partKey), partKey);
    assert.equal(exampleById(example.id), example, partKey);
    assert.notEqual(normalized(example.prompt), normalized(prompt), 'transfer must not repeat the original prompt: ' + partKey);
    const [lessonId, part] = partKey.split('/');
    const l = lessons[lessonId];
    for (const outcome of ['assisted', 'revealed'] as Outcome[]) {
      const reading = Object.freeze(stateOf(Object.freeze({ [part]: outcome })));
      assert.equal(lessonCheck(l, reading), example, partKey);
    }
  }
  assert.equal(checkForLessonPart('velocity-graph/greenhouse-cart'), undefined);
  assert.equal(checkForLessonPart('not-a-lesson/encoder'), undefined);
});

test('public examples have unique valid slugs, different choices and no repeated prompt', () => {
  const all = [...quickChecks, ...variants];
  assert.equal(new Set(all.map(ex => ex.id)).size, all.length);
  assert.equal(new Set(all.map(ex => normalized(ex.prompt))).size, all.length);
  for (const example of all) {
    assert.match(example.id, /^[a-z0-9][a-z0-9-]{0,63}$/);
    assert.equal(exampleById(example.id), example);
    assert.equal(example.options.length, 3, example.id);
    assert.equal(new Set(example.options.map(normalized)).size, 3, example.id);
    const answer = example.options[example.correct];
    assert.ok(answer && example.hint && example.why && example.action, example.id);
    assert.notEqual(normalized(example.hint), normalized(answer), 'the hint cannot simply give the answer: ' + example.id);
    assert.notEqual(normalized(example.prompt), normalized(answer), example.id);
  }
  for (const id of [null, undefined, 0, ['gradient'], { id: 'gradient' }, 'Gradient', ' gradient', 'gradient/', '__proto__', 'x'.repeat(65), 'unissued-lesson-test']) {
    assert.equal(exampleById(id), undefined, String(id));
  }
});

test('Me and legacy public links keep the old objects even when a lesson has a sharper transfer', () => {
  for (const example of quickChecks) {
    assert.equal(exampleById(example.id), quickCheckById(example.id));
    for (const key of example.sources) {
      assert.equal(checkForPart(key), example);
      assert.equal(checkForLessonPart(key), variants.find(ex => ex.sources.includes(key)) ?? example);
    }
  }
  const key = 'velocity-graph/greenhouse-cart.gradient';
  assert.equal(checkForPart(key)?.id, 'gradient');
  assert.equal(checkForLessonPart('average-speed/photo-speed-si')?.id, 'five-photos');
  assert.equal(exampleById('gradient')?.id, 'gradient');
});

test('rank real reveals, then recorded assistance, then old explicit non-full marks in authored order', () => {
  const l = lessons['velocity-graph'];
  const a = 'hoist-velocity-trace', b = 'carriage-acceleration', c = 'greenhouse-cart.gradient', d = 'greenhouse-cart.displacement';
  const expected = (part: string) => checkForLessonPart(l.id + '/' + part);
  assert.equal(lessonCheck(l, stateOf({ [a]: 'assisted', [c]: 'revealed', [d]: 'revealed' })), expected(c));
  assert.equal(lessonCheck(l, stateOf({ [d]: 'revealed', [c]: 'revealed' })), expected(c), 'storage order does not outrank curriculum order');
  assert.equal(lessonCheck(l, stateOf({ [d]: 'assisted', [b]: 'assisted' }, { [a]: [0, 1] })), expected(b));
  assert.equal(lessonCheck(l, stateOf({}, { [d]: [1, 2], [a]: [0, 1] })), expected(a));
  assert.equal(lessonCheck(l, stateOf({}, { [d]: [1, 2] })), expected(d));
});

test('perfect, unrecorded, retired, story, contradictory and unchecked data never create a transfer', () => {
  const l = lessons['velocity-graph'];
  const a = 'hoist-velocity-trace', c = 'greenhouse-cart.gradient';
  const full = Object.fromEntries(l.skillCheck.flatMap(questionIds).map(id => [id, 'independent' as const]));
  for (const state of [
    stateOf(full), stateOf({}),
    stateOf({ 'greenhouse-cart': 'revealed', 'retired-example': 'assisted' }, { 'greenhouse-cart': [0, 2] }),
    stateOf({ [a]: 'revealed', [c]: 'independent' }, { [a]: [1, 1], [c]: [0, 1] }),
    { ...stateOf({}, { [a]: [1, 1] }), wrong: { [a]: ['wrong-guess'] } },
    { ...stateOf({ [a]: 'revealed' }), finished: false },
    stateOf({ [a]: 'assisted' }, { [a]: [2, 1] }),
    stateOf({ [a]: 'revealed' }, { [a]: [-1, 2] }),
    stateOf({}, { [a]: [0, 0] }),
    stateOf({}, { [a]: [1, 999] }),
    stateOf({ [c]: 'revealed' }, { [c]: [0, 2] }), // this exam part is one mark
  ]) {
    assert.equal(lessonCheck(l, state), undefined, JSON.stringify(state));
  }
  const workout = lessons['motion-workout'];
  assert.equal(lessonCheck(workout, stateOf({ 'cp1-raw-axes': 'revealed' }, { 'cp1-raw-axes': [0, 1] })), undefined);
  const story = l.story.flatMap(questionIds).find(id => !Object.hasOwn(full, id));
  assert.ok(story);
  assert.equal(lessonCheck(l, stateOf({ [story]: 'revealed' })), undefined);
  const legacy = stateOf({}, { 'sled-tangent': [0, 1] });
  const receipt = structuredClone(legacy);
  Object.freeze(legacy.outcomes);
  Object.freeze(legacy.marks!['sled-tangent']);
  Object.freeze(legacy.marks);
  Object.freeze(legacy);
  assert.ok(lessonCheck(lessons['position-graph'], legacy));
  assert.deepEqual(legacy, receipt);
});
