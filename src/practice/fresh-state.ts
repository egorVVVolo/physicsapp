// A set is one durable snapshot: no separate writes for an answer, its help flag or its exposure.
// Only IDs, bounded learner inputs and receipts go to disk; prompts and answers live in the bank.
import type { FreshSkillId } from './fresh-bank.ts';
import { dayKey } from '../session/streak.ts';
import { sameFreshAnswer } from './fresh-player.ts';

export const FRESH_KEY = 'progress/fresh/v1';
export type FreshDraft = { choice?: string; value?: string };
export type FreshOutcome = 'independent' | 'corrected' | 'assisted' | 'revealed' | 'incorrect';
export type FreshAttempt = {
  itemId: string; draft: FreshDraft; submitted?: FreshDraft; firstAnswer?: FreshDraft;
  checked: boolean; correct: boolean; checks: number; firstTryCorrect: boolean | null;
  usedHint: boolean; solutionSeen: boolean; solutionBeforeCorrect: boolean; outcome: FreshOutcome | null;
};
export type FreshSession = {
  sessionId: string; courseId: string; skillId: FreshSkillId; lessonId?: string; starter: boolean;
  startedAt: number; revision: number; itemIds: string[]; familyIds: string[]; index: number; attempts: FreshAttempt[];
};
export type FreshResult = FreshSession & { finishedAt: number; complete: boolean };
export type FreshState = {
  v: 1; seenFamilyIds: string[]; active: FreshSession | null; history: FreshResult[];
  pendingDay?: { at: number; localDay: string };
};

export type FreshAction =
  | { type: 'draft'; draft: FreshDraft }
  | { type: 'check'; draft: FreshDraft; correct: boolean }
  | { type: 'hint' | 'why' | 'retry' | 'next' | 'finish' };
export type FreshStart = {
  courseId: string; skillId: string; lessonId?: string; expectedCount?: number; registeredFinished?: ReadonlySet<string>;
};
export type FreshIdentity = { id: string; familyId: string; skillId: FreshSkillId; starter: boolean };
export type FreshIO = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
type Services = {
  lock: <T>(task: () => Promise<T>) => Promise<T>;
  registeredFinished: () => Promise<Set<string>>;
  select: (request: FreshStart & { registeredFinished: ReadonlySet<string>; seenFamilyIds: string[] }) => readonly FreshIdentity[];
  lookup: (id: string) => FreshIdentity | undefined;
  grade: (id: string, draft: FreshDraft) => boolean | null;
  credit: (date: Date) => Promise<unknown>;
  now?: () => number;
};

/** A stale screen or exhausted offer is different from a storage failure. Never auto-start a replacement. */
export class FreshConflict extends Error {
  constructor() { super('This practice set has changed.'); }
}
function requireCurrent(ok: unknown): asserts ok {
  if (!ok) throw new FreshConflict();
}
const identifier = (x: unknown): x is string => typeof x === 'string' && /^[a-z0-9][a-z0-9._:/-]{0,119}$/i.test(x);
const integer = (x: number) => Number.isSafeInteger(x) && x >= 0;
const uniqueIds = (ids: string[]) => Array.isArray(ids) && ids.every(identifier) && new Set(ids).size === ids.length;
const validDraft = (d?: FreshDraft): d is FreshDraft => !!d && typeof d === 'object' && !Array.isArray(d)
  && Object.keys(d).every(k => k === 'choice' || k === 'value')
  && (d.choice === undefined || identifier(d.choice)) && (d.value === undefined || (typeof d.value === 'string' && d.value.length <= 512))
  && !(d.choice !== undefined && d.value !== undefined);

function mark(a: FreshAttempt): FreshOutcome | null {
  if (!a.checks) return null;
  if (a.solutionBeforeCorrect) return 'revealed';
  if (!a.correct) return 'incorrect';
  if (a.usedHint) return 'assisted';
  return a.firstTryCorrect ? 'independent' : 'corrected';
}

function validAttempt(a: FreshAttempt, id: string, past: boolean): boolean {
  if (!a || a.itemId !== id || !validDraft(a.draft) || !integer(a.checks)
    || [a.checked, a.correct, a.usedHint, a.solutionSeen, a.solutionBeforeCorrect].some(value => typeof value !== 'boolean')
    || a.outcome !== mark(a) || (past && !a.checked)) return false;
  if (!a.checks) return !a.checked && !a.correct && !a.solutionSeen && !a.solutionBeforeCorrect
    && a.firstTryCorrect === null && a.submitted === undefined && a.firstAnswer === undefined;
  return validDraft(a.submitted) && validDraft(a.firstAnswer) && typeof a.firstTryCorrect === 'boolean'
    && a.firstTryCorrect === (a.checks === 1 && a.correct) && (!a.correct || a.checked)
    && (!a.solutionBeforeCorrect || a.solutionSeen) && (!a.solutionSeen || a.correct || a.solutionBeforeCorrect)
    && (!a.checked || (a.draft.choice === a.submitted.choice && a.draft.value === a.submitted.value));
}

