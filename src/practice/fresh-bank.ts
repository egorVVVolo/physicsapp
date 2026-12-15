// Fresh practice is a finite catalogue, not a resampling of previously marked lesson screens.
// The caller owns draft recovery and holds the write lock when it rechecks the offer at launch.
import { freshSources, supportsFreshLesson } from '../content/practice/motion/fresh-skills.ts';
import { lessons } from '../content/lessons.ts';
import { pickables, questionOf } from '../content/mistakes.ts';
import { readyRefs } from '../session/progress.ts';
import { FRESH_COURSE_ID, freshBank as motionItems, freshSkills, type FreshItem, type FreshSkillId } from '../content/practice/motion/fresh-items.ts';
import { forcesItems } from '../content/practice/fresh-forces.ts';
import { momentumItems } from '../content/practice/fresh-momentum.ts';
import { energyItems } from '../content/practice/fresh-energy.ts';
import { fluidsItems } from '../content/practice/fresh-fluids.ts';
import { materialsItems } from '../content/practice/fresh-materials.ts';
import type { Run } from '../session/logic.ts';
import { responseMissCue } from '../session/measurement.ts';
import { unresolvedAt } from './fresh-evidence.ts';
import { bankOf } from './bank.ts';
import { dueItems, weakSpots, type Memory } from './memory.ts';

export { FRESH_COURSE_ID, type FreshItem, type FreshSkillId };
export const freshBank: readonly FreshItem[] = [
  ...motionItems, ...forcesItems, ...momentumItems, ...energyItems, ...fluidsItems, ...materialsItems,
];

export type FreshQuery = {
  courseId: string;
  skillId?: string;
  lessonId?: string;
  registeredFinished: ReadonlySet<string>;
  seenFamilyIds: Iterable<string>;
  memory?: Memory;
  today?: string;
  lastRuns?: Readonly<Record<string, Run | undefined>>;
  lastPractised?: Partial<Record<FreshSkillId, number>>;
  /** Caller deduplicates checks by item, not timestamp: several answers can share one receipt. */
  independentAt?: Partial<Record<FreshSkillId, readonly number[]>>;
  lastMissAt?: Partial<Record<FreshSkillId, number>>;
};

export type FreshOffer = {
  skillId: FreshSkillId;
  title: string;
  count: 1 | 2 | 3;
  reason: string;
  starter: boolean;
};

export function freshItem(id: string): FreshItem | undefined {
  return freshBank.find(it => it.id === id);
}

export function freshSkillTitle(id: FreshSkillId): string;
export function freshSkillTitle(id: string): string | undefined;
export function freshSkillTitle(id: string): string | undefined {
  return freshSkills.find(skill => skill.id === id)?.title;
}

export function freshTakeaway(id: FreshSkillId) {
  return freshSkills.find(skill => skill.id === id)?.takeaway;
}

export function freshSkillForLesson(id: string): FreshSkillId | undefined {
  return freshSkills.find(skill => skill.lessonId === id)?.id;
}

export function freshSkillForQuestion(key: string): FreshSkillId | undefined {
  return freshSkills.find(skill => freshSources[skill.id].includes(key))?.id;
}

type Candidate = { offer: FreshOffer; items: FreshItem[] };

function available(query: FreshQuery): Candidate[] {
  const { courseId, skillId, lessonId } = query;
  if (courseId !== FRESH_COURSE_ID) return [];
  const registeredFinished = new Set(readyRefs.filter(({ r }) => query.registeredFinished.has(r.id)).map(({ r }) => r.id));
  // A Me link supplies context, never a bank key. A stale/foreign link must not consume the starter.
  if (lessonId !== undefined && !registeredFinished.has(lessonId)) return [];
  const seen = new Set(query.seenFamilyIds);
  const candidates: Candidate[] = [];
  for (const skill of freshSkills) {
    if (skillId !== undefined && skillId !== skill.id) continue;
    if (lessonId !== undefined && !supportsFreshLesson(skill.id, lessonId)) continue;
    const items: FreshItem[] = [];
    for (const it of freshBank) {
      if (it.skillId !== skill.id || !it.courseIds.includes(courseId) || seen.has(it.familyId)) continue;
      if (it.starter ? registeredFinished.size > 0 : !it.prerequisites.every(id => registeredFinished.has(id))) continue;
      seen.add(it.familyId);
      items.push(it);
      if (items.length === 3) break;
    }
    if (!items.length) continue;
    const starter = items[0].starter;
    const reason = starter ? 'Try one question before your first lesson.' : skill.reason;
    const count = items.length === 3 ? 3 : items.length === 2 ? 2 : 1;
    candidates.push({ offer: { skillId: skill.id, title: skill.title, count, reason, starter }, items });
  }

  return candidates.length < 2 ? candidates : ranked(candidates, query, registeredFinished);
}

