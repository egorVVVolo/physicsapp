import test from 'node:test';
import assert from 'node:assert/strict';
import { MECHANICS_ID } from '../content/courses.ts';
import { lessonStartHref } from '../content/lesson-routes.ts';
import { freshBank, freshSkillForQuestion } from '../practice/fresh-bank.ts';
import { parseFreshLink } from '../practice/fresh-player.ts';
import { emptyMemory } from '../practice/memory.ts';
import type { Run } from '../session/logic.ts';
import { readyRefs } from '../session/progress.ts';
import { trails } from './skillTrail.ts';
import { courseEvidence } from './lessonEvidence.ts';
import { resultAction, type ResultPractice } from './resultAction.ts';
import { overviewResults, type ResultsView } from './resultPages.ts';

function fixture(done: string[] = [], started: string[] = []) {
  const state = {
    loaded: true, finished: new Set(done), registeredFinished: new Set(done), started: new Set(started),
    lastRuns: {} as Record<string, Run | undefined>, memory: emptyMemory(),
  };
  const practice: ResultPractice = {
    registeredFinished: state.registeredFinished, fresh: { active: null, seenFamilyIds: [], history: [] },
  };
  function action(levelId = 'motion', view: ResultsView = overviewResults, snapshot: ResultPractice | null = practice) {
    const { levels } = courseEvidence(state)!;
    return resultAction(levels, levels.find(l => l.id === levelId)!, view, state, snapshot);
  }
  function finish(id: string, outcomes: Run['outcomes']) {
    state.lastRuns[id] = { at: 100, ms: 10, prediction: null, feel: null, wrong: {}, marks: {}, outcomes };
  }
  return { state, practice, action, finish };
}

const detail = (lessonId: string): ResultsView => ({ kind: 'detail', lessonId });
const card = (id: string) => ({ pathname: '/notebook', params: { card: id } });
const all = readyRefs.map(({ r }) => r.id);
const draft = { courseId: MECHANICS_ID, sessionId: 'f-abc-321', skillId: 'displacement', starter: false } as const;

test('an empty profile opens the first playable lesson, never a locked topic or a made-up result', () => {
  const { action } = fixture();
  for (const id of ['motion', 'forces', 'momentum-moments', 'energy', 'fluids', 'materials']) {
    const pick = action(id);
    assert.ok(pick, id);
    assert.equal(pick.label, 'Start Average speed');
    assert.equal(pick.href, '/lesson/average-speed');
    assert.equal(pick.cue, undefined);
  }
  assert.equal(action('motion', { kind: 'all' }), null);
  assert.equal(action('motion', detail('average-speed')), null);
  const firstMotion = all.slice(0, 10);
  assert.deepEqual(fixture(firstMotion).action('materials')!.href, lessonStartHref('free-body', 'me'));
});

test('unfinished lessons win over untouched rows; old drafts can be continued without unlocking their neighbours', () => {
  const { action } = fixture([], ['position-graph', 'young']);
  assert.equal(action()?.label, 'Continue Reading a position graph');
  assert.equal(action('energy')!.href, '/lesson/position-graph');
  assert.deepEqual(action('materials')!.href, lessonStartHref('young', 'me'));
  const replay = fixture(['average-speed'], ['average-speed']);
  assert.equal(replay.action('motion', detail('average-speed'))!.label, 'Continue lesson');
  assert.equal(replay.action('forces')!.label, 'Start Distance, displacement and direction');
});

test('unscored finishes remain replayable; a saved mark opens the exact card without changing the result', () => {
  const { state, action, finish } = fixture(all);
  assert.equal(action('materials', detail('young'))?.label, 'Replay lesson');
  assert.deepEqual(action('materials', detail('young'))!.href, lessonStartHref('young', 'me'));
  finish('average-speed', { 'photo-speed-si': 'independent', 'inspection-window': 'independent' });
  const before = structuredClone(state);
  assert.deepEqual(action('motion', detail('average-speed'))!.href, card('average-speed'));
  assert.deepEqual(action('materials')!.href, card('hooke'));
  assert.deepEqual(state, before);
});

