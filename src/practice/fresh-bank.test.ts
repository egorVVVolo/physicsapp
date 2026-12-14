import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { FRESH_COURSE_ID, freshBank, freshItem, freshItems, freshOffer, freshOffers, freshFeedback, freshSkillForLesson, freshSkillForQuestion } from './fresh-bank.ts';
import { freshSources } from '../content/practice/motion/fresh-skills.ts';
import { questionIds } from '../content/types.ts';
import { lessons } from '../content/lessons.ts';
import { accelerationGraphPilot } from '../content/motion/acceleration-graph-pilot.ts';
import { velocityAdaptiveEntry, velocityAdaptiveRetry, velocityAdaptiveTransfer } from '../content/motion/adaptive-velocity-cases.ts';
import { motionTransfer, transferModes } from './motion-transfer.ts';
import { checkMeasurement } from '../session/measurement.ts';
import { emptyMemory, answer } from './memory.ts';
import type { Run } from '../session/logic.ts';

const baseline = { courseId: 'mechanics-materials', registeredFinished: new Set<string>(), seenFamilyIds: [] as string[] };
const complete = new Set(['average-speed', 'velocity-graph', 'constant-acceleration']);
const ordinary = { ...baseline, registeredFinished: complete };
const skills = ['average-speed', 'signed-area', 'braking-signs'] as const;

test('one distinct starter, then 3 × 2 × 3 regular families; selection does not consume stock', () => {
  assert.equal(freshBank.length, 19);
  for (const key of ['familyId', 'canonicalId', 'id'] as const) {
    assert.equal(new Set(freshBank.map(it => it[key])).size, 19);
  }
  const starter = freshItems(baseline);
  assert.equal(starter.length, 1);
  assert.equal(starter[0].starter, true);
  assert.equal(freshOffer({ ...baseline, seenFamilyIds: [starter[0].familyId] }), null);
  assert.deepEqual(freshOffers(ordinary).map(x => x.skillId), skills);
  for (const skillId of skills) {
    const query = { ...ordinary, skillId };
    const pool = freshBank.filter(it => it.skillId === skillId && !it.starter);
    assert.equal(pool.length, 6);
    for (let seen = 0; seen <= 6; seen++) {
      const current = { ...query, seenFamilyIds: pool.slice(0, seen).map(it => it.familyId) };
      assert.deepEqual(freshItems(current), pool.slice(seen, seen + 3));
      assert.equal(freshOffer(current)?.count ?? 0, Math.min(3, 6 - seen));
    }
  }
});

test('registered completion only; old links, retired IDs and a missing prerequisite cannot leak stock', () => {
  assert.equal(FRESH_COURSE_ID, 'mechanics-materials');
  assert.equal(freshOffer({ ...baseline, registeredFinished: new Set(['obsolete', 'vectors-signs']) })?.starter, true);
  assert.equal(freshOffer({ ...baseline, registeredFinished: new Set(['one-clock']) }), null);
  for (const key of ['', '__proto__', 'constructor', 'other', 'average-speed?abc']) {
    assert.equal(freshOffer({ ...ordinary, courseId: key }), null);
    assert.equal(freshOffer({ ...ordinary, lessonId: key }), null);
    assert.equal(freshOffer({ ...ordinary, skillId: key }), null);
    assert.equal(freshItem(key), undefined);
  }
  assert.equal(freshOffer({ ...baseline, skillId: 'signed-area' }), null);
  assert.equal(freshOffer({ ...baseline, lessonId: 'average-speed', skillId: 'average-speed' }), null);
  const fromWorkout = { ...baseline, lessonId: 'motion-workout', skillId: 'signed-area' };
  assert.equal(freshOffer({ ...fromWorkout, registeredFinished: new Set(['motion-workout']) }), null);
  assert.equal(freshOffer({ ...fromWorkout, registeredFinished: new Set(['motion-workout', 'velocity-graph']) })?.count, 3);
  assert.equal(freshSkillForLesson('velocity-graph'), 'signed-area');
  assert.equal(freshSkillForLesson('motion-workout'), undefined);
  assert.equal(freshSkillForQuestion('motion-workout/encoder'), 'signed-area');
  assert.equal(freshSkillForQuestion('motion-workout/beacon'), undefined);
  assert.equal(freshSkillForQuestion('velocity-graph/greenhouse-cart.gradient'), undefined);
});

test('confirmed repeated slips outrank due questions, then recent lessons; a manual choice always wins', () => {
  const memory = emptyMemory();
  const day = '2026-11-18', today = '2026-12-11';
  const query = { ...ordinary, registeredFinished: new Set([...complete, 'normal-reaction']), today, memory };
  assert.equal(freshOffer({ ...query, lastPractised: { 'average-speed': 88 } })?.skillId, 'signed-area');
  memory.cards['velocity-graph/area-reasoning'] = answer(undefined, 'assisted', day);
  assert.equal(freshOffer(query)?.skillId, 'signed-area');
  memory.slips.push({ key: 'velocity-graph/carriage-acceleration', mistake: 'K-ACC-DIR', day },
    { key: 'retired/none', mistake: 'K-ACC-DIR', day });
  assert.equal(freshOffer(query)?.skillId, 'signed-area', 'retired source cannot confirm a pattern');
  memory.slips.push({ key: 'normal-reaction/slowing', mistake: 'K-ACC-DIR', day });
  assert.equal(freshOffer(query)?.skillId, 'braking-signs');
  assert.equal(freshOffer({ ...query, skillId: 'average-speed' })?.skillId, 'average-speed');
});

