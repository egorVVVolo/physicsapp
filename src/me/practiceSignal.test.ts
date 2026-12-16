import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSkillForLesson, freshSkillForQuestion } from '../practice/fresh-bank.ts';
import { practiceSignals } from '../practice/practiceSignals.ts';
import { emptyMemory, recordAnswers } from '../practice/memory.ts';
import type { Outcome, Run } from '../session/logic.ts';
import { dayKey } from '../session/streak.ts';
import { courseEvidence } from './lessonEvidence.ts';
import { practiceSignal } from './practiceSignal.ts';
import { trails } from './skillTrail.ts';

const speed = 'average-speed', graph = 'velocity-graph', workout = 'motion-workout', brake = 'constant-acceleration';
const area = 'signed-area', signs = 'braking-signs';
const direction = 'distance-direction', position = 'position-graph';
const displacement = 'displacement', slope = 'position-slope';
const bank = { skillForQuestion: freshSkillForQuestion, skillForLesson: freshSkillForLesson };
const noon = (day: number) => new Date(2026, 11, day, 12).getTime();
const iso = (day: number) => dayKey(new Date(noon(day)));
const run = (outcomes: Run['outcomes'], day = 2, marks: Run['marks'] = {}): Run => ({
  at: noon(day), ms: 12, prediction: null, wrong: {}, feel: null, outcomes, marks,
});
function fixture(done = [speed, graph, workout, brake]) {
  const state = {
    loaded: true, memory: emptyMemory(), started: new Set<string>(), finished: new Set(done),
    registeredFinished: new Set(done), lastRuns: {} as Record<string, Run | undefined>,
  };
  const level = (id = 'motion') => courseEvidence(state)!.levels.find(row => row.id === id)!;
  const card = (key: string, outcome: Outcome, day: number) => {
    state.memory = recordAnswers(state.memory, [{ key, outcome }], [], iso(day));
  };
  return { state, level, card };
}

test('no suggestion from empty, unknown, synthetic, locked, unrelated or purely independent work', () => {
  const { state, level, card } = fixture([speed]);
  assert.equal(practiceSignal(level(), state, bank), null);
  state.lastRuns[speed] = run({ 'ghost-key': 'assisted', 'photo-speed-si': 'independent' });
  state.lastRuns[workout] = run({ encoder: 'revealed' });
  state.lastRuns['free-body'] = run({ table: 'assisted' });
  card('average-speed/inspection-window', 'revealed', 2); // default written by a lesson without that check
  card('average-speed/ghost-key', 'assisted', 2);
  card('motion-workout/encoder', 'assisted', 2);
  const hostile = { ...bank, skillForQuestion: (_: string) => speed };
  assert.equal(practiceSignal(level(), state, hostile), null);
  assert.equal(practiceSignal(level('forces'), state, bank), null);
  assert.equal(practiceSignal(level(), state, { ...bank, lessonId: 'made-up' }), null);
  state.lastRuns[speed] = undefined;
  assert.equal(practiceSignal(level(), state, bank), null);
});

test('one question counts once across lesson, multiple wrong fields and repeat practice; a different part stays separate', () => {
  const { state, level, card } = fixture();
  const key = 'average-speed/inspection-window';
  const attempt = run({ 'inspection-window': 'revealed' });
  attempt.wrong['inspection-window'] = ['wrong', 'second wrong'];
  state.lastRuns[speed] = attempt;
  card(key, 'revealed', 2);
  card(key, 'assisted', 3);
  const pick = practiceSignal(level(), state, bank)!;
  assert.equal(pick.sourceKey, key);
  assert.equal(pick.unresolved, 1);
  assert.equal(pick.freshSkillId, speed);
  assert.doesNotMatch(pick.cue, /you (missed|forgot|got|counted)|failed|incorrect/i);
  card(key, 'independent', 4);
  assert.equal(practiceSignal(level(), state, bank), null);
  state.lastRuns[graph] = run({ 'greenhouse-cart.gradient': 'assisted' });
  assert.equal(practiceSignal(level(), state, bank), null, 'neighbouring exam part cannot recommend signed area');
  state.lastRuns[graph] = run({ 'greenhouse-cart.displacement': 'assisted' });
  assert.equal(practiceSignal(level(), state, bank)?.skillId, area);
  assert.equal(practiceSignal(level(), state, { ...bank, lessonId: speed }), null);
});

