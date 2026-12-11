import { freshItem, freshItems } from './fresh-bank.ts';
import { gradeFresh } from './fresh-player.ts';
import { createFreshStore, FRESH_KEY, type FreshIO } from './fresh-state.ts';

/** Instantiated once by session/storage. Web Locks extend the in-process write queue across tabs. */
export function createFreshPractice(
  io: FreshIO,
  registeredFinished: () => Promise<Set<string>>,
  credit: (finishedAt: Date) => Promise<unknown>,
) {
  return createFreshStore(io, {
    registeredFinished, credit, select: freshItems, lookup: freshItem,
    grade: (id, draft) => {
      const item = freshItem(id);
      return item ? gradeFresh(item, draft) : null;
    },
    lock: task => typeof navigator !== 'undefined' && navigator.locks
      ? navigator.locks.request(FRESH_KEY, task) : task(),
  });
}
