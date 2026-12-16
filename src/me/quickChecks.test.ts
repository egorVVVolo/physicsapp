import test from 'node:test';
import assert from 'node:assert/strict';
import { lessons } from '../content/lessons.ts';
import { questionIds } from '../content/types.ts';
import { acceleration, normalInLift } from '../physics/dynamics.ts';
import { elasticEnergy } from '../physics/elastic.ts';
import { speedFromKinetic } from '../physics/energy.ts';
import { moment, momentAtAngle, supportPushes } from '../physics/moments.ts';
import { momentum, momentumChange, totalMomentum } from '../physics/momentum.ts';
import { efficiency, power } from '../physics/power.ts';
import { extensionFor, hookeForce, parallelStiffness } from '../physics/springs.ts';
import { stress, youngModulus } from '../physics/young.ts';
import { verdictCopy } from '../ui/verdict-copy.ts';
import { freshSkillForQuestion } from '../practice/fresh-bank.ts';
import { emptyMemory, recordAnswers } from '../practice/memory.ts';
import { secondLook, type SecondLookRecords } from '../practice/second-look.ts';
import type { Run } from '../session/logic.ts';
import { readyRefs } from '../session/progress.ts';
import { pairedNumericChecks } from '../session/self-marking.ts';
import { dayKey } from '../session/streak.ts';
import { courseEvidence } from './lessonEvidence.ts';
import { checkForPart, quickCheckById, quickChecks } from './quickChecks.ts';
import { resultAction } from './resultAction.ts';
import { overviewResults } from './resultPages.ts';
import { trails } from './skillTrail.ts';

const ids = readyRefs.map(({ r }) => r.id);
const time = new Date(2026, 11, 12, 12).getTime();

function attempt(id: string, miss: string, at = time): Run {
  const keys = lessons[id].skillCheck.flatMap(questionIds);
  const marks: Run['marks'] = {};
  for (const screen of lessons[id].skillCheck) {
    for (const key of questionIds(screen)) {
      const max = screen.kind === 'examCard'
        ? screen.parts.find(part => screen.id + '.' + part.id === key)!.marks
        : pairedNumericChecks.has(id + '/' + key) ? 2 : 1;
      marks[key] = [key === miss ? max - 1 : max, max];
    }
  }
  return { at, ms: 500, prediction: null, wrong: {}, feel: null, marks,
    outcomes: Object.fromEntries(keys.map(key => [key, key === miss ? 'assisted' : 'independent'])) };
}

function fixture(id: string, miss: string) {
  const state = {
    loaded: true, memory: emptyMemory(), started: new Set<string>(), finished: new Set(ids),
    registeredFinished: new Set(ids), lastRuns: { [id]: attempt(id, miss) } as Record<string, Run>,
  };
  const practice = {
    registeredFinished: state.registeredFinished, fresh: { active: null, history: [], seenFamilyIds: [] },
  };
  const action = (summary = false, closed: SecondLookRecords = {}) => {
    const { levels } = courseEvidence(state)!;
    const topic = levels.find(level => level.lessons.some(row => row.id === id))!;
    return resultAction(levels, topic, summary ? overviewResults : { kind: 'detail', lessonId: id }, state, practice, closed);
  };
  return { state, action };
}

test('every current final part targets a Fresh skill, a named trail or one exact transfer check', () => {
  const trail = new Set(Object.values(trails).flatMap(rows => rows.flatMap(row => row.keys)));
  const unmapped = ids.flatMap(id => lessons[id].skillCheck.flatMap(questionIds).map(q => id + '/' + q))
    .filter(key => !freshSkillForQuestion(key) && !trail.has(key));
  const sources = quickChecks.flatMap(item => item.sources);
  assert.deepEqual(sources.sort(), unmapped.sort());
  assert.equal(new Set(quickChecks.map(item => item.id)).size, quickChecks.length);
  assert.equal(new Set(quickChecks.map(item => item.prompt)).size, quickChecks.length);
  for (const item of quickChecks) {
    assert.equal(quickCheckById(item.id), item);
    assert.equal(new Set(item.options).size, 3, item.id);
    assert.ok(item.options[item.correct] && item.hint && item.why, item.id);
    assert.ok(item.prompt.length <= 145 && item.hint.length <= 99 && item.action.length <= 35, item.id);
    for (const key of item.sources) {
      assert.equal(checkForPart(key), item);
      const [id, q] = key.split('/');
      const { state, action } = fixture(id, q);
      const before = structuredClone(state);
      const target = { pathname: '/quick-check', params: { item: item.id } };
      assert.deepEqual(action()?.href, target, key);
      assert.deepEqual(action(true)?.href, target, key);
      assert.deepEqual(state, before);
    }
  }
});

