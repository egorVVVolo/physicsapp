// Progress is kept on the device (in the browser: localStorage). The only file that touches storage.
import { createReboundStore } from './knowledge/rebound';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import type { Lesson } from '@/content/types';
import type { LessonState, Run, SavedProgress } from './logic';
import { readProgressPacket } from './read-progress';
import { APP_TOUR_KEY, createAppGuide, createFirstFlight, FIRST_FLIGHT_KEY } from './first-flight';
import { isSessionKey } from './exam';
import { addDay, dayKey, emptyStreak, parseStreak, type Streak } from './streak';
import type { Entry, Queue } from '@/practice/review';
import { parseMemory, type Memory } from '@/practice/memory';
import { createTutorVisitStore } from '@/tutor/visit';
import { createReadinessStore } from '@/practice/readiness';
import { createMixedStore } from '@/practice/mixed-storage';
import { createSecondLookStore, readRetiredChecks, secondLook, type SecondLookState } from '@/practice/second-look';
import { lessons } from '@/content/lessons';
import { createFieldworkStore, FIELDWORK_KEY, type FieldworkId } from '../fieldwork/state';
import { createClaimStore, CLAIM_KEY } from '../fieldwork/claimState';
import { createGraphStore, GRAPH_KEY } from '../fieldwork/graphState';
import { FIELDWORK_LESSONS, readFieldworkCourseLink } from '../fieldwork/lesson';
import { createDailyReceipts, DAILY_RECEIPT_LOCK, DAILY_RECEIPT_PREFIX } from '@/daily/receipt';
import { createFreshPractice } from '@/practice/fresh-storage';
import { createAdaptiveVelocityPilotStore } from '@/practice/adaptive-velocity-resume';

import { createLiftTransferStore, LIFT_TRANSFER_KEY } from '@/practice/lift-transfer';

// Serialize same-origin browser tabs where Web Locks are available. The store
// also serializes writes within a single native or browser runtime.
export const liftTransfer = createLiftTransferStore(AsyncStorage, task =>
  Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.locks
    ? navigator.locks.request(LIFT_TRANSFER_KEY, task)
    : task(),
);

const key = (lessonId: string) => `progress/v2/${lessonId}`;
const runsKey = (lessonId: string) => `runs/v1/${lessonId}`;
type LessonBatch = ReadonlyMap<string, string | null>;

/** One native round trip for Home and Learn's progress and run records, scoped to this
 * focus. A failed batch is ambiguous: fall back to individual reads so a
 * missing run cannot mask a valid draft or silence a failed progress read. */
export async function readMapBatch(ids: readonly string[]): Promise<LessonBatch | undefined> {
  try {
    return new Map(await AsyncStorage.multiGet(ids.flatMap(id => [key(id), runsKey(id)])));
  } catch {
    return undefined;
  }
}

// Learn can browse past an individually damaged draft, but a rejected device
// read must not silently turn a reachable lesson into a locked one.
type ProgressRead = boolean | 'device';
async function readStoredKey(name: string, mode: ProgressRead, batch?: LessonBatch) {
  const value = batch?.get(name);
  if (value !== undefined) return value;
  try {
    return await AsyncStorage.getItem(name);
  } catch (error) {
    if (mode) throw error;
    return null;
  }
}

export async function loadProgress(lesson: Lesson, mode: ProgressRead = false, batch?: LessonBatch): Promise<SavedProgress | null> {
  const json = await readStoredKey(key(lesson.id), mode, batch);
  return readProgressPacket(json, lesson, mode === true);
}

export async function saveProgress(lesson: Lesson, state: LessonState, strict = false): Promise<void> {
  const data: SavedProgress = { v: 2, lessonId: lesson.id, revision: lesson.progressRevision, state, updatedAt: Date.now() };
  try {
    await AsyncStorage.setItem(key(lesson.id), JSON.stringify(data));
  } catch (error) {
    if (strict) throw error; // a finish must not be reported before it was saved
    // Draft checkpoints are best effort; the lesson can still be played.
  }
}

export async function clearProgress(lessonId: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key(lessonId));
  } catch {}
}

const { loadRaw: loadAdaptiveVelocityPilotRaw, saveRaw: saveAdaptiveVelocityPilotRaw } = createAdaptiveVelocityPilotStore(AsyncStorage);
export { loadAdaptiveVelocityPilotRaw, saveAdaptiveVelocityPilotRaw };

const STREAK_KEY = 'streak/v1';

export async function loadStreak(strict = false): Promise<Streak> {
  try {
    const json = await AsyncStorage.getItem(STREAK_KEY);
    if (strict && json !== null && !Array.isArray((JSON.parse(json) as { days?: unknown } | null)?.days)) {
      throw new Error('Invalid streak');
    }
    return parseStreak(json);
  } catch (error) {
    if (strict) throw error;
    return emptyStreak;
  }
}

