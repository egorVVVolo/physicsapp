import { lessons } from '../content/lessons.ts';
import type { Item } from './bank.ts';
import { dueItems, nextReviewDay, pickReview, type Memory } from './memory.ts';
import { whenText } from './review.ts';

export const questions = (n: number) => `${n} ${n === 1 ? 'question' : 'questions'}`;

/** One honest snapshot from the same existing picker that runs /practice/review. */
export function reviewBrief(memory: Memory, bank: Item[], today: string) {
  const dueKeys = new Set(dueItems(memory, bank, today).map(it => it.key));
  const due = dueKeys.size;
  const set = pickReview(memory, bank, today);
  const next = nextReviewDay(memory, bank, today);
  const topics = [...new Set(set.map(it => it.lessonId))]
    .flatMap(id => lessons[id] ? [lessons[id].title] : []);

  return {
    kind: bank.length === 0 ? 'empty' as const
      : due > 0 ? 'scheduled' as const
      : set.length > 0 ? 'optional' as const
      : 'caught-up' as const,
    due,
    setSize: set.length,
    dueInSet: set.filter(it => dueKeys.has(it.key)).length,
    topics,
    next: next ? `${whenText(next.day, today)}, ${questions(next.count)}` : null,
  };
}

export type ReviewBrief = ReturnType<typeof reviewBrief>;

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
