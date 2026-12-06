// A descriptive record, not a score or a prediction of readiness. Count each available
// practice-bank question once, using its latest saved outcome (lesson OR later practice).
import type { Memory } from '../practice/memory.ts';
import type { Item } from '../practice/bank.ts';

type Counts = { independent: number; assisted: number; revealed: number };
const zeros = (): Counts => ({ independent: 0, assisted: 0, revealed: 0 });

export function answerRecord(items: Pick<Item, 'key' | 'lessonId'>[], memory: Memory) {
  const counts = zeros();
  const byLesson = new Map<string, { lessonId: string; support: number; shown: number; seen: string }>();
  const seenKeys = new Set<string>();
  for (const { key, lessonId } of items) {
    const card = memory.cards[key];
    if (!card || !(card.last === 'independent' || card.last === 'assisted' || card.last === 'revealed') || seenKeys.has(key)) continue;
    seenKeys.add(key);
    counts[card.last]++;
    if (card.last === 'independent') continue;
    const row = byLesson.get(lessonId) ?? { lessonId, support: 0, shown: 0, seen: '' };
    row.support++;
    if (card.last === 'revealed') row.shown++;
    if (card.seen > row.seen) row.seen = card.seen;
    byLesson.set(lessonId, row);
  }
  // Biggest cluster of still-supported answers, then shown answers, then recency.
  // Stable sort preserves course order on a complete tie.
  const revisit = [...byLesson.values()].sort((a, b) => b.support - a.support || b.shown - a.shown || b.seen.localeCompare(a.seen))[0];
  return { counts, seen: seenKeys.size, revisit };
}