export async function saveStreak(s: Streak, strict = false): Promise<void> {
  try {
    await AsyncStorage.setItem(STREAK_KEY, JSON.stringify(s));
  } catch (error) {
    if (strict) throw error;
  }
}

// A second update must read the result of the first, not an earlier snapshot.
// Each key has its own queue; browser tabs also share the Web Lock when available.
function writerFor(key: string) {
  let tail: Promise<unknown> = Promise.resolve();
  return function write<T>(task: () => Promise<T>): Promise<T> {
    const next = tail.then(() =>
      Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.locks
        ? navigator.locks.request(key, task) : task(),
    );
    tail = next.catch(() => undefined);
    return next;
  };
}

// All read/modify/write operations on registered lessons, memory, runs and
// completed levels share one lock. Fresh also uses the narrower streak lock.
export const withStudyWrite = writerFor('study-finish/v1');
// Fieldwork never writes any course record. Its optional state has its own queue.
const withFieldworkWrite = writerFor(FIELDWORK_KEY);
export const fieldworkStore = createFieldworkStore(AsyncStorage, task =>
  Platform.OS==='web' && (typeof navigator==='undefined' || !navigator.locks)
    ? Promise.reject(Error('Shared casebook writes unavailable')) : withFieldworkWrite(task));
const withGraphWrite = writerFor(GRAPH_KEY);
export const graphWorkbenchStore = createGraphStore(AsyncStorage, task =>
  Platform.OS==='web' && (typeof navigator==='undefined' || !navigator.locks)
    ? Promise.reject(Error('Shared graph writes unavailable')) : withGraphWrite(task));
const withClaimWrite=writerFor(CLAIM_KEY);
export const claimWorkbenchStore=createClaimStore(AsyncStorage, task =>
  Platform.OS==='web' && (typeof navigator==='undefined' || !navigator.locks)
    ? Promise.reject(Error('Shared claim writes unavailable')) : withClaimWrite(task));
/** Read-only snapshot for an explicitly chosen course link. */
export async function inspectFieldworkLesson(id:FieldworkId) {
  const lesson=lessons[FIELDWORK_LESSONS[id]];
  if(!lesson) throw Error('Missing course lesson');
  const [raw,finished,runs]=await Promise.all([AsyncStorage.getItem(key(lesson.id)),loadFinishedLessons(true),loadRuns(lesson.id,true)]);
  return readFieldworkCourseLink(id,lesson,raw,finished.has(lesson.id),runs);
}
const withStreakLock = writerFor(STREAK_KEY);
const withDailyLock = writerFor(DAILY_RECEIPT_LOCK);
export const dailyReceipts = createDailyReceipts(AsyncStorage, withDailyLock);
export const appTour = createAppGuide(AsyncStorage, APP_TOUR_KEY);
export const firstFlight = createFirstFlight(AsyncStorage, writerFor(FIRST_FLIGHT_KEY));

export function recordFinishedDay(now = new Date(), strict = false): Promise<{ before: Streak; after: Streak }> {
  return withStreakLock(async () => {
    const before = await loadStreak(strict);
    const after = addDay(before, dayKey(now));
    if (after !== before) await saveStreak(after, strict);
    return { before, after };
  });
}

const FINISHED_KEY = 'finished/v1';

// The old welcome URL is still reachable after someone has begun the course
// through Home. Only an unmistakably new learner should auto-open lesson one.
export async function isFirstCourseVisit(): Promise<boolean> {
  try {
    const keys = await AsyncStorage.getAllKeys();
    return !keys.some(k => k === FINISHED_KEY || k.startsWith('progress/v2/') || k.startsWith('runs/v1/'));
  } catch {
    return false; // Home can check the current progress and offer recovery.
  }
}

/** Lessons finished at least once. A replay clears the lesson's progress, but its notebook card stays. */
export async function loadFinishedLessons(mode: ProgressRead = false): Promise<Set<string>> {
  const json = await readStoredKey(FINISHED_KEY, mode);
  const strict = mode === true;
  try {
    const raw: unknown = JSON.parse(json ?? '[]');
    if (strict && (!Array.isArray(raw) || raw.some(x => typeof x !== 'string'))) throw new Error('Invalid finish history');
    return new Set(Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []);
  } catch (error) {
    if (strict) throw error;
    return new Set();
  }
}

export async function saveFinishedLessons(done: Set<string>): Promise<void> {
  await AsyncStorage.setItem(FINISHED_KEY, JSON.stringify([...done]));
}

export type { Run };

/** How many finished runs of each lesson are kept. */
const RUNS_KEPT = 5;