function validSession(s: FreshSession, seen: Set<string>, past: boolean): boolean {
  if (!s || typeof s.sessionId !== 'string' || !/^f-[a-z0-9]+-[a-z0-9]+$/.test(s.sessionId)
    || !identifier(s.courseId) || !identifier(s.skillId) || (s.lessonId !== undefined && !identifier(s.lessonId))
    || !integer(s.revision) || !integer(s.startedAt) || !uniqueIds(s.itemIds) || !uniqueIds(s.familyIds)
    || s.itemIds.length !== s.familyIds.length || s.itemIds.length > 3 || typeof s.starter !== 'boolean'
    || (s.starter && s.itemIds.length !== 1) || !integer(s.index) || s.index >= s.itemIds.length
    || !Array.isArray(s.attempts) || s.attempts.length > s.index + 1 || s.attempts.length < s.index + (past ? 0 : 1)
    || !s.attempts.every((a, i) => validAttempt(a, s.itemIds[i], past || i < s.index))) return false;
  return s.familyIds.every((family, i) => i <= s.index ? seen.has(family) : past || !seen.has(family));
}

/** Unknown revisions and corrupt history block issuance. A deleted bank entry, however, must not erase a receipt. */
function readState(raw: string | null): FreshState {
  if (raw === null) return { v: 1, active: null, seenFamilyIds: [], history: [] };
  const state = JSON.parse(raw) as FreshState;
  if (state?.v !== 1 || !uniqueIds(state.seenFamilyIds) || !Array.isArray(state.history)) throw Error('Invalid practice history');
  const seen = new Set(state.seenFamilyIds), sessions = new Set<string>();
  for (const result of state.history) {
    if (!validSession(result, seen, true) || sessions.has(result.sessionId) || !integer(result.finishedAt)
      || result.complete !== (result.attempts.length === result.itemIds.length)) throw Error('Invalid practice result');
    sessions.add(result.sessionId);
  }
  if (state.active !== null && (!validSession(state.active, seen, false) || sessions.has(state.active.sessionId))) {
    throw Error('Invalid practice draft');
  }
  const due = state.pendingDay;
  if (due !== undefined && (!due || !/^\d{4}-\d{2}-\d{2}$/.test(due.localDay)
    || !state.history.some(r => r.complete && !r.starter && r.finishedAt === due.at))) throw Error('Invalid practice credit');
  return state;
}

// Include reserved families so an abandoned or active question is never advertised as new.
export function readFreshSnapshot(raw: string | null) {
  const { history, active, seenFamilyIds } = readState(raw);
  return { history, active, seenFamilyIds };
}

// Recommendations only need receipts. Reading them must not settle a pending day or reserve an item.
export function readFreshHistory(raw: string | null): readonly FreshResult[] {
  return readState(raw).history;
}

function blank(itemId: string): FreshAttempt {
  return { itemId, draft: {}, checks: 0, checked: false, correct: false, firstTryCorrect: null,
    usedHint: false, solutionSeen: false, solutionBeforeCorrect: false, outcome: null };
}

function finish(state: FreshState, s: FreshSession, finishedAt: number) {
  // While editing a retry the draft may not be the last submitted answer.
  const attempts = s.attempts.filter(a => a.checks > 0).map(a => ({ ...a, draft: a.submitted!, checked: true }));
  const complete = attempts.length === s.itemIds.length;
  state.history.unshift({ ...s, attempts, finishedAt, complete });
  state.active = null;
  if (complete && !s.starter) state.pendingDay = { at: finishedAt, localDay: dayKey(new Date(finishedAt)) };
}

