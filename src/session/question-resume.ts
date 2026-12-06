import { STORY_TRIES, type Outcome, type Phase } from './logic.ts';

type QuestionOption = { id: string; correct?: boolean };

/** Recover only graded information. A picked but unchecked answer must not alter retry or reveal state. */
export function resumeQuestion(
  options: readonly QuestionOption[],
  savedMisses: readonly string[] | undefined,
  outcome: Outcome | undefined,
  phase: Phase,
): { wrong: string[]; selected: string | null; status: 'answering' | 'right' | 'revealed' } {
  const validWrong = new Set(options.filter(option => !option.correct).map(option => option.id));
  const wrong = [...new Set((savedMisses ?? []).filter(id => validWrong.has(id)))];
  if (outcome === 'independent' || outcome === 'assisted') {
    return { wrong, selected: options.find(option => option.correct)?.id ?? null, status: 'right' };
  }
  if (outcome === 'revealed' || wrong.length >= (phase === 'check' ? 1 : STORY_TRIES)) {
    return { wrong, selected: wrong.at(-1) ?? null, status: 'revealed' };
  }
  // With a retry left, reopen the unanswered question with previously tried targets disabled.
  return { wrong, selected: null, status: 'answering' };
}
