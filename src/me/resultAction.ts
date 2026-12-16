import { MECHANICS_ID } from '../content/courses.ts';
import { lessonStartHref } from '../content/lesson-routes.ts';
import { freshOffer, freshSkillForLesson, freshSkillForQuestion } from '../practice/fresh-bank.ts';
import type { FreshSession, FreshState } from '../practice/fresh-state.ts';
import type { SecondLookRecords } from '../practice/second-look.ts';
import { checkForPart, type QuickCheck } from './quickChecks.ts';
import { practiceSignals } from '../practice/practiceSignals.ts';
import type { CourseState } from '../session/useCourseState.ts';
import type { LevelEvidence, LessonEvidence } from './lessonEvidence.ts';
import { trails } from './skillTrail.ts';
import { recommendationAt } from './recommendation-receipt.ts';
import { practiceSignal } from './practiceSignal.ts';
import type { ResultsView } from './resultPages.ts';

export type ResultPractice = {
  registeredFinished: ReadonlySet<string>;
  fresh: Pick<FreshState, 'seenFamilyIds' | 'history'> & {
    active: Pick<FreshSession, 'courseId' | 'skillId' | 'starter' | 'lessonId' | 'sessionId'> | null;
  };
};
export type ResultAction = {
  title?: string;
  cue?: string;
  label: string;
  compactLabel?: string;
  href: ReturnType<typeof lessonStartHref>
    | { pathname: '/quick-check'; params: { item: string } }
    | { pathname: '/notebook'; params: { card: string } }
    | { pathname: '/practice/[mode]'; params: { mode: 'fresh'; from: 'me' } & Record<string, string> };
};

function lesson(row: LessonEvidence, name = row.title): ResultAction {
  const verb = row.status === 'in-progress' || row.retrying ? 'Continue'
    : row.status === 'completed' ? 'Replay' : 'Start';
  return { label: verb + ' ' + name, href: lessonStartHref(row.id, 'me') };
}

function card(row: LessonEvidence, label = 'Open card: ' + row.title): ResultAction {
  return { label, href: { pathname: '/notebook', params: { card: row.id } } };
}

/** A target comes from a specific saved answer, never a percentage. With no
 * such evidence, use the actual checkpoint or an earned notebook card. */
export function resultAction(
  levels: readonly LevelEvidence[], level: LevelEvidence, view: ResultsView,
  state: Pick<CourseState, 'memory' | 'lastRuns'>, practice: ResultPractice | null, closed?: SecondLookRecords,
): ResultAction | null {
  if (view.kind === 'all') return null;
  const completed = level.lessons.filter(row => row.status === 'completed');
  const detail = view.kind === 'detail' ? completed.find(row => row.id === view.lessonId) : undefined;
  if (view.kind === 'detail' && !detail) return null;
  const signal = practiceSignal(level, state, {
    skillForQuestion: freshSkillForQuestion, skillForLesson: freshSkillForLesson,
    signals: practice ? practiceSignals(practice.fresh.history) : undefined,
    lessonId: detail?.id, closed,
  });
  const source = signal && completed.find(row => row.id === signal.lessonId);
  if (signal && source) {
    const { title, cue, freshSkillId: skillId, lessonId } = signal;
    if (skillId && practice) {
      const { active, seenFamilyIds } = practice.fresh;
      const params = { mode: 'fresh', from: 'me', skillId, lessonId } as const;
      if (active && !active.starter && active.courseId === MECHANICS_ID && active.skillId === skillId
        && (!active.lessonId || active.lessonId === lessonId)) {
        return { title, cue, label: 'Continue practice',
          href: { pathname: '/practice/[mode]', params: { ...params, sessionId: active.sessionId } } };
      }
      const offer = !active && freshOffer({
        courseId: MECHANICS_ID, skillId, lessonId, registeredFinished: practice.registeredFinished, seenFamilyIds,
      });
      if (offer && !offer.starter) {
        return { title, cue, label: 'Try ' + offer.count + ' new ' + (offer.count === 1 ? 'question' : 'questions'),
          compactLabel: 'Practise ' + title.toLowerCase(),
          href: { pathname: '/practice/[mode]', params: { ...params, courseId: MECHANICS_ID, count: String(offer.count) } } };
      }
    }
    // A mixed workout may point back to a different lesson. An unearned
    // notebook link would silently land on the first available card.
    const anchor = level.lessons.find(row => freshSkillForLesson(row.id) === signal.skillId)?.id
      ?? trails[level.id]?.find(skill => skill.keys.includes(signal.sourceKey))?.lesson;
    const earned = completed.find(row => row.id === anchor);
    const target = earned && !source.retrying
      ? card(earned, earned === detail ? 'Review formula card' : undefined)
      : lesson(source, detail ? 'lesson' : source.title);
    return { title, cue, ...target };
  }
  // Only a complete, readable receipt can offer a follow-up here. A later
  // independent review clears it, and an unfinished lesson keeps its place.
  if (detail || !level.lessons.some(row => row.status === 'in-progress' || row.retrying)) {
    let pick: { check: QuickCheck; at: number } | undefined;
    for (const row of detail ? [detail] : completed) {
      if (row.retrying || !row.score) continue;
      for (const part of row.score.parts) {
        if (part.earned >= part.available) continue;
        const key = row.id + '/' + part.id;
        const check = checkForPart(key);
        if (!check) continue;
        const at = recommendationAt(row.id, part.id, state.lastRuns[row.id], state.memory.cards[key], closed);
        if (at !== undefined && (!pick || at > pick.at)) pick = { check, at };
      }
    }
    if (pick) return { label: pick.check.action, href: { pathname: '/quick-check', params: { item: pick.check.id } } };
  }
  if (detail) return detail.retrying || !detail.score ? lesson(detail, 'lesson') : card(detail, 'Review formula card');

  // A locked section points only at the first unfinished prerequisite.
  // Never send a learner into a locked neighbour of an old saved draft.
  const next = level.unlockBy ? levels.find(topic => topic.done < topic.total) : level;
  const upcoming = next?.lessons.find(row => row.status === 'in-progress')
    ?? (!level.unlockBy ? completed.find(row => row.retrying) : undefined)
    ?? next?.lessons.find(row => row.status === 'not-started');
  if (upcoming) return lesson(upcoming);
  if (!completed.length) return null;
  return completed.length === 1 ? card(completed[0]) : card(completed[0], 'Review ' + level.title + ' cards');
}