/** All mutations use a fresh, private object read under the writer lock. No UI state is trusted as evidence. */
export function createFreshStore(io: FreshIO, services: Services) {
  const { lock, registeredFinished, select, lookup, grade, credit, now = Date.now } = services;
  let tail = Promise.resolve<unknown>(undefined);
  const write = (state: FreshState) => io.setItem(FRESH_KEY, JSON.stringify(state));
  // The receipt must be durable first. If interrupted here, replay only its original
  // date, never today's date. The shared day ledger is itself idempotent by date.
  const creditPendingDay = async (state: FreshState) => {
    if (state.pendingDay === undefined) return;
    const { at, localDay } = state.pendingDay;
    const instant = new Date(at);
    // Crossing time zones during recovery must not move credit to another local date.
    const date = dayKey(instant) === localDay ? instant : new Date(localDay + 'T12:00:00');
    if (dayKey(date) !== localDay) throw Error('Invalid completion date');
    await credit(date);
    delete state.pendingDay;
    await write(state);
  };
  const serialized = <T>(task: () => Promise<T>): Promise<T> => {
    const step = tail.then(() => lock(task));
    tail = step.catch(() => undefined);
    return step;
  };
  const run = (change?: (s: FreshState) => boolean | Promise<boolean>) => serialized(async () => {
    const state = readState(await io.getItem(FRESH_KEY));
    await creditPendingDay(state);
    if (change && await change(state)) {
      await write(state);
      await creditPendingDay(state);
    }
    return state;
  });
  const start = (req: FreshStart) => run(async state => {
    if (state.active) {
      requireCurrent(state.active.courseId === req.courseId && state.active.skillId === req.skillId);
      return false;
    }
    const items = select({ ...req, registeredFinished: await registeredFinished(), seenFamilyIds: state.seenFamilyIds });
    const itemIds = items.map(i => i.id), familyIds = items.map(i => i.familyId);
    requireCurrent(identifier(req.courseId) && (!req.lessonId || identifier(req.lessonId))
      && items.length > 0 && items.length <= 3 && uniqueIds(itemIds) && uniqueIds(familyIds)
      && (req.expectedCount === undefined || items.length === req.expectedCount)
      && (!items[0].starter || items.length === 1)
      && items.every(i => i.skillId === req.skillId && i.starter === items[0].starter && !state.seenFamilyIds.includes(i.familyId)));
    const at = now();
    state.active = {
      sessionId: 'f-' + at.toString(36) + '-' + Math.floor(Math.random() * 2 ** 48).toString(36),
      courseId: req.courseId, skillId: items[0].skillId, ...(req.lessonId && { lessonId: req.lessonId }),
      starter: items[0].starter, startedAt: at, revision: 0, itemIds, familyIds, index: 0, attempts: [blank(itemIds[0])],
    };
    state.seenFamilyIds.push(familyIds[0]);
    return true;
  });
  const act = ({ sessionId, revision }: FreshSession, action: FreshAction) => run(state => {
    if ((action.type === 'finish' || action.type === 'next') && state.history.some(r => r.sessionId === sessionId)) return false;
    const s = state.active;
    requireCurrent(s && s.sessionId === sessionId && s.revision === revision);
    const a = s.attempts[s.index];
    const requireItem = (index: number) => {
      const item = lookup(s.itemIds[index]);
      requireCurrent(item && item.familyId === s.familyIds[index] && item.skillId === s.skillId && item.starter === s.starter);
    };
    if (action.type !== 'finish') requireItem(s.index);
    switch (action.type) {
      case 'draft':
        requireCurrent(!a.checked && validDraft(action.draft));
        a.draft = { ...action.draft };
        break;
      case 'check':
        requireCurrent(!a.checked && validDraft(action.draft) && typeof action.correct === 'boolean'
          && grade(a.itemId, action.draft) === action.correct && !sameFreshAnswer(a.submitted, action.draft));
        a.draft = a.submitted = { ...action.draft };
        a.firstAnswer ??= a.submitted;
        a.firstTryCorrect ??= action.correct;
        a.checks++;
        a.correct = action.correct;
        a.checked = true;
        a.outcome = mark(a);
        break;
      case 'retry':
        requireCurrent(a.checked && !a.correct);
        a.checked = false;
        break;
      case 'hint':
        requireCurrent(!a.checked && !a.usedHint && !a.solutionSeen);
        a.usedHint = true;
        break;
      case 'why':
        requireCurrent(a.checked);
        a.solutionSeen = true;
        if (!a.correct) a.solutionBeforeCorrect = true;
        a.outcome = mark(a);
        break;
      case 'next':
        requireCurrent(a.checked);
        if (s.index + 1 === s.itemIds.length) finish(state, s, now());
        else {
          requireItem(++s.index);
          state.seenFamilyIds.push(s.familyIds[s.index]);
          s.attempts.push(blank(s.itemIds[s.index]));
        }
        break;
      case 'finish':
        finish(state, s, now());
        break;
    }
    s.revision++;
    return true;
  });
  // Reset must take the same outer lock before acquiring the streak writer,
  // but must not depend on parsing (or repairing) corrupt data it will delete.
  return {
    load: () => run(),
    // Merely visiting Home is not a study action. Validate the same packet
    // under the same lock but don't reconcile any pending credit or rewrite it.
    peek: () => serialized(async () => readState(await io.getItem(FRESH_KEY))),
    registeredFinished, start, act, resetProgressWith: serialized,
  };
}