test('a completed Second look removes exactly its recommendation, not the original marks', () => {
  for (const item of quickChecks) for (const key of item.sources) {
    const [id, part] = key.split('/');
    const { state, action } = fixture(id, part);
    const target = { pathname: '/quick-check', params: { item: item.id } };
    const before = structuredClone(state);
    assert.deepEqual(action()?.href, target, key);
    assert.deepEqual(action(false, { [key]: time - 1 })?.href, target, key + ' older receipt');
    assert.deepEqual(action(false, { [key]: time + 1 })?.href, target, key + ' unrelated receipt');
    assert.deepEqual(action(false, { [id + '/wrong-part']: time })?.href, target, key + ' unrelated part');
    assert.notDeepEqual(action(false, { [key]: time })?.href, target, key + ' closed in Practice');
    assert.notDeepEqual(action(true, { [key]: time })?.href, target, key + ' closed in summary');
    assert.deepEqual(state, before);
    state.lastRuns[id] = attempt(id, part, time + 100);
    assert.deepEqual(action(false, { [key]: time })?.href, target, key + ' new replay');
  }
});

test('each of the 132 valid reviewed final parts returns to the same unchanged result', () => {
  let reviewed = 0;
  for (const id of ids) for (const part of lessons[id].skillCheck.flatMap(questionIds)) {
    const { state, action } = fixture(id, part);
    const repair = secondLook({ ...state, saved: {} }, {}, { lessonId: id, partId: part });
    assert.ok(repair, id + '/' + part);
    const closed = { [id + '/' + part]: repair.at };
    const before = structuredClone(state.lastRuns[id]);
    const fallback = action(false, closed);
    assert.deepEqual(fallback?.href, { pathname: '/notebook', params: { card: id } }, id + '/' + part);
    assert.equal(fallback.cue, undefined);
    assert.deepEqual(state.lastRuns[id], before);
    reviewed++;
  }
  assert.equal(reviewed, 132);
});

test('one reviewed source never suppresses a different missed part with the same transfer', () => {
  const { state, action } = fixture('measuring-g', 'systematic');
  state.lastRuns['motion-workout'] = attempt('motion-workout', 'cp1-trigger', time - 500);
  assert.deepEqual(action(true, {'measuring-g/systematic': time})?.href, { pathname: '/quick-check', params: { item: 'timer' } });
  assert.deepEqual(action(false, {'measuring-g/systematic': time})?.href, { pathname: '/notebook', params: { card: 'measuring-g' } });
});

test('missing marks, newer independent practice and a replay draft cannot become a false diagnosis', () => {
  const id = 'another-seat', q = 'camera-speed';
  const { state, action } = fixture(id, q);
  const run = state.lastRuns[id];
  const check = () => {
    const href = action()?.href;
    return href && typeof href !== 'string' && href.pathname === '/quick-check';
  };
  assert.equal(check(), true);
  state.started.add(id);
  assert.equal(check(), false);
  assert.match(action()?.label ?? '', /^Continue/);
  state.started.clear();
  run.marks[q] = [1, 0];
  assert.equal(check(), false);
  run.marks[q] = [1, 1];
  assert.equal(check(), false);
  run.marks[q] = [0, 1];
  state.memory = recordAnswers(state.memory, [{ key: id + '/' + q, outcome: 'independent' }], [], dayKey(new Date(time + 86400000)));
  assert.equal(check(), false);
  for (const value of [undefined, null, '', 'not-in-bank', ['rebound'], 'constructor', '__proto__']) {
    assert.equal(quickCheckById(value), undefined);
  }
});

test('a gradient problem is not an area problem, and a detail never borrows a neighbouring result', () => {
  const { state, action } = fixture('velocity-graph', 'greenhouse-cart.gradient');
  state.lastRuns['another-seat'] = attempt('another-seat', 'camera-speed', time + 500);
  assert.deepEqual(action()?.href, { pathname: '/quick-check', params: { item: 'gradient' } });
  assert.deepEqual(action(true)?.href, { pathname: '/quick-check', params: { item: 'camera' } });
  state.lastRuns['another-seat'] = attempt('another-seat', 'camera-speed', time - 500);
  assert.deepEqual(action(true)?.href, action()?.href);
});

