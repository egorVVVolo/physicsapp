import { FRESH_KEY, readFreshHistory, type FreshIO } from './fresh-state.ts';
import {
  eligibleLessons, firstMix, freshPriorities, moveMix, nextMix, readMix, writeMix, type MixAction, type MixState,
} from './mixed-review.ts';

export const MIXED_KEY = 'progress/mixed-review/v1';
export class MixChanged extends Error {}
export class MixDamaged extends Error {}
export type MixCommand = MixAction | { type: 'revisit' } | { type: 'another' };

const identity = () => Date.now().toString(36) + '-' + Math.floor(Math.random() * 2 ** 48).toString(36);

/** A review is an independent, bounded notebook. Never run Fresh's credit reconciliation when reading its hints. */
export function createMixedStore(
  io: FreshIO,
  serialize: <T>(task: () => Promise<T>) => Promise<T>,
  finished: () => Promise<Set<string>>,
) {
  async function hints() {
    try {
      return freshPriorities(readFreshHistory(await io.getItem(FRESH_KEY)));
    } catch {
      return new Set<string>(); // A missing hint source must not modify or block a separate review.
    }
  }
  async function current() {
    const raw = await io.getItem(MIXED_KEY);
    try { return readMix(raw); } catch { throw new MixDamaged(); }
  }
  const save = (s: MixState) => io.setItem(MIXED_KEY, writeMix(s));
  return {
    load: () => serialize(current),
    open: (restartDamaged = false) => serialize(async () => {
      const done = await finished();
      const lessons = eligibleLessons(done);
      if (lessons.length < 2) return { state: null, lessons };
      const stored = await current().catch((e: unknown) => {
        if (restartDamaged && e instanceof MixDamaged) return null;
        throw e;
      });
      if (stored && stored.lessonIds.every(id => done.has(id))) return { state: stored, lessons };
      const state = firstMix(done, await hints(), identity())!;
      await save(state);
      return { state, lessons };
    }),
    act: (previous: MixState, action: MixCommand) => serialize(async () => {
      const state = await current();
      const done = await finished();
      if (!state || eligibleLessons(done).length < 2 || !state.lessonIds.every(id => done.has(id))) throw new MixChanged();
      const next = action.type === 'another' || action.type === 'revisit'
        ? nextMix(previous, done, action.type === 'another' ? await hints() : new Set(), action.type === 'revisit', identity())
        : moveMix(previous, action);
      if (writeMix(state) === writeMix(next)) return state; // An acknowledgement may have been lost.
      if (writeMix(state) !== writeMix(previous)) throw new MixChanged();
      await save(next);
      return next;
    }),
  };
}