/** The lesson's finished runs, newest last. */
export async function loadRuns(lessonId: string, strictRead = false, batch?: LessonBatch): Promise<Run[]> {
  const json = await readStoredKey(runsKey(lessonId), strictRead, batch);
  try {
    const raw: unknown = JSON.parse(json ?? '[]');
    if (!Array.isArray(raw)) throw new Error('Invalid run history');
    // An individually malformed historical record cannot support a score.
    return raw.filter((r): r is Run => typeof r === 'object' && r !== null && typeof r.at === 'number' && typeof r.ms === 'number').map((r) => ({ ...r, marks: r.marks ?? {} }));
  } catch (error) {
    if (strictRead) throw error;
    return [];
  }
}

export async function saveRuns(lessonId: string, runs: Run[]): Promise<void> {
  await AsyncStorage.setItem(runsKey(lessonId), JSON.stringify(runs.slice(-RUNS_KEPT)));
}

/** A different tab might have completed another run since this breakdown opened. */
export function setRunFeel(lessonId: string, at: number, feel: Run['feel']): Promise<void> {
  return withStudyWrite(async () => {
    const runs = await loadRuns(lessonId, true);
    const i = runs.findIndex(run => run.at === at);
    if (i < 0) throw new Error('Run no longer available');
    runs[i] = { ...runs[i], feel };
    await saveRuns(lessonId, runs);
  });
}

const REVIEW_KEY = 'review/v1';

/** The spaced-review queue (src/practice/review.ts): question key → box, due day, last outcome. */
export async function loadReview(strict = false): Promise<Queue> {
  try {
    const raw: unknown = JSON.parse((await AsyncStorage.getItem(REVIEW_KEY)) ?? '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      if (strict) throw new Error('Invalid review history');
      return {};
    }
    return Object.fromEntries(
      Object.entries(raw as Record<string, Entry>).filter(([, e]) => e && typeof e.due === 'string' && typeof e.box === 'number' && typeof e.last === 'string'),
    );
  } catch (error) {
    if (strict) throw error;
    return {};
  }
}


const MEMORY_KEY = 'memory/v1';

/** The memory model (src/practice/memory.ts): a card per question and the slips. Nothing saved yet: the old queue carried over. */
export async function loadMemory(strict = false): Promise<Memory> {
  let json: string | null = null;
  try {
    json = await AsyncStorage.getItem(MEMORY_KEY);
    if (strict && json !== null) {
      const raw = JSON.parse(json) as Partial<Memory> | null;
      if (raw?.v !== 1 || !raw.cards || typeof raw.cards !== 'object' || Array.isArray(raw.cards)) {
        throw new Error('Invalid practice history');
      }
    }
  } catch (error) {
    if (strict) throw error;
  }
  return parseMemory(json, json ? {} : await loadReview(strict));
}

export async function saveMemory(m: Memory): Promise<void> {
  await AsyncStorage.setItem(MEMORY_KEY, JSON.stringify(m));
}

const PROFILE_KEY = 'profile/v1';
const withProfileLock = writerFor(PROFILE_KEY);

/** Who the learner is: whether onboarding is done, and the exam session they picked ('2027-05') or null. */
export type Profile = { onboarded: boolean; exam: string | null };
export const emptyProfile: Profile = { onboarded: false, exam: null };

export async function loadProfile(strictRead = false): Promise<Profile> {
  const json = await readStoredKey(PROFILE_KEY, strictRead);
  try {
    const raw = JSON.parse(json ?? '{}') as Partial<Profile>;
    return { onboarded: raw.onboarded === true, exam: isSessionKey(raw.exam) ? raw.exam : null };
  } catch {
    return emptyProfile;
  }
}

/** Changes part of the profile and keeps the rest. Reset progress does not touch it. */
export function saveProfile(change: Partial<Profile>): Promise<Profile> {
  return withProfileLock(async () => {
    const next = { ...(await loadProfile(true)), ...change };
    // Never dismiss a selection an unavailable device could not save.
    await AsyncStorage.setItem(PROFILE_KEY, JSON.stringify(next));
    return next;
  });
}

const PREFS_KEY = 'prefs/v1';
const withPrefsLock = writerFor(PREFS_KEY);

/** The learner's settings, kept on the device. */
export type Prefs = { mode: 'system' | 'light' | 'dark'; sound: boolean; haptics: boolean };
export const defaultPrefs: Prefs = { mode: 'system', sound: true, haptics: true };

export async function loadPrefs(strictRead = false): Promise<Prefs> {
  const json = await readStoredKey(PREFS_KEY, strictRead);
  try {
    const raw = JSON.parse(json ?? '{}') as Partial<Prefs>;
    return {
      mode: raw.mode === 'light' || raw.mode === 'dark' ? raw.mode : 'system',
      sound: raw.sound !== false,
      haptics: raw.haptics !== false,
    };
  } catch {
    // Invalid JSON can be replaced by an explicit edit. A rejected device
    // read, above, must never authorize writing defaults over existing choices.
    return defaultPrefs;
  }
}