test('specific marks defeat generic outcome buckets; invalid marks cannot create a miss', () => {
  const { state, level } = fixture();
  const id = 'greenhouse-cart.displacement';
  state.lastRuns[graph] = run({ [id]: 'independent' }, 2, { [id]: [1, 2] });
  const result = practiceSignal(level(), state, bank)!;
  assert.equal(result.freshSkillId, area);
  assert.equal(result.sourceKey, graph + '/' + id);
  state.lastRuns[graph] = run({ [id]: 'revealed' }, 2, { [id]: [2, 2] });
  assert.equal(practiceSignal(level(), state, bank), null);
  state.lastRuns[graph] = run({ [id]: 'assisted' }, 2, { [id]: [1, 0] });
  assert.equal(practiceSignal(level(), state, bank), null);
});

test('rank first by repeated distinct work, then recency, then course order; retain a workout source for the link', () => {
  const { state, level } = fixture();
  state.lastRuns[workout] = run({ encoder: 'assisted' }, 3);
  state.lastRuns[graph] = run({ 'greenhouse-cart.displacement': 'revealed' }, 2);
  state.lastRuns[speed] = run({ turn: 'assisted' }, 4);
  const repeat = practiceSignal(level(), state, bank)!;
  assert.deepEqual([repeat.unresolved, repeat.skillId, repeat.lessonId, repeat.sourceKey], [2, area, workout, 'motion-workout/encoder']);
  const isolated = practiceSignal(level(), state, { ...bank, lessonId: speed })!;
  assert.equal(isolated.freshSkillId, speed);
  assert.equal(isolated.unresolved, 1);
  state.lastRuns[workout] = undefined;
  assert.equal(practiceSignal(level(), state, bank)?.skillId, speed);
  state.lastRuns[speed] = run({ turn: 'assisted' }, 2);
  assert.equal(practiceSignal(level(), state, bank)?.skillId, speed);
  state.lastRuns[graph] = run({ 'greenhouse-cart.displacement': 'revealed' }, 5);
  assert.equal(practiceSignal(level(), state, bank)?.skillId, area);
});

test('same-day practice and old memory cannot override a newer lesson, and later independent work clears a cue', () => {
  const { state, level, card } = fixture();
  const key = 'average-speed/photo-speed-si';
  card(key, 'assisted', 1);
  state.lastRuns[speed] = run({ 'photo-speed-si': 'independent' }, 2);
  assert.equal(practiceSignal(level(), state, bank), null);
  state.lastRuns[speed] = run({ 'photo-speed-si': 'revealed' }, 2);
  assert.equal(practiceSignal(level(), state, bank)?.sourceKey, key);
  card(key, 'independent', 2);
  assert.equal(practiceSignal(level(), state, bank), null);
  state.lastRuns[speed] = run({ 'photo-speed-si': 'revealed' }, 3);
  assert.equal(practiceSignal(level(), state, bank)?.sourceKey, key);
});

test('exact receipt closure clears its cue; newer independent work or a newer miss keeps its own meaning', () => {
  const { state, level, card } = fixture([graph]);
  const part = 'greenhouse-cart.displacement', key = graph + '/' + part;
  state.lastRuns[graph] = run({ [part]: 'assisted' }, 2, { [part]: [1, 2] });
  const closed = { [key]: noon(2) };
  assert.equal(practiceSignal(level(), state, { ...bank, closed }), null);
  const later = { independentAt: {}, lastMissAt: { [area]: noon(3) } };
  assert.equal(practiceSignal(level(), state, { ...bank, closed, signals: later })?.sourceKey, key,
    'new independent item evidence is not a repeat of the old receipt');
  card(key, 'assisted', 3);
  assert.equal(practiceSignal(level(), state, { ...bank, closed })?.sourceKey, key,
    'a newer saved miss is not suppressed by an old receipt');
  card(key, 'independent', 4);
  assert.equal(practiceSignal(level(), state, { ...bank, closed }), null);
  state.lastRuns[graph] = run({ [part]: 'assisted' }, 5, { [part]: [1, 2] });
  assert.equal(practiceSignal(level(), state, { ...bank, closed })?.sourceKey, key);
});

