import { lessons } from '../content/lessons.ts';
import type { Item } from './bank.ts';
import { dueItems, nextReviewDay, pickReview, type Memory } from './memory.ts';
import { whenText } from './review.ts';

export const questions = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

/** Count only the questions in the actual preview, not the whole eligible bank. */
export function reviewSelection(memory: Memory, bank: Item[], today: string) {
  const dueKeys = new Set(dueItems(memory, bank, today).map(it => it.key));
  const due = dueKeys.size;
  const set = pickReview(memory, bank, today);
  const next = nextReviewDay(memory, bank, today);
  const counts = new Map<string, number>();
  for (const { lessonId } of set) counts.set(lessonId, (counts.get(lessonId) ?? 0) + 1);
  const groups = [...counts].flatMap(([id, count]) => lessons[id] ? [{ id, count, title: lessons[id].title }] : []);

  const brief = {
    kind: bank.length === 0 ? 'empty' as const
      : due > 0 ? 'scheduled' as const
      : set.length > 0 ? 'optional' as const
      : 'caught-up' as const,
    due,
    setSize: set.length,
    dueInSet: set.filter(it => dueKeys.has(it.key)).length,
    topics: groups.map(group => group.title),
    next: next ? `${whenText(next.day, today)}, ${questions(next.count)}` : null,
  };
  return { brief, groups };
}

export function reviewBrief(memory: Memory, bank: Item[], today: string) {
  return reviewSelection(memory, bank, today).brief;
}

export type ReviewBrief = ReturnType<typeof reviewBrief>;

/** A future date is not the next review when today's pile needs another set. */
export function reviewTiming(brief: ReviewBrief): string | null {
  const remaining = brief.due - brief.dueInSet;
  if (remaining > 0) return `${remaining} more due today`;
  return brief.next ? 'Next review: ' + brief.next : null;
}

/** Availability text shared by the library, details and an old /practice/review link. */
export function reviewLine(brief: ReviewBrief): string {
  if (brief.kind === 'empty') return 'Finish a lesson first';
  if (brief.kind === 'caught-up') return brief.next ? `Next review: ${brief.next}` : 'All caught up';
  if (brief.kind === 'scheduled') {
    const backlog = brief.due > brief.dueInSet ? `${brief.due} due in total` : `${brief.dueInSet} due`;
    return `${questions(brief.setSize)} · ${backlog}`;
  }
  return `${questions(brief.setSize)} from your lessons`;
}
