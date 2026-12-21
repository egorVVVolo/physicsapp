import { DAILY_RECEIPT_PREFIX } from '../daily/receipt.ts';

// An optional experiment, never a lesson attempt. Nothing here creates a profile,
// enrols a learner, marks a lesson, changes a streak or populates Practice.
export const APP_TOUR_KEY = 'app-tour/v2';
export const APP_GUIDE_KEY = 'app-guide/v1';
export const FIRST_FLIGHT_KEY = 'first-flight/v1';
export type FlightPrediction = 'drop' | 'launch' | 'tie';
export type FlightState = FlightPrediction | null | 'done';

type Device = {
  getAllKeys(): Promise<readonly string[]>;
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
};
type Writer = <T>(task: () => Promise<T>) => Promise<T>;

// Optional device checks must not leave Home or a reset waiting on
// storage or a lock held by a suspended tab. Late results cannot navigate.
function optional<T>(task: Promise<T>, fallback: T): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const deadline = new Promise<T>(resolve => { timer = setTimeout(() => resolve(fallback), 500); });
  return Promise.race([task, deadline]).finally(() => clearTimeout(timer));
}

// The tour has its own lifecycle. A previous pilot, settings change or real
// study record must never silence the new guide. An unreadable store must
// never trap someone here or become authority to change their study record.
export function createAppGuide(io: Pick<Device, 'getItem' | 'setItem'>, key = APP_GUIDE_KEY) {
  let closed = false;
  return {
    async open() {
      if (closed) return false;
      const unseen = await optional(io.getItem(key).then(v => v === null, () => false), false);
      return unseen && !closed;
    },
    dismiss() {
      if (closed) return;
      closed = true;
      void io.setItem(key, 'done').catch(() => undefined);
    },
  };
}

function isPrediction(value: string | null): value is FlightPrediction {
  return value === 'drop' || value === 'launch' || value === 'tie';
}

export function createFirstFlight(io: Device, write: Writer) {
  let dismissed = false;
  let unsaved: FlightPrediction | null = null;

  // A retired lesson, an unparseable draft or a single old setting is still a
  // returning device. Don't attempt to parse or repair anyone else's records.
  async function inspect(): Promise<FlightState> {
    const [all, value] = await Promise.all([io.getAllKeys(), io.getItem(FIRST_FLIGHT_KEY)]);
    const keys = all.filter(k => k !== APP_GUIDE_KEY && k !== APP_TOUR_KEY && !k.startsWith(DAILY_RECEIPT_PREFIX));
    if (!keys.length && value === null) return null;
    if (keys.length === 1 && keys[0] === FIRST_FLIGHT_KEY && isPrediction(value)) return value;
    return 'done';
  }

  async function open(): Promise<FlightState> {
    if (dismissed) return 'done';
    const value = await inspect().catch(() => 'done' as const);
    return dismissed ? 'done' : value ?? unsaved;
  }

  // Check again under the device's writer lock. A stale browser tab must
  // neither undo a skip nor replace a prediction already made in another tab.
  async function predict(choice: FlightPrediction): Promise<FlightState> {
    if (dismissed) return 'done';
    // Switching tabs can be faster than a device write or a Web Lock.
    const pending = unsaved ??= choice;
    return write(async () => {
      const current = await inspect();
      if (dismissed) return 'done' as const;
      if (current !== null) {
        unsaved = null;
        return current;
      }
      try {
        await io.setItem(FIRST_FLIGHT_KEY, pending);
        unsaved = null;
      } catch { /* resume the prediction from memory */ }
      return pending;
    }).catch(() => 'done' as const);
  }

  // If another tab has begun studying, show its current Home recommendation
  // instead of auto-starting lesson one. A full disk needn't trap a new user.
  async function dismiss(): Promise<boolean> {
    if (dismissed) return false;
    dismissed = true;
    return write(async () => {
      if (await inspect() === 'done') return false;
      try { await io.setItem(FIRST_FLIGHT_KEY, 'done'); } catch { /* dismissed for this session */ }
      return true;
    }).catch(() => false);
  }

  // A reset must clear a prediction, not turn an upgraded device into a
  // new install. If settings remain they already identify a returning user.
  async function reset(previous: readonly string[], removed: readonly string[]) {
    const removedStudy = removed.filter(k => !k.startsWith(DAILY_RECEIPT_PREFIX));
    const lastRecord = removedStudy.length > 0 && removedStudy.length === previous.filter(
      k => k !== APP_GUIDE_KEY && k !== APP_TOUR_KEY && !k.startsWith(DAILY_RECEIPT_PREFIX),
    ).length;
    if (!lastRecord && !previous.includes(FIRST_FLIGHT_KEY) && !unsaved) return;
    dismissed = true;
    unsaved = null;
    await write(async () => {
      const current = await io.getItem(FIRST_FLIGHT_KEY);
      if (!isPrediction(current) && !(lastRecord && current === null)) return;
      try {
        await io.setItem(FIRST_FLIGHT_KEY, 'done');
      } catch {
        if (isPrediction(current)) await io.removeItem(FIRST_FLIGHT_KEY);
      }
    }).catch(() => undefined); // optional presentation state cannot block a course reset
  }

  return {
    open: () => optional(open(), 'done'),
    predict,
    dismiss: () => optional(dismiss(), false),
    reset: (previous: readonly string[], removed: readonly string[]) => optional(reset(previous, removed), undefined),
  };
}
