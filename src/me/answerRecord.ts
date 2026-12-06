// A descriptive record, not a score or a prediction of readiness. Count each available
// practice-bank question once, using its latest saved outcome (lesson OR later practice).
import type { Memory } from '../practice/memory.ts';
import type { Item } from '../practice/bank.ts';

type Counts = { independent: number; assisted: number; revealed: number };
const zeros = (): Counts => ({ independent: 0, assisted: 0, revealed: 0 });

export function answerRecord(items: Pick<Item, 'key'>[], memory: Memory) {
  const counts = zeros();
  const seenKeys = new Set<string>();
  for (const { key } of items) {
    const card = memory.cards[key];
    if (!card || !(card.last === 'independent' || card.last === 'assisted' || card.last === 'revealed') || seenKeys.has(key)) continue;
    seenKeys.add(key);
    counts[card.last]++;
  }
  return { counts, seen: seenKeys.size };
}