test('answers use the signed values, units and scale of each new scenario', () => {
  // Compute from the new givens, not the original lesson grade or the option index.
  const quantity = (n: number, unit: string, plus = false) =>
    (plus && n > 0 ? '+' : '') + String(+n.toPrecision(10)).replace('-', '−') + (unit === '%' ? '' : ' ') + unit;
  const answers: Record<string, string> = {
    hoist: 'Positive, zero, negative',
    gradient: quantity((-2 - 6) / (6 - 2), 'm/s²'),
    camera: quantity(5 - 3, 'm/s west'),
    pass: quantity(24 / (8 - 2), 's'),
    curved: 'Too small',
    mean: quantity((2 - 6) / 2 * 4, 'm'),
    fall: quantity(-10 * 0.3, 'm/s'),
    timer: 'Start it at release',
    route: quantity(Math.hypot(6, 8), 'm'),
    'head-tail': 'Tail of A to tip of B',
    flight: 'They land together',
    reach: quantity(8 * 0.5, 'm'),
    sled: quantity(6 ** 2 / (2 * 9), 'm/s²'),
    catch: 'Their velocities',
    push: quantity(40 + 10, 'N'),
    ice: 'West',
    wall: 'Right',
    net: quantity(acceleration(20 - 8, 2), 'm/s² down'),
    tow: quantity(2 * acceleration(12, 4 + 2), 'N'),
    pair: 'The scale pushes the rider up',
    lift: quantity(normalInLift(50, -2, 10), 'N'),
    cruise: quantity(({ 40: 4, 60: 6, 80: 8 })[60], 'm/s'),
    skaters: quantity(totalMomentum([{ m: 2, v: 4 }, { m: 3, v: -2 }]), 'kg m/s', true),
    dropping: quantity(momentum(2, 10 * 3), 'kg m/s'),
    rebound: quantity(momentumChange(2, 3, -1), 'kg m/s'),
    release: quantity(-momentum(1, -4) / 2, 'm/s right'),
    couple: quantity(2 * moment(10, 0.4 / 2), 'N m'),
    lever: quantity(momentAtAngle(20, 0.4, 30), 'N m'),
    beam: quantity(supportPushes([{ W: 60, at: 1 }], 0, 4)[1], 'N'),
    supports: quantity(200 - 80, 'N'),
    work: quantity(30 * 0, 'J'),
    joule: 'kg m²/s²',
    climb: quantity(12 / 4, 'm'),
    kinetic: quantity(speedFromKinetic(2, 25), 'm/s'),
    brake: quantity(2 * 2 ** 2, 'm'),
    loss: quantity(60 - 45, 'J'),
    resistance: quantity(24 / 6, 'N'),
    drive: quantity(80 / 4, 'N'),
    efficiency: quantity(100 * efficiency(60, 60 + 20), '%'),
    power: quantity(power(30 * 4, 6), 'W'),
    float: quantity(3 / 1, 'litres'),
    submerged: quantity(600 / 1000 * 100, '%'),
    viscosity: 'It doubles',
    bubble: quantity(8 - 2, 'mN down'),
    timing: quantity(12 / 3, 'cm/s'),
    compression: quantity(hookeForce(100, (12 - 9) / 100), 'N'),
    coils: quantity(6 / 2, 'cm'),
    parallel: quantity(extensionFor(8, parallelStiffness(8 / 0.04, 8 / 0.04)) * 100, 'cm each'),
    young: quantity(youngModulus(100e6, 0.001) / 1e9, 'GPa'),
    'short-wire': 'Extension',
    area: quantity(stress(40, 2e-6) / 1e6, 'MPa'),
    ductile: 'A large permanent stretch',
    unload: quantity((0.6 - 0.4) / 100 * 1000, 'mm'),
    'spring-energy': quantity(elasticEnergy(50, 20e-3), 'J'),
  };
  assert.deepEqual(Object.keys(answers).sort(), quickChecks.map(c => c.id).sort());
  for (const c of quickChecks) {
    assert.equal(c.options[c.correct], answers[c.id], c.id);
    const { summary, detail } = verdictCopy({ tone: 'ok', title: 'Correct', why: c.why }, 'settled');
    assert.ok(summary && summary.length < 100 && detail && summary !== c.hint, c.id);
  }
});
