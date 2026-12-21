import { dayKey, dayNumber } from '../session/streak.ts';

// Ungraded souvenir, not study history. Only one first choice per date and
// case, with a bounded 32-slot ring rather than a growing archive.
export const DAILY_RECEIPT_PREFIX = 'daily-lab/v1/';
export const DAILY_RECEIPT_LOCK = 'daily-lab/v1';
type Pick = 0 | 1 | 2;
type Key = { dayKey: string; id: string };
type Packet = Key & { pick: Pick };
type Store = { getItem(key: string): Promise<string | null>; setItem(key: string, value: string): Promise<void> };
const limit = 32;
const pickIsValid = (v: unknown): v is Pick => v === 0 || v === 1 || v === 2;
function calendarDay(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d, 12)) === value;
}
function valid<T extends { dayKey?: unknown; id?: unknown }>(key: T): key is T & Key {
  return calendarDay(key.dayKey) && typeof key.id === 'string' && /^[a-z0-9-]{1,60}$/.test(key.id);
}
function storageKey(key: Key) {
  const n = dayNumber(key.dayKey);
  return DAILY_RECEIPT_PREFIX + (((n % limit) + limit) % limit);
}
function parse(raw: string | null): Packet | undefined {
  if (!raw) return;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    const value = parsed as { dayKey?: unknown; id?: unknown; pick?: unknown };
    if (valid(value) && pickIsValid(value.pick)) return { dayKey: value.dayKey, id: value.id, pick: value.pick };
  } catch { /* Corrupt ungraded data must not display a made-up answer. */ }
}
function same(packet: Packet | undefined, target: Key): boolean {
  return !!packet && packet.dayKey === target.dayKey && packet.id === target.id;
}
export function createDailyReceipts(
  storage: Store,
  write: <T>(task: () => Promise<T>) => Promise<T>,
  deadlineMs = 1000,
) {
  let generation = 0;
  function within<T>(work: (isExpired: () => boolean, stop: Promise<undefined>) => Promise<T>): Promise<T | undefined> {
    let expired = false;
    let timeout: ReturnType<typeof setTimeout>;
    const stop = new Promise<undefined>(done => {
      timeout = setTimeout(() => { expired = true; done(undefined); }, deadlineMs);
    });
    return Promise.race([work(() => expired, stop), stop]).finally(() => clearTimeout(timeout));
  }
  return {
    // A reset must never take the optional writer while holding core progress
    // locks. Retire queued work in this runtime; clear persisted keys with
    // the core reset's existing atomic device batch.
    invalidateForReset() { generation++; },
    async load(target: Key): Promise<Pick | undefined> {
      if (!valid(target)) return;
      const at = generation;
      try {
        const raw = await within(() => storage.getItem(storageKey(target)));
        const packet = parse(raw ?? null);
        if (generation === at && packet && same(packet, target)) return packet.pick;
      } catch { /* A learner can still run the experiment without storage. */ }
    },
    async save(target: Key, pick: Pick): Promise<{ pick: Pick; saved: boolean; fresh: boolean }> {
      const unsaved = { pick, saved: false, fresh: true };
      if (!valid(target) || !pickIsValid(pick)) return unsaved;
      const at = generation;
      try {
        return (await within((expired, stop) => write(async () => {
          if (expired() || at !== generation) return unsaved;
          const slot = storageKey(target);
          const raw = await Promise.race([storage.getItem(slot), stop]);
          // Never initiate a write after the screen’s save deadline. An
          // already-sent native write remains scoped to this pinned receipt.
          if (expired() || at !== generation) return unsaved;
          const packet = parse(raw ?? null);
          if (packet && same(packet, target)) return { pick: packet.pick, saved: true, fresh: false };
          // A stale tab can never overwrite a newer day or another same-day
          // case. Even if a future catalog revision makes a case unavailable,
          // that previous daily receipt stays intact.
          if (packet && packet.dayKey >= target.dayKey) return unsaved;
          await storage.setItem(slot, JSON.stringify({ ...target, pick }));
          return at !== generation ? unsaved : { pick, saved: true, fresh: true };
        }))) ?? unsaved;
      } catch { return unsaved; }
    },
  };
}