test('a specific miss opens a fresh set, then resumes only the matching draft; exhausted or unavailable sets use a card', () => {
  const id = 'distance-direction';
  const { practice, action, finish } = fixture([id]);
  finish(id, { 'vector-pair': 'revealed' });
  const first = action()!;
  assert.match(first.cue!, /direction/);
  assert.ok(typeof first.href !== 'string' && first.href.pathname === '/practice/[mode]');
  assert.deepEqual(parseFreshLink(first.href.params), {
    kind: 'start', from: 'me', courseId: MECHANICS_ID, lessonId: id, skillId: 'displacement', expectedCount: 3,
  });
  practice.fresh.active = { ...draft, lessonId: id };
  const resume = action('motion', detail(id));
  assert.ok(resume);
  assert.equal(resume.label, 'Continue practice');
  assert.ok(typeof resume.href !== 'string' && resume.href.pathname === '/practice/[mode]');
  assert.deepEqual(parseFreshLink(resume.href.params), {
    kind: 'resume', from: 'me', sessionId: draft.sessionId, skillId: draft.skillId, lessonId: id,
  });
  for (const mismatch of [{ skillId: 'average-speed' }, { courseId: 'other' }, { starter: true }, { lessonId: 'motion-workout' }] as const) {
    practice.fresh.active = { ...draft, ...mismatch };
    assert.deepEqual(action()!.href, card(id));
  }
  practice.fresh.active = null;
  practice.fresh.seenFamilyIds = freshBank.map(item => item.familyId);
  assert.deepEqual(action()!.href, card(id));
  assert.deepEqual(action('motion', overviewResults, null)!.href, card(id));
});

test('skill cues outside the remaining fresh bank lead to the relevant earned formula, not an arbitrary practice set', () => {
  const { action, finish, practice } = fixture(all);
  practice.fresh.seenFamilyIds = freshBank.filter(item => item.skillId === 'free-body').map(item => item.familyId);
  finish('free-body', { table: 'assisted' });
  const choice = action('forces');
  assert.ok(choice);
  assert.match(choice.cue!, /body/i);
  assert.deepEqual(choice.href, card('free-body'));
  assert.equal(action('forces', detail('free-body'))!.label, 'Review formula card');
  assert.equal(action('forces', detail('momentum')), null);
  finish('motion-workout', { beacon: 'revealed' });
  assert.deepEqual(action('motion')!.href, card('adding-vectors'));
  assert.match(action('motion', detail('motion-workout'))!.label, /^Open card: .+vectors/i);
  const isolated = fixture(['motion-workout']);
  isolated.finish('motion-workout', { beacon: 'revealed' });
  assert.equal(isolated.action()!.href, '/lesson/motion-workout', 'cannot point to an unearned vector card');
});

test('one historic finish in an otherwise locked topic opens exactly that one card', () => {
  const { action } = fixture(['young']);
  const only = action('materials');
  assert.ok(only);
  assert.match(only.label, /^Open card: /);
  assert.deepEqual(only.href, card('young'));
});

test('Me opens each exact earned post-Motion set, not a sibling or stale draft, then falls back to the card', () => {
  for (const [levelId, skills] of Object.entries(trails)) {
    if (levelId === 'motion') continue;
    for (const skill of skills) for (const key of skill.keys) {
      const [lessonId, partId] = key.split('/');
      const { action, finish, practice, state } = fixture([lessonId]);
      finish(lessonId, { [partId]: 'assisted' });
      const before = structuredClone(state);
      const pick = () => action(levelId, detail(lessonId))!;
      const first = pick();
      assert.ok(typeof first.href !== 'string' && first.href.pathname === '/practice/[mode]', key);
      assert.deepEqual(parseFreshLink(first.href.params), {
        kind: 'start', from: 'me', courseId: MECHANICS_ID, lessonId, skillId: lessonId, expectedCount: 3,
      });
      practice.fresh.active = draft;
      assert.deepEqual(pick().href, card(lessonId));
      const skillId = freshSkillForQuestion(key);
      assert.ok(skillId);
      practice.fresh.active = { ...draft, skillId, lessonId };
      assert.equal(pick().label, 'Continue practice');
      practice.fresh.active = null;
      practice.fresh.seenFamilyIds = freshBank.filter(item => item.lessonId === lessonId).map(item => item.familyId);
      assert.deepEqual(pick().href, card(lessonId));
      assert.deepEqual(state, before);
    }
  }
});