test('fresh success evidence is per distinct item, not timestamp; a subsequent miss or new lesson signal restores priority', () => {
  const { state, level } = fixture();
  state.lastRuns[speed] = run({ turn: 'assisted' }, 3);
  const collect = (items: number[], miss?: number) => practiceSignal(level(), state, {
    ...bank, signals: { independentAt: { [speed]: items }, lastMissAt: { [speed]: miss }, lastPractised: {} },
  });
  assert.equal(collect([noon(1), noon(2)])?.improved, false);
  assert.equal(collect([noon(4)])?.improved, true);
  assert.equal(collect([noon(4), noon(4)]), null);
  assert.equal(collect([noon(4), noon(5)], noon(6))?.improved, false);
  assert.equal(collect([noon(4), noon(7)], noon(6))?.improved, true);
  state.lastRuns[speed] = run({ turn: 'assisted' }, 8);
  assert.equal(collect([noon(4), noon(5)])?.improved, false);
  state.lastRuns[speed] = undefined;
  assert.equal(collect([], noon(9)), null);
});

test('only an exact eligible fresh skill can become a CTA; missing registration still allows a factual cue', () => {
  const { state, level } = fixture([workout]);
  state.lastRuns[workout] = run({ encoder: 'assisted' });
  let result = practiceSignal(level(), state, bank)!;
  assert.equal(result.freshSkillId, null, 'the velocity-graph prerequisite is missing');
  state.finished.add(graph);
  state.registeredFinished.add(graph);
  result = practiceSignal(level(), state, bank)!;
  assert.equal(result.freshSkillId, area);
  state.registeredFinished.delete(workout);
  assert.equal(practiceSignal(level(), state, bank)?.freshSkillId, null);
  state.lastRuns[graph] = run({ 'carriage-acceleration': 'assisted' }, 4);
  assert.equal(practiceSignal(level(), state, { ...bank, lessonId: graph })?.skillId, signs);
  assert.equal(practiceSignal(level(), state, { ...bank, lessonId: graph })?.freshSkillId, null);
});

test('Motion questions get a relevant prompt, never a diagnosis from a score, lab or neighbouring part', () => {
  const { state, level } = fixture([direction, position]);
  const low = level();
  for (const lesson of low.lessons) {
    if (lesson.status === 'completed') lesson.score = { earned: 0, available: 2, percent: 0, partial: 0, belowFull: 2, full: false, parts: [] };
  }
  state.lastRuns[direction] = run({ 'harbour-routes': 'assisted', 'yard-velocity': 'independent' });
  state.lastRuns[position] = run({ 'turn': 'revealed', 'match-tangent': 'assisted' });
  assert.equal(practiceSignal(low, state, bank), null);
  for (const [lesson, skill, title, questions] of [
    [direction, displacement, 'Displacement', {
      turn: /trip|distance/i, 'recall-crossing': /position|start/i, 'yard-distance': /distance.*leg/i,
      'yard-velocity': /velocity.*time/i, 'vector-pair': /direction/i,
    }],
    [position, slope, 'Position graphs', {
      'same-height-log': /slope/i, 'stop-at-seven': /flat|horizontal/i,
      'sled-tangent': /tangent/i, 'turn-or-cross': /turn/i,
    }],
  ] as const) {
    for (const [question, clue] of Object.entries(questions)) {
      state.lastRuns[lesson] = run({ [question]: 'assisted' });
      const signal = practiceSignal(level(), state, { ...bank, lessonId: lesson });
      assert.equal(signal?.freshSkillId, skill, question);
      assert.equal(signal?.sourceKey, lesson + '/' + question);
      assert.equal(signal?.title, title);
      assert.match(signal!.cue, clue);
      assert.doesNotMatch(signal!.cue, /you (missed|forgot|got|counted)|failed|incorrect/i);
      state.registeredFinished.delete(lesson);
      assert.equal(practiceSignal(level(), state, { ...bank, lessonId: lesson })?.freshSkillId, null);
      state.registeredFinished.add(lesson);
    }
  }
});