test('a pair of later independent successes removes priority until a newer linked difficulty', () => {
  const memory = emptyMemory();
  const day = '2026-11-18', at = new Date(2026, 10, 19).getTime();
  memory.cards['velocity-graph/area-reasoning'] = answer(undefined, 'revealed', day);
  const query = { ...ordinary, today: '2026-12-11', memory };
  assert.equal(freshOffer({ ...query, independentAt: { 'signed-area': [at] } })?.skillId, 'signed-area');
  const cleared = { ...query, independentAt: { 'signed-area': [at, at + 100] } };
  assert.equal(freshOffer(cleared)?.skillId, 'average-speed');
  assert.equal(freshOffer({ ...cleared, lastMissAt: { 'signed-area': at + 200 } })?.skillId, 'signed-area');
  const run: Run = { at: at + 300, ms: 500, prediction: null, wrong: {}, feel: null, marks: {}, outcomes: { 'carriage-acceleration': 'assisted' } };
  const lastRuns = { 'velocity-graph': run };
  assert.equal(freshOffer({ ...cleared, lastRuns })?.skillId, 'average-speed', 'unrelated difficulty cannot reactivate a cleared topic');
  run.outcomes = { 'area-reasoning': 'revealed' };
  assert.equal(freshOffer({ ...cleared, lastRuns })?.skillId, 'signed-area');
  assert.equal(freshOffer({ ...ordinary, lastRuns })?.skillId, 'signed-area', 'a recent lesson breaks an otherwise even tie');
});

test('all nineteen items use the advertised course and independently checked answer keys', () => {
  // Compute from the actual readings, independently of the helpers used to author the items.
  const numerical: Record<string, [number, string]> = {
    'pace-wait': [180 / 4 - 180 / 6, 's'],
    'pace-turn': [((13 - 5) + (13 - 9)) / 6, 'm/s'],
    'pace-laps': [400 / ((60 + 55) - 35), 'm/s'],
    'pace-gap': [2.4 * 30 - 38, 'm'],
    'pace-switch': [(24 - 104 / 6) / (1 / 2 - 1 / 6), 'm'],
    'area-belt': [1.5 * 4 - 2 * 3, 'm'],
    'area-duration': [(4 * 3 / 2 - 2) / 2, 's'],
    'area-odometer': [(26 - 8) / 2, 'm'],
    'area-return': [4, 's'], // v = 4 − 2t: s = 4t − t², positive root 4.
    'brake-ferry': [(0 - (-6)) / 3, 'm/s²'],
    'brake-crossing': [6 / ((4 - (-6)) / 5), 's'],
    'brake-rewind': [0 - 4 * 1.5, 'm/s'],
  };
  const choices: Record<string, string> = {
    'pace-whistle': 'Jo', 'pace-share': 'Times', 'area-back': 'B · 3 to 5 s',
    'area-order': 'Furthest point to the right', 'brake-flashes': 'Velocity −, acceleration +',
    'brake-pair': 'A left, B right', 'brake-equation': '−3t',
  };
  for (const { id, screen, skillId, lessonId, courseIds, prerequisites, starter, hint, feedback, mistake } of freshBank) {
    assert.equal(screen.id, id);
    assert.deepEqual(courseIds, [FRESH_COURSE_ID]);
    assert.deepEqual(prerequisites, starter ? [] : [lessonId]);
    assert.equal(freshSkillForLesson(lessonId), skillId);
    for (const field of [screen.prompt, screen.why, hint, feedback, mistake]) assert.ok(field.trim(), id);
    if (screen.kind === 'choice') {
      assert.equal(new Set(screen.options.map(o => o.id)).size, screen.options.length, id);
      assert.equal(new Set(screen.options.map(o => o.label)).size, screen.options.length, id);
      assert.deepEqual(screen.options.filter(o => o.correct).map(o => o.label.replace(/\s/g, ' ')), [choices[id]], id);
    } else {
      const [value, unit] = numerical[id];
      assert.ok(Math.abs(value - screen.answer.value) < 1e-8, id);
      assert.equal(screen.answer.unit, unit, id);
      assert.equal(screen.answer.tolerance, 0.001, id);
      assert.ok(checkMeasurement(value + ' ' + unit, screen.answer), id);
      assert.ok(!checkMeasurement(String(value), screen.answer), id);
      assert.ok(!checkMeasurement(value + ' kg', screen.answer), id);
      assert.ok(!checkMeasurement(value + 0.002 + ' ' + unit, screen.answer), id);
      for (const miss of screen.missCues ?? []) {
        assert.ok(!checkMeasurement(miss.value + ' ' + unit, screen.answer), id);
        assert.equal(freshFeedback(freshItem(id)!, miss.value), miss.cue, id);
      }
    }
  }
});