/** Changes some settings and keeps the rest, even on adjacent fast toggles. */
export function savePrefs(change: Partial<Prefs>): Promise<Prefs> {
  return withPrefsLock(async () => {
    const next = { ...(await loadPrefs(true)), ...change };
    await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next));
    return next;
  });
}

const COURSE_KEY = 'course/v1';

/** The course the learner opened last in Learn, or null before the first choice. Reset progress does not touch it. */
export async function loadCourseId(): Promise<string | null> {
  try {
    const id = await AsyncStorage.getItem(COURSE_KEY);
    return id && id.length < 60 ? id : null;
  } catch {
    return null;
  }
}

export async function saveCourseId(id: string): Promise<void> {
  try {
    await AsyncStorage.setItem(COURSE_KEY, id);
  } catch {}
}

const LEVELS_KEY = 'levels-done/v1';

/** Levels whose "Level complete" has been shown. */
export async function loadLevelsDone(): Promise<Set<string>> {
  const raw: unknown = JSON.parse((await AsyncStorage.getItem(LEVELS_KEY)) ?? '[]');
  if (!Array.isArray(raw) || raw.some(x => typeof x !== 'string')) throw new Error('Invalid completed levels');
  return new Set(raw);
}

export async function saveLevelsDone(done: Set<string>): Promise<void> {
  await AsyncStorage.setItem(LEVELS_KEY, JSON.stringify([...done]));
}

/** Clears lessons, notebook cards, day streak and ungraded Daily Lab receipts. Settings stay. */
export async function resetProgress(): Promise<void> {
  const { previous, keys } = await freshPractice.resetProgressWith(() => withStudyWrite(() => withStreakLock(async () => {
    dailyReceipts.invalidateForReset();
    fieldworkStore.invalidateForReset();
    graphWorkbenchStore.invalidateForReset();
    claimWorkbenchStore.invalidateForReset();
    const previous = await AsyncStorage.getAllKeys();
    const keys = previous.filter((k) => k.startsWith('progress/') || k.startsWith('runs/') || k.startsWith(DAILY_RECEIPT_PREFIX) || k === FIELDWORK_KEY || k === GRAPH_KEY || k === CLAIM_KEY || k === FINISHED_KEY || k === STREAK_KEY || k === LEVELS_KEY || k === REVIEW_KEY || k === MEMORY_KEY);
    await AsyncStorage.multiRemove(keys);
    return { previous, keys };
  })));
  await firstFlight.reset(previous, keys);
}

async function secondLookState(lessonId: string): Promise<SecondLookState> {
  const [registeredFinished, memory, runs, progress] = await Promise.all([
    loadFinishedLessons(true), loadMemory(true), loadRuns(lessonId, true),
    loadProgress(lessons[lessonId], true),
  ]);
  return {
    registeredFinished, memory, lastRuns: { [lessonId]: runs.at(-1) },
    saved: progress ? { [lessonId]: { index: progress.state.index, finished: progress.state.finished, updatedAt: progress.updatedAt } } : {},
  };
}

export const secondLookStore = createSecondLookStore(AsyncStorage, withStudyWrite, secondLookState);
export const mixedReview = createMixedStore(AsyncStorage, withStudyWrite, () => loadFinishedLessons(true));
export const readinessCheck = createReadinessStore(AsyncStorage, withStudyWrite);
export const tutorVisits = createTutorVisitStore(AsyncStorage);
export const freshPractice = createFreshPractice(AsyncStorage, () => loadFinishedLessons(true), date => recordFinishedDay(date, true));

export const reboundPractice = createReboundStore(AsyncStorage, withStudyWrite, async started => {
  const state = await secondLookState('momentum');
  if (!state.registeredFinished.has('momentum') || state.saved.momentum?.finished === false) return;
  // A later review may retire the offer. Keep the learner's own practice history.
  if (!started && !secondLook(state, await readRetiredChecks(AsyncStorage),
    { lessonId: 'momentum', partId: 'rebound.a' })) return;
  return state.lastRuns.momentum;
});

// A stale tab must never overwrite a newer draft. Keep pilot writes out of study progress.
const labKey = 'pilot/routes/v1';
const labWrite = writerFor(labKey);
export const loadLab = () => labWrite(() => AsyncStorage.getItem(labKey));
export const saveLab = (previous: string | null, next: string) => labWrite(async () => {
  if (await AsyncStorage.getItem(labKey) !== previous) throw Error('Practice changed');
  await AsyncStorage.setItem(labKey, next);
});
