// Route and input boundaries shared by the fresh player and the persistence layer.
// Nothing here imports React Native, storage or the legacy lesson bank.
import { isFreshSkillId, supportsFreshLesson } from '../content/practice/motion/fresh-skills.ts';
import { MECHANICS_ID } from '../content/courses.ts';
import { course } from '../content/course.ts';
import { checkMeasurement, hasMissingOrDifferentUnit } from '../session/measurement.ts';
import type { FreshItem, FreshSkillId } from './fresh-bank.ts';
import type { FreshAttempt, FreshDraft } from './fresh-state.ts';

type Source = 'me' | 'practice';
export type FreshLink = { kind: 'result'; resultId: string; from: Source }
  | { kind: 'resume'; sessionId: string; from: Source | 'home'; skillId?: FreshSkillId; lessonId?: string }
  | { kind: 'start'; courseId: typeof MECHANICS_ID; skillId: FreshSkillId; from: Source; lessonId?: string; expectedCount?: number };

export function parseFreshLink(params: Record<string, string | string[] | undefined>): FreshLink | null {
  const { courseId, skillId, lessonId, sessionId, resultId, count, from = 'practice' } = params;
  const validId = (id: unknown): id is string => typeof id === 'string' && /^f-[a-z0-9]+-[a-z0-9]+$/.test(id);
  if (from === 'home') {
    // A Home link represents a single existing draft, never issuance or history.
    return validId(sessionId) && [resultId, skillId, lessonId, courseId, count].every(v => v === undefined)
      ? { kind: 'resume', sessionId, from } : null;
  }
  if (from !== 'me' && from !== 'practice') return null;
  if (courseId !== undefined && courseId !== MECHANICS_ID) return null;
  if (skillId !== undefined && !isFreshSkillId(skillId)) return null;
  if (lessonId !== undefined && (typeof lessonId !== 'string' || !course.levels.some(level => level.lessons.some(r => r.ready && r.id === lessonId)))) return null;
  if (skillId && lessonId && !supportsFreshLesson(skillId, lessonId)) return null;
  if (count !== undefined && count !== '1' && count !== '2' && count !== '3') return null;
  if (resultId !== undefined) {
    return validId(resultId) && [sessionId, skillId, lessonId, courseId, count].every(v => v === undefined)
      ? { kind: 'result', resultId, from } : null;
  }
  if (sessionId !== undefined) return validId(sessionId) ? { kind: 'resume', sessionId, from, skillId, lessonId } : null;
  if (!courseId || !skillId) return null;
  return { kind: 'start', courseId, skillId, lessonId, from, expectedCount: count ? Number(count) : undefined };
}

export function showFreshEvidence(visual: FreshItem['visual'], attempt: Pick<FreshAttempt, 'correct' | 'checked' | 'solutionSeen'>) {
  // A worked diagram can move a load or supply the unknown. Restore the original
  // apparatus for an editable retry. Keep Motion’s deliberate worked-trace overlays.
  const apparatus = visual && visual.kind !== 'position' && visual.kind !== 'route';
  return attempt.correct || (attempt.solutionSeen && (attempt.checked || !apparatus));
}

const numericPrefix = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i;
const normalise = (text: string) => text.trim().replace(/−/g, '-').replace(',', '.');

export function submittedNumber(text: string): number | undefined {
  const value = normalise(text).match(numericPrefix)?.[0];
  return value && Number.isFinite(Number(value)) ? Number(value) : undefined;
}

/** Only the requested format matters here. Do not query the correct value before Check. */
export function freshEntryError(text: string, unit: string): string | undefined {
  const tail = normalise(text).replace(numericPrefix, '').trim();
  if (submittedNumber(text) === undefined || /^[+\-.,\d×*]/.test(tail)) return 'Enter one number followed by ' + unit + '.';
  if (!tail) return 'Add the unit ' + unit + '.';
  if (hasMissingOrDifferentUnit(text, unit)) return 'Use ' + unit + ' as the unit.';
}

/** Call after format validation. Extra spaces, decimals or a different spelling of the same unit aren't a retry. */
export function sameFreshAnswer(previous: FreshDraft | undefined, draft: FreshDraft) {
  if (previous?.choice !== undefined) return previous.choice === draft.choice;
  if (!previous?.value || !draft.value) return false;
  const number = submittedNumber(previous.value);
  return number !== undefined && number === submittedNumber(draft.value);
}

/** null is not a wrong answer. Missing/invalid units and stale option IDs cost no attempt. */
export function gradeFresh({ screen }: FreshItem, draft: FreshDraft): boolean | null {
  if (screen.kind === 'choice') {
    const picked = screen.options.find(option => option.id === draft.choice);
    return picked ? !!picked.correct : null;
  }
  const value = draft.value?.trim() ?? '';
  if (!('unit' in screen.answer) || freshEntryError(value, screen.answer.unit)) return null;
  return checkMeasurement(value, screen.answer);
}

export function practiceScore(outcomes: readonly (string | null)[], total: number) {
  if (outcomes.length < total) return `${outcomes.length} of ${total} checked`;
  return `${outcomes.filter(outcome => outcome === 'independent').length} of ${total} on your own`;
}
