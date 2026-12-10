import { motionRefs } from '../content/motion/outline.ts';
import type { Item } from './bank.ts';
import type { Memory } from './memory.ts';

export const MOTION_RETRY_MODE = 'retry-motion';
const titles = new Map(motionRefs.map(({ id, title }) => [id, title]));

/** An actual question from the registered finished bank, not a diagnosis or a new transfer problem. */
export function motionRetry(memory: Memory, bank: readonly Item[]) {
  const eligible = bank.flatMap(item => {
    const lessonTitle = titles.get(item.lessonId);
    const card = memory.cards[item.key];
    // Keep rubric responses in the library; this shortcut offers an automatically checked question.
    const rubric = item.screen.kind === 'response' && 'criterion' in item.screen.answer;
    return lessonTitle && card && card.last !== 'independent' && !rubric ? [{ item, lessonTitle, card }] : [];
  });
  // Try the question left longest; on the same day don't repeat a question ahead of one with fewer tries.
  eligible.sort((a, b) => a.card.seen.localeCompare(b.card.seen) || a.card.n - b.card.n);
  const first = eligible[0];
  return first && { item: first.item, lessonTitle: first.lessonTitle };
}
