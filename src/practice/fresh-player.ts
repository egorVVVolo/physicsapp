// Route and input boundaries shared by the fresh player and the persistence layer.
// Nothing here imports React Native, storage or the legacy lesson bank.
import { isFreshSkillId, supportsFreshLesson } from '../content/practice/motion/fresh-skills.ts';
import { MECHANICS_ID } from '../content/courses.ts';
import { motionRefs } from '../content/motion/outline.ts';
import { checkMeasurement, hasMissingOrDifferentUnit } from '../session/measurement.ts';
import type { FreshItem, FreshSkillId } from './fresh-bank.ts';
import type { FreshDraft } from './fresh-state.ts';

type Source = 'me' | 'practice';
export type FreshLink = { kind: 'result'; resultId: string; from: Source }
  | { kind: 'resume'; sessionId: string; from: Source; skillId?: FreshSkillId; lessonId?: string }
  | { kind: 'start'; courseId: typeof MECHANICS_ID; skillId: FreshSkillId; from: Source; lessonId?: string; expectedCount?: number };

export function parseFreshLink(params: Record<string, string | string[] | undefined>): FreshLink | null {
  const { courseId, skillId, lessonId, sessionId, resultId, count, from = 'practice' } = params;
  if (from !== 'me' && from !== 'practice') return null;
  if (courseId !== undefined && courseId !== MECHANICS_ID) return null;
  if (skillId !== undefined && !isFreshSkillId(skillId)) return null;
  if (lessonId !== undefined && (typeof lessonId !== 'string' || !motionRefs.some(r => r.id === lessonId))) return null;
  if (skillId && lessonId && !supportsFreshLesson(skillId, lessonId)) return null;
  if (count !== undefined && count !== '1' && count !== '2' && count !== '3') return null;
  const validId = (id: unknown): id is string => typeof id === 'string' && /^f-[a-z0-9]+-[a-z0-9]+$/.test(id);
  if (resultId !== undefined) {
    return validId(resultId) && [sessionId, skillId, lessonId, courseId, count].every(v => v === undefined)
      ? { kind: 'result', resultId, from } : null;
  }
  if (sessionId !== undefined) return validId(sessionId) ? { kind: 'resume', sessionId, from, skillId, lessonId } : null;
  if (!courseId || !skillId) return null;
  return { kind: 'start', courseId, skillId, lessonId, from, expectedCount: count ? Number(count) : undefined };
}

export function submittedNumber(text: string): number | undefined {
  const value = text.trim().replace(/−/g, '-').replace(',', '.')
    .match(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i)?.[0];
  return value && Number.isFinite(Number(value)) ? Number(value) : undefined;
}

/** null is not a wrong answer. Missing/invalid units and stale option IDs cost no attempt. */
export function gradeFresh({ screen }: FreshItem, draft: FreshDraft): boolean | null {
  if (screen.kind === 'choice') {
    const picked = screen.options.find(option => option.id === draft.choice);
    return picked ? !!picked.correct : null;
  }
  const value = draft.value?.trim() ?? '';
  if (!('unit' in screen.answer) || submittedNumber(value) === undefined || hasMissingOrDifferentUnit(value, screen.answer.unit)) return null;
  return checkMeasurement(value, screen.answer);
}

export function practiceScore(outcomes: readonly (string | null)[], total: number) {
  if (outcomes.length < total) return `${outcomes.length} of ${total} checked`;
  return `${outcomes.filter(outcome => outcome === 'independent').length} of ${total} on your own`;
}
