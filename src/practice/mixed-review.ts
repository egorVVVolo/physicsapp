import { levelIdOf } from '../content/course.ts';
import { mixedCases } from '../content/mixed/index.ts';
import type { MixCase, MixOutcome } from '../content/mixed/types.ts';
import { freshSkills } from '../content/practice/motion/fresh-skills.ts';
import type { FreshAttempt, FreshResult } from './fresh-state.ts';

type Answer = { first: number; second?: number };
type Outcomes = { method: MixOutcome; solve: MixOutcome };
type Receipt = Outcomes & { lessonId: string };
export type MixState = {
  v: 1;
  id: string;
  lessonIds: string[];
  replay: boolean;
  past: Receipt[]; // One first result per lesson, oldest exposure first.
  answers: Answer[];
  stage: 'pick' | 'hint' | 'retry' | 'settled' | 'complete';
  draft: number | null;
};
export type MixAction = { type: 'pick'; index: number } | { type: 'check' | 'advance' };
const bank = new Map(mixedCases.map(item => [item.lessonId, item]));
export const eligibleLessons = (done: ReadonlySet<string>) => [...bank.keys()].filter(id => done.has(id));

/** An automatically created first card isn't saved learner work. */
export function isStartedMix(state: MixState) {
  return state.stage !== 'complete' && (state.answers.length > 0 || state.draft !== null);
}

const needsReview = (r: Outcomes) => r.method !== 'independent' || r.solve !== 'independent';

type Evidence = Pick<FreshResult, 'skillId' | 'starter'> & {
  attempts: readonly Pick<FreshAttempt, 'outcome'>[];
};

/** A completed Fresh set can suggest a topic, never change the grade or unlock it. Newest receipt first. */
export function freshPriorities(history: readonly Evidence[]) {
  const tried = new Set<string>(), weak = new Set<string>();
  for (const result of history) {
    if (result.starter || tried.has(result.skillId) || !result.attempts.length) continue;
    tried.add(result.skillId);
    const lesson = freshSkills.find(skill => skill.id === result.skillId)?.lessonId;
    if (lesson && result.attempts.some(a => a.outcome && a.outcome !== 'independent')) weak.add(lesson);
  }
  return weak;
}

function choose(ids: string[], past: Receipt[], weak: ReadonlySet<string>) {
  const order = past.map(r => r.lessonId);
  const positions = new Map(order.map((id, index) => [id, index]));
  const picked: string[] = [];
  const sections = new Set<string>();
  // Start with the largest remaining sections; otherwise a ten-lesson
  // chapter can be left on its own for the last two sets.
  const remaining = new Map<string, number>();
  for (const id of ids) {
    const section = levelIdOf(id);
    if (!positions.has(id)) remaining.set(section, (remaining.get(section) ?? 0) + 1);
  }
  const size = (id: string) => remaining.get(levelIdOf(id)) ?? 0;
  const pool = ids.slice().sort((a, b) => size(b) - size(a));
  while (picked.length < 3 && pool.length) {
    const untried = pool.filter(id => !positions.has(id));
    // Complete a pass before repeating cases. When repeating, look at the oldest
    // alternatives first so one difficult topic cannot crowd out everything else.
    const options = untried.length ? untried : pool.slice().sort((a, b) => positions.get(a)! - positions.get(b)!)
      .slice(0, Math.max(1, pool.length - 3));
    const diverse = options.filter(id => !sections.has(levelIdOf(id)));
    const candidates = diverse.length ? diverse : options;
    // One targeted slot. Once the full bank has been seen, reserve the
    // first place for the oldest case and target mistakes second. Otherwise
    // a few hard cases can displace the rest of their chapter indefinitely.
    let priority: string | undefined;
    if (!picked.length && untried.length) {
      priority = [...weak].find(id => candidates.includes(id));
    } else if (picked.length === 1 && !untried.length) {
      priority = past.find(r => needsReview(r) && candidates.includes(r.lessonId))?.lessonId;
    }
    const chosen = priority ?? candidates[0];
    picked.push(chosen);
    sections.add(levelIdOf(chosen));
    pool.splice(pool.indexOf(chosen), 1);
  }
  return picked;
}

function begin(lessonIds: string[], id: string, past: Receipt[], replay: boolean): MixState {
  return { v: 1, id, lessonIds, replay, past, answers: [], stage: 'pick', draft: null };
}

export function firstMix(done: ReadonlySet<string>, weak: ReadonlySet<string>, id: string) {
  const eligible = eligibleLessons(done);
  return eligible.length < 2 ? null : begin(choose(eligible, [], weak), id, [], false);
}

export function nextMix(s: MixState, done: ReadonlySet<string>, weak: ReadonlySet<string>, revisit: boolean, id: string) {
  if (s.stage !== 'complete') return s;
  const ids = revisit ? mixResults(s).filter(needsReview).map(r => r.item.lessonId) : choose(eligibleLessons(done), s.past, weak);
  if (!ids.length || (!revisit && ids.length < 2)) return s;
  return begin(ids, id, s.past, ids.every(k => s.past.some(p => p.lessonId === k)));
}