test('wrong-answer cues distinguish distance, direction and missing units without giving the result', () => {
  const item = freshItem('area-belt')!;
  assert.match(freshFeedback(item, '12 m'), /distance/);
  assert.match(freshFeedback(item, '6 m'), /return/);
  assert.match(freshFeedback(item, '12 s'), /requested unit/);
  assert.equal(freshFeedback(item, '7 m'), item.hint);
  assert.match(freshFeedback(freshItem('brake-pair')!, 'b'), /velocities/);
});

// A mechanical guard against superficial rewrites, not a substitute for reviewing the physical task.
function template(text: string) {
  return text.normalize('NFKC').toLowerCase()
    .replace(/[−+-]?\d+(?:\.\d+)?/g, '#')
    .replace(/\b(cart|trolley|robot|railcar|carriage|shuttle|train|car|runner|cyclist|puck|ferry|camera)\b/g, 'object')
    .replace(/[^a-z#]+/g, ' ').trim();
}

test('no repeat of a lesson, exam, retry, pilot, transfer or Tutor stem even after changing numbers', () => {
  const previous = new Set<string>();
  for (const lesson of [...Object.values(lessons), accelerationGraphPilot]) {
    for (const screen of [...lesson.story, ...lesson.skillCheck, lesson.challenge]) {
      if (!screen) continue;
      if ('prompt' in screen) previous.add(template(screen.prompt));
      if ('body' in screen) for (const body of [screen.body].flat()) previous.add(template(body));
      if ('question' in screen) previous.add(template(screen.question.prompt));
      if ('choose' in screen && screen.choose) previous.add(template(screen.choose.prompt));
      if ('last' in screen && screen.last) previous.add(template(screen.last.prompt));
      if (screen.kind === 'examCard') for (const part of screen.parts) {
        previous.add(template(part.text));
        previous.add(template(screen.context + ' ' + part.text));
      }
    }
  }
  for (const screen of [velocityAdaptiveEntry, velocityAdaptiveRetry, velocityAdaptiveTransfer]) previous.add(template(screen.prompt));
  for (const mode of transferModes) previous.add(template(motionTransfer(mode)!.screen.prompt));
  // These examples are rendered inline in TSX, not exported as lesson data.
  const examples = ['../tutor/', '../app/pilot/'].flatMap(dir => {
    const folder = new URL(dir, import.meta.url);
    return readdirSync(folder).filter(name => /\.tsx?$/.test(name) && !name.includes('.test.'))
      .map(name => template(readFileSync(new URL(name, folder), 'utf8')));
  });
  for (const item of freshBank) {
    const stem = template(item.screen.prompt);
    assert.ok(!previous.has(stem), item.id);
    assert.ok(!examples.some(text => text.includes(stem)), item.id);
    previous.add(stem);
  }
});

test('a timestamp-only run can rank a recent skill without a fabricated answer or a crash', () => {
  for (const lessonId of ['average-speed', 'velocity-graph', 'constant-acceleration', 'motion-workout']) {
    const saved = { at: 12345, ms: 123 } as Run;
    const offers = freshOffers({ ...ordinary, registeredFinished: new Set([...complete, 'motion-workout']),
      lastRuns: { [lessonId]: saved } });
    assert.equal(offers.length, 3);
    if (lessonId !== 'motion-workout') assert.equal(offers[0].skillId, freshSkillForLesson(lessonId));
    assert.deepEqual(saved, { at: 12345, ms: 123 });
  }
});

test('only observed, gradeable Motion questions can link a lesson to a fresh skill', () => {
  const sources = Object.values(freshSources).flat();
  assert.equal(new Set(sources).size, sources.length);
  for (const key of sources) {
    const [lessonId, qid] = key.split('/');
    const lesson = lessons[lessonId];
    assert.ok([...lesson.story, ...lesson.skillCheck].flatMap(questionIds).includes(qid), key);
  }
  for (const id of ['turn', 'recall-crossing', 'yard-distance', 'yard-velocity', 'vector-pair']) {
    assert.equal(freshSkillForQuestion('distance-direction/' + id), 'displacement');
  }
  for (const id of ['same-height-log', 'stop-at-seven', 'sled-tangent', 'turn-or-cross']) {
    assert.equal(freshSkillForQuestion('position-graph/' + id), 'position-slope');
  }
  for (const key of ['distance-direction/positive-axis', 'distance-direction/turn/extra', 'position-graph/turn',
    'position-graph/westbound-reader', 'position-graph/yard-distance', 'motion-workout/beacon']) {
    assert.equal(freshSkillForQuestion(key), undefined, key);
  }
  assert.equal(freshOffer({ ...ordinary, lessonId: 'velocity-graph', skillId: 'average-speed' }), null);
  assert.equal(freshOffer({ ...ordinary, lessonId: 'velocity-graph', skillId: 'braking-signs' })?.count, 3);
});
