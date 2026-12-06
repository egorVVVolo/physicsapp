import { STORY_TRIES, type Outcome, type Phase } from './logic.ts';

type QuestionOption = { id: string; correct?: boolean };

/** Recover only graded information. A picked but unchecked answer must not alter retry or reveal state. */
export function resumeQuestion(
  options: readonly QuestionOption[],
  savedMisses: readonly string[] | undefined,
  outcome: Outcome | undefined,
  phase: Phase,
): { wrong: string[]; selected: string | null; status: 'answering' | 'retry' | 'right' | 'revealed' } {
  const validWrong = new Set(options.filter(option => !option.correct).map(option => option.id));
  const wrong = [...new Set((savedMisses ?? []).filter(id => validWrong.has(id)))];
  if (outcome === 'independent' || outcome === 'assisted') {
    return { wrong, selected: options.find(option => option.correct)?.id ?? null, status: 'right' };
  }
  if (outcome === 'revealed' || wrong.length >= (phase === 'check' ? 1 : STORY_TRIES)) {
    return { wrong, selected: wrong.at(-1) ?? null, status: 'revealed' };
  }
  // Replay the last graded hint before offering the remaining retry; never restore an unchecked pick.
  const lastMiss = wrong.at(-1);
  if (lastMiss !== undefined) return { wrong, selected: lastMiss, status: 'retry' };
  return { wrong, selected: null, status: 'answering' };
}