const outcome = (a: Answer, correct: number): MixOutcome =>
  a.first === correct ? 'independent' : a.second === correct ? 'corrected' : 'revealed';

export function mixResults(s: MixState): (Outcomes & { item: MixCase })[] {
  if (s.stage !== 'complete') return [];
  return s.lessonIds.map((id, i) => {
    const item = bank.get(id)!;
    return {
      item,
      method: outcome(s.answers[2 * i], item.method.correct),
      solve: outcome(s.answers[2 * i + 1], item.solve.correct),
    };
  });
}

export function mixView(s: MixState) {
  const step = s.stage === 'pick' ? s.answers.length : s.answers.length - 1;
  const index = Math.floor(step / 2);
  const phase: 'solve' | 'method' = step % 2 ? 'solve' : 'method';
  const item = bank.get(s.lessonIds[index])!;
  const answer = s.answers[step];
  const pending = s.stage === 'pick' || s.stage === 'retry';
  const picked = pending ? s.draft : answer.second ?? answer.first;
  const verdict = pending ? 'pending' as const : s.stage === 'hint' ? 'retry' as const
    : picked === item[phase].correct ? 'correct' as const : 'revealed' as const;
  const retried = s.stage === 'retry' || answer?.second !== undefined;
  return { item, index, total: s.lessonIds.length, phase, picked, verdict, retried,
    excluded: retried ? answer.first : null, replay: s.replay };
}

function complete(s: MixState): MixState {
  const end = { ...s, stage: 'complete' } as const;
  const recent = mixResults(end).map(({ item, method, solve }) =>
    s.past.find(r => r.lessonId === item.lessonId) ?? { lessonId: item.lessonId, method, solve });
  return { ...end, past: [...s.past.filter(r => !s.lessonIds.includes(r.lessonId)), ...recent] };
}

export function moveMix(s: MixState, action: MixAction): MixState {
  if (s.stage === 'complete') return s;
  if (action.type === 'advance') {
    if (s.stage === 'hint') return { ...s, stage: 'retry' };
    if (s.stage !== 'settled') return s;
    return s.answers.length === s.lessonIds.length * 2 ? complete(s) : { ...s, stage: 'pick' };
  }
  if (s.stage !== 'pick' && s.stage !== 'retry') return s;
  const { item, phase, excluded } = mixView(s);
  if (action.type === 'pick') {
    const n = action.index;
    if (!Number.isInteger(n) || !item[phase].options[n] || n === s.draft || n === excluded) return s;
    return { ...s, draft: n };
  }
  if (s.draft === null) return s;
  const second = s.stage === 'retry';
  return {
    ...s,
    stage: !second && s.draft !== item[phase].correct ? 'hint' : 'settled',
    answers: second ? [...s.answers.slice(0, -1), { ...s.answers.at(-1)!, second: s.draft }]
      : [...s.answers, { first: s.draft }],
    draft: null,
  };
}

export const writeMix = (s: MixState) => JSON.stringify(s);
const validMark = (value: string) => value === 'independent' || value === 'corrected' || value === 'revealed';

/** Re-run at most six steps and a draft. Never trust a saved verdict, or store any question text. */
export function readMix(raw: string | null): MixState | null {
  if (raw === null) return null;
  if (raw.length > 8192) throw Error('Oversized mixed review');
  const s = JSON.parse(raw) as MixState;
  if (s?.v !== 1 || typeof s.id !== 'string' || !/^[a-z0-9-]{1,60}$/i.test(s.id)
    || typeof s.replay !== 'boolean' || !Array.isArray(s.lessonIds) || s.lessonIds.length < (s.replay ? 1 : 2)
    || s.lessonIds.length > 3 || new Set(s.lessonIds).size !== s.lessonIds.length || !s.lessonIds.every(id => bank.has(id))
    || !Array.isArray(s.past) || s.past.length > bank.size || new Set(s.past.map(r => r.lessonId)).size !== s.past.length
    || !s.past.every(r => bank.has(r.lessonId) && validMark(r.method) && validMark(r.solve))
    || (s.replay && !s.lessonIds.every(id => s.past.some(r => r.lessonId === id)))
    || !Array.isArray(s.answers) || s.answers.length > s.lessonIds.length * 2) throw Error('Invalid mixed review');
  let restored = begin(s.lessonIds, s.id, s.past, s.replay);
  const submit = (index: number) => moveMix(moveMix(restored, { type: 'pick', index }), { type: 'check' });
  for (const [i, answer] of s.answers.entries()) {
    restored = submit(answer.first);
    if (answer.second !== undefined || (i === s.answers.length - 1 && s.stage === 'retry')) {
      restored = moveMix(restored, { type: 'advance' });
      if (answer.second !== undefined) restored = submit(answer.second);
    }
    if (i < s.answers.length - 1 || s.stage === 'complete' || s.stage === 'pick') {
      restored = moveMix(restored, { type: 'advance' });
    }
  }
  if (s.draft !== null) restored = moveMix(restored, { type: 'pick', index: s.draft });
  if (writeMix(restored) !== raw) throw Error('Inconsistent mixed review');
  return restored;
}