// Older memory records have local calendar days, not instants. A newer precise lesson or practice
// timestamp supersedes them. Keep all copy neutral even when the evidence changes the order.
function localStart(day: string): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d).valueOf();
}

function ranked(candidates: Candidate[], query: FreshQuery, finished: Set<string>) {
  const { memory, today } = query;
  const weak = new Set<FreshSkillId>(), due = new Set<FreshSkillId>();
  const lastMiss = { ...query.lastMissAt };
  const signal = (id: FreshSkillId, at: number) => {
    if (Number.isFinite(at)) lastMiss[id] = Math.max(lastMiss[id] ?? 0, at);
  };
  if (memory) {
    const bank = bankOf(finished);
    const slips = memory.slips.filter(s => {
      const [lessonId, qid] = s.key.split('/');
      if (!finished.has(lessonId) || !qid || s.key !== lessonId + '/' + qid) return false;
      const source = questionOf(lessons[lessonId], qid);
      return source && pickables(source).some(p => p.mistake === s.mistake);
    });
    const repeated = new Set(weakSpots({ ...memory, slips }, bank).map(s => s.mistake));
    for (const slip of slips) {
      const id = freshSkillForQuestion(slip.key);
      if (!id) continue;
      signal(id, localStart(slip.day));
      if (repeated.has(slip.mistake)) weak.add(id);
    }
    if (today) for (const item of dueItems(memory, bank, today)) {
      const id = freshSkillForQuestion(item.key);
      if (id) due.add(id);
    }
  }
  for (const { offer: { skillId: id } } of candidates) {
    for (const key of freshSources[id]) {
      const [lessonId, qid] = key.split('/');
      if (!finished.has(lessonId)) continue;
      const at = unresolvedAt(qid, query.lastRuns?.[lessonId], memory?.cards[key]);
      if (at !== undefined) signal(id, at);
    }
  }
  function priority({ offer: { skillId: id } }: Candidate) {
    const successes = query.independentAt?.[id]?.filter(at => at > (lastMiss[id] ?? 0));
    if (successes && successes.length >= 2) return -1;
    return weak.has(id) ? 2 : due.has(id) ? 1 : 0;
  }
  const latest = (c: Candidate) => query.lastRuns?.[c.items[0].lessonId]?.at ?? 0;
  const practised = (c: Candidate) => query.lastPractised?.[c.offer.skillId] ?? 0;
  // Stable sort preserves catalogue order when no evidence distinguishes two topics.
  return candidates.sort((a, b) => priority(b) - priority(a)
    || (!priority(a) ? latest(b) - latest(a) : 0)
    || practised(a) - practised(b));
}

export function freshOffers(query: FreshQuery): FreshOffer[] {
  return available(query).map(candidate => candidate.offer);
}

export function freshOffer(query: FreshQuery): FreshOffer | null {
  return available(query)[0]?.offer ?? null;
}

export function freshItems(query: FreshQuery): FreshItem[] {
  return available(query)[0]?.items ?? [];
}

/** A checked miss may get a specific cue. Do not expose a target or identify a diagnosis on the menu. */
export function freshFeedback(item: FreshItem, answer?: string | number): string {
  const screen = item.screen;
  if (screen.kind === 'choice') return screen.options.find(o => o.id === answer)?.hint ?? item.hint;
  const raw = typeof answer === 'number' ? answer + ' ' + screen.answer.unit : answer;
  return raw ? responseMissCue(screen, raw) ?? item.hint : item.hint;
}
