import type { ExamCardScreen, Question } from '../content/types.ts';
import type { Outcome } from '../session/logic.ts';
import type { Item } from './bank.ts';
import { dueItems, nextReviewDay, type Memory } from './memory.ts';
import { whenText } from './review.ts';

export type PracticeItem = { key: string; lessonId: string; screen: Question | ExamCardScreen };
export type PracticeResult = { outcomes: Record<string, Outcome>; marks: Record<string, [number, number]>; wrong: Record<string, string[]> };

/** Use the same authored key for the two-mark renderer and for validating a saved score. */
export function pairedCheckOf(item: PracticeItem) {
  switch (item.key) {
    case 'position-graph/sled-tangent': return 'tangent';
    case 'motion-workout/same-speed-or-place': return 'catch';
    case 'one-clock/tray-transfer': return 'tray';
    case 'adding-vectors/scaled-route': return 'vector';
  }
}

/** A checked answer is evidence, an untouched question is not a failed answer. Exam parts have separate marks but no individual practice-memory cards. */
export function checkedSet(items: PracticeItem[], result: PracticeResult) {
  const graded: Item[] = [];
  const outcomes: Outcome[] = [];
  let unchecked = 0;
  let earned = 0, available = 0, marked = 0;
  const count = (key: string) => {
    const outcome = result.outcomes[key];
    if (!outcome) { unchecked++; return false; }
    outcomes.push(outcome);
    const mark = result.marks[key];
    if (mark) { marked++; earned += mark[0]; available += mark[1]; }
    return true;
  };
  for (const { key, lessonId, screen } of items) {
    if (screen.kind === 'examCard') {
      for (const part of screen.parts) count(`${key}.${part.id}`);
    } else if (count(key)) graded.push({ key, lessonId, screen });
  }
  return {
    graded, outcomes, unchecked, marked, examParts: outcomes.length - graded.length,
    complete: outcomes.length > 0 && unchecked === 0,
    marks: available ? [earned, available] as [number, number] : null,
  };
}

/** The earliest future date alone can hide a second, still-due set. */
export function practiceReviewLine(memory: Memory, bank: Item[], today: string): string {
  const due = dueItems(memory, bank, today).length;
  if (due) return `${due} ${due === 1 ? 'question' : 'questions'} still due today.`;
  const next = nextReviewDay(memory, bank, today);
  return next ? `Next review: ${whenText(next.day, today)}` : 'Nothing else due.';
}