test('fresh Motion prompts fade only after two distinct independent answers on that skill after the miss', () => {
  for (const [lesson, skill, question] of [
    [direction, displacement, 'yard-distance'], [position, slope, 'sled-tangent'],
  ] as const) {
    const { state, level, card } = fixture([lesson]);
    card(lesson + '/' + question, 'revealed', 2);
    state.lastRuns[lesson] = run({}, 2);
    assert.equal(practiceSignal(level(), state, bank), null, 'fallback card alone has no proof');
    state.lastRuns[lesson] = run({ [question]: 'revealed' }, 2);
    const first = practiceSignal(level(), state, bank);
    assert.equal(first?.freshSkillId, skill);
    const recent = (items: string[], miss = false) => practiceSignal(level(), state, {
      ...bank, signals: practiceSignals([
        { skillId: skill, starter: false, finishedAt: noon(3), attempts: items.map(itemId => ({ itemId, outcome: 'independent' })) },
        { skillId: speed, starter: false, finishedAt: noon(3), attempts: [
          { itemId: 'other-a', outcome: 'independent' }, { itemId: 'other-b', outcome: 'independent' },
        ] },
        { skillId: skill, starter: false, finishedAt: noon(4), attempts: miss ? [{ itemId: 'c', outcome: 'incorrect' }] : [] },
      ]),
    });
    assert.equal(recent([])?.improved, false);
    const next = recent(['a', 'a']);
    assert.equal(next?.improved, true);
    assert.notEqual(next?.cue, first?.cue);
    assert.equal(recent(['a', 'b']), null);
    assert.equal(recent(['a', 'b'], true)?.cue, first?.cue);
    card(lesson + '/' + question, 'independent', 5);
    assert.equal(practiceSignal(level(), state, bank), null);
  }
});

test('every non-fresh editorial skill has a neutral subject cue and no unrelated launch', () => {
  for (const [levelId, skills] of Object.entries(trails)) {
    for (const skill of skills) for (const key of skill.keys) {
      if (freshSkillForQuestion(key)) continue;
      const [lessonId, partId] = key.split('/');
      const { state, level } = fixture([lessonId]);
      state.lastRuns[lessonId] = run({ [partId]: 'revealed' });
      const before = structuredClone(state);
      const signal = practiceSignal(level(levelId), state, bank)!;
      assert.equal(signal.sourceKey, key);
      assert.equal(signal.freshSkillId, null);
      assert.ok(signal.cue.length > 10, key);
      assert.notEqual(signal.title, signal.cue, key);
      assert.doesNotMatch(signal.cue, /you (missed|forgot|got|counted)|failed|incorrect/i);
      assert.deepEqual(state, before);
    }
  }
});

test('each post-Motion trail responds to an exact miss and retires only on two later independent checks', () => {
  for (const [levelId, skills] of Object.entries(trails)) {
    if (levelId === 'motion') continue;
    for (const skill of skills) for (const key of skill.keys) {
      const [lessonId, partId] = key.split('/');
      const { state, level } = fixture([lessonId]);
      state.lastRuns[lessonId] = run({ [partId]: 'revealed' });
      const before = structuredClone(state);
      const pick = (at: number[]) => practiceSignal(level(levelId), state, {
        ...bank, signals: { independentAt: { [lessonId]: at }, lastMissAt: {} },
      });
      const first = pick([]);
      assert.equal(first?.freshSkillId, lessonId, key);
      assert.equal(first?.sourceKey, key);
      assert.ok(first.cue.length > 10, key);
      assert.notEqual(first.title, first.cue);
      const better = pick([noon(3)]);
      assert.equal(better?.improved, true);
      assert.notEqual(better?.cue, first.cue);
      assert.equal(pick([noon(3), noon(4)]), null);
      assert.deepEqual(state, before);
      state.registeredFinished.clear();
      assert.equal(pick([])?.freshSkillId, null);
    }
  }
});
