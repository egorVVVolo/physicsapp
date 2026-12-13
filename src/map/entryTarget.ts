import type { PuckState } from './states.ts';

/** A new link wins over a remembered row on resize. A fresh visit opens the learner's next lesson. */
export function mapEntryTarget(
  list: ReadonlyArray<{ id: string; levelId: string; state?: PuckState }>, next: string, level?: string, restoreId?: string,
): { home: number; entry: number; requested: number } {
  const nextAt = next ? list.findIndex(item => item.id === next) : -1;
  const home = nextAt >= 0 ? nextAt : Math.max(0, list.length - 1);
  // A learner can have an older draft or result beyond today's gate. Open
  // that playable row if the introduction is locked; still preview fully locked topics.
  const available = level ? list.findIndex(item => item.levelId === level && item.state !== 'locked') : -1;
  const requested = level === 'next' ? home : available >= 0 ? available
    : level ? list.findIndex(item => item.levelId === level) : -1;
  const restored = restoreId ? list.findIndex(item => item.id === restoreId) : -1;
  return { home, entry: requested >= 0 ? requested : restored >= 0 ? restored : home, requested };
}
