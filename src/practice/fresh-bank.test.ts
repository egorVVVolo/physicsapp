import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { FRESH_COURSE_ID, freshBank, freshItem, freshItems, freshOffer, freshOffers, freshFeedback, freshSkillForLesson, freshSkillForQuestion } from './fresh-bank.ts';
import { freshBank as motionItems } from '../content/practice/motion/fresh-items.ts';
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
const complete = new Set(['average-speed', 'velocity-graph', 'constant-acceleration', 'distance-direction', 'position-graph']);
const ordinary = { ...baseline, registeredFinished: complete };
const skills = ['average-speed', 'signed-area', 'braking-signs', 'displacement', 'position-slope'] as const;

test('one starter, 30 regular Motion families and 18 new triples; selection does not consume stock', () => {
  assert.equal(motionItems.length, 31);
  assert.deepEqual(freshBank.slice(0, 31), motionItems);
  assert.equal(freshBank.length, 85);
  for (const key of ['familyId', 'canonicalId', 'id'] as const) {
    assert.equal(new Set(freshBank.map(it => it[key])).size, 85);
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

test('all thirty-one items use the advertised course and independently checked answer keys', () => {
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
    'route-left': [2 - 6, 'm'],
    'route-leg': [7 + 0.5 * 12, 'm'],
    'route-origin': [(1 - 6) - (-3 - 6), 'm'],
    'route-corner': [Math.sqrt(6 ** 2 + 8 ** 2) / 5, 'm/s'],
    'slope-basement': [(-3 + 9) / 3, 'm/s'],
    'slope-tangent': [2 * (1 - 3), 'm/s'], // derivative of (t − 3)² at t = 1 s
    'slope-whole': [(-1 + 4) / 6, 'm/s'],
    'slope-parallel': [18 * (5 - 2) / (8 + 1), 's'],
  };
  const choices: Record<string, string> = {
    'pace-whistle': 'Jo', 'pace-share': 'Times', 'area-back': 'B · 3 to 5 s',
    'area-order': 'Furthest point to the right', 'brake-flashes': 'Velocity −, acceleration +',
    'brake-pair': 'A left, B right', 'brake-equation': '−3t',
    'route-home': '0 m', // returns to 2 m
    'route-pair': '2 m/s, +1 m/s', // 9 m then 3 m back in 6 s: 12/6 vs 6/6
    'slope-post': 'Crosses towards +x', // both neighbouring slopes are +2 m/s
    'slope-stop': 'At rest at +5 m', // x = 5 m throughout the first two seconds
  };
  for (const { id, screen, skillId, lessonId, courseIds, prerequisites, starter, hint, feedback, mistake } of motionItems) {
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
  for (const lessonId of [...complete, 'motion-workout']) {
    const saved = { at: 12345, ms: 123 } as Run;
    const offers = freshOffers({ ...ordinary, registeredFinished: new Set([...complete, 'motion-workout']),
      lastRuns: { [lessonId]: saved } });
    assert.equal(offers.length, skills.length);
    if (lessonId !== 'motion-workout') assert.equal(offers[0].skillId, freshSkillForLesson(lessonId));
    assert.deepEqual(saved, { at: 12345, ms: 123 });
  }
});

test('only observed, gradeable Unit 1 questions can link a lesson to a fresh skill', () => {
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

test('the first nineteen slots retain their item, canonical and family IDs in order', () => {
  const identities = [
    ['pace-whistle', 'equal-clock-final-snapshot'], ['pace-wait', 'infer-stationary-time'],
    ['pace-turn', 'turning-mark-mean-speed'], ['pace-share', 'infer-weights-from-midpoint'],
    ['pace-laps', 'cumulative-lap-clock'], ['pace-gap', 'recover-missing-section-distance'],
    ['pace-switch', 'find-speed-change-position'], ['area-back', 'identify-return-interval'],
    ['area-belt', 'opposing-belt-intervals'], ['area-duration', 'infer-negative-interval'],
    ['area-order', 'permuting-signed-intervals'], ['area-odometer', 'split-total-and-net-areas'],
    ['area-return', 'first-return-balanced-triangles'], ['brake-flashes', 'strobe-sign-pair'],
    ['brake-ferry', 'southbound-stop-rate'], ['brake-pair', 'closing-carts-common-axis'],
    ['brake-crossing', 'end-of-braking-at-reversal'], ['brake-equation', 'audit-sign-in-velocity-formula'],
    ['brake-rewind', 'reconstruct-signed-initial-velocity'],
  ];
  assert.deepEqual(freshBank.slice(0, 19).map(item => [item.id, item.canonicalId, item.familyId]),
    identities.map(([id, family]) => [id, 'motion/' + id, 'kinematics/' + family]));
});

test('each early lesson unlocks only its two fresh sets and cannot consume the other topic', () => {
  for (const [skillId, lessonId, kind] of [
    ['displacement', 'distance-direction', 'route'], ['position-slope', 'position-graph', 'position'],
  ]) {
    const query = { ...baseline, registeredFinished: new Set([lessonId]) };
    assert.deepEqual(freshOffers(query).map(o => o.skillId), [skillId]);
    assert.equal(freshOffer({ ...ordinary, skillId, registeredFinished: new Set([...complete].filter(id => id !== lessonId)) }), null);
    assert.equal(freshOffer({ ...ordinary, skillId, lessonId: 'motion-workout',
      registeredFinished: new Set([...complete, 'motion-workout']) }), null);
    for (let set = 0; set < 2; set++) {
      const items = freshItems(query);
      assert.equal(items.length, 3);
      assert.ok(items.filter(item => item.visual?.kind === kind).length >= 2, skillId);
      assert.ok(items.every(item => !item.starter && item.lessonId === lessonId && item.skillId === skillId));
      query.seenFamilyIds = query.seenFamilyIds.concat(items.map(i => i.familyId));
    }
    assert.equal(new Set(query.seenFamilyIds).size, 6);
    assert.equal(freshOffer(query), null);
  }
});

test('route readings support signed answers without accidental agreement with a single label or leg', () => {
  for (const id of ['route-home', 'route-left', 'route-origin', 'route-pair']) {
    const { visual, screen } = freshItem(id)!;
    assert.ok(visual?.kind === 'route');
    assert.equal(visual.positive, id === 'route-left' ? 'left' : 'right');
    assert.equal(!!visual.originAtTurn, id === 'route-origin');
    const [start, turn, end] = visual.positions;
    const out = Math.abs(turn - start), back = Math.abs(end - turn);
    const delta = end - start;
    assert.ok((turn - start) * (end - turn) < 0);
    if (screen.kind === 'response') {
      assert.equal(screen.answer.value, delta);
      assert.ok(![start, turn, end, out, back].some(value => Math.abs(value) === Math.abs(delta)), id);
    } else if (id === 'route-pair') {
      assert.equal((out + back) / 6, 2);
      assert.equal(delta / 6, 1);
    } else {
      assert.equal(delta, 0);
      assert.equal(out + back, 12);
    }
    if (visual.originAtTurn) assert.deepEqual([start - turn, end - turn], [-9, -5]);
  }
});

test('each graph supplies the evidence for its key, including a true tangent distinct from the secant', () => {
  for (const item of freshBank.filter(i => i.skillId === 'position-slope' && i.visual)) {
    const { id, visual, screen } = item;
    assert.ok(visual?.kind === 'position');
    const { points, tangent, focus } = visual;
    assert.ok(points.every(([t, x], i) => Number.isFinite(x) && (!i || t > points[i - 1][0])));
    const [t0, x0] = points[0], [t1, x1] = points[points.length - 1];
    const secant = (x1 - x0) / (t1 - t0);
    if (id === 'slope-tangent') {
      assert.ok(screen.kind === 'response' && tangent && focus === 1);
      const [[a, y], [b, z]] = tangent;
      assert.ok(a < focus && focus < b);
      assert.equal((z - y) / (b - a), screen.answer.value);
      assert.notEqual(secant, screen.answer.value);
      for (const [t, x] of points) {
        assert.equal(x, (t - 3) ** 2);
        const line = y + (t - a) * (z - y) / (b - a);
        assert.equal(x - line, (t - focus) ** 2, 'only touches the curve at the focal time');
      }
    } else if (screen.kind === 'response') {
      assert.equal(screen.answer.value, secant);
      assert.ok(points.every(([, x]) => Math.abs(x) !== Math.abs(secant)), id);
    } else if (id === 'slope-post') {
      assert.equal(focus, 2);
      assert.deepEqual(points[1], [focus, 0]);
      assert.ok(x0 < 0 && points[2][1] > 0);
    } else {
      assert.equal(id, 'slope-stop');
      assert.ok(focus !== undefined && t0 < focus && points[1][0] > focus);
      assert.equal(x0, 5);
      assert.equal(points[1][1], x0);
    }
  }
});

test('Practice follows Me when a specific mark contradicts a generic outcome after two successes', () => {
  const part = 'greenhouse-cart.displacement';
  const recent: Run = { at: 300, ms: 1, prediction: null, wrong: {}, feel: null,
    marks: { [part]: [1, 2] }, outcomes: { [part]: 'independent' } };
  const query = { ...ordinary, independentAt: { 'signed-area': [100, 200] }, lastRuns: { 'velocity-graph': recent } };
  assert.equal(freshOffer(query)?.skillId, 'signed-area', 'a measured new miss reopens the most recent topic');
  recent.outcomes[part] = 'assisted';
  recent.marks[part] = [2, 2];
  assert.equal(freshOffer(query)?.skillId, 'average-speed', 'full marks override the broad label');
  recent.marks[part] = [3, 2];
  assert.equal(freshOffer(query)?.skillId, 'average-speed', 'invalid marks cannot invent an observed mistake');
});

test('a default reveal never cancels two prior independent checks; a real follow-up card can', () => {
  const memory = emptyMemory();
  const day = '2026-12-03', at = new Date(2026, 11, 3, 12).getTime();
  const run: Run = { at, ms: 1, prediction: null, wrong: {}, feel: null, marks: {}, outcomes: {} };
  const query = { ...ordinary, memory, today: '2026-12-12', independentAt: { 'position-slope': [at - 90_000_000, at - 86_400_000] },
    lastRuns: { 'position-graph': run } };
  const key = 'position-graph/sled-tangent';
  memory.cards[key] = answer(undefined, 'revealed', day);
  assert.equal(freshOffer(query)?.skillId, 'average-speed');
  memory.cards[key] = answer(memory.cards[key], 'assisted', '2026-12-04');
  assert.equal(freshOffer(query)?.skillId, 'position-slope');
  assert.equal(freshOffer({ ...query, lastRuns: {} })?.skillId, 'position-slope', 'a legacy assisted card still counts');
});
