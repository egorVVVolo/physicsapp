// Everything the tabs show about the learner, loaded from the device each time a tab comes into view:
// finished lessons, where each lesson was left, the latest run of each, the streak and the profile.
import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { lessons } from '@/content/lessons';
import type { Run } from './logic';
import { readyRefs, type Saved } from './progress';
import { sameData } from './same';
import { emptyProfile, loadFinishedLessons, loadProfile, loadMemory, loadProgress, loadRuns, loadStreak, readMapBatch, type Profile } from './storage';
import { emptyMemory, type Memory } from '@/practice/memory';
import { emptyStreak, type Streak } from './streak';

export type CourseState = {
  loaded: boolean;
  /** Lessons finished at least once. */
  finished: Set<string>;
  /** Persisted finish history read by practice routes; not inferred from a saved lesson screen. */
  registeredFinished: Set<string>;
  /** Lessons with saved progress that are not finished now (started, or being replayed). */
  started: Set<string>;
  saved: Record<string, Saved>;
  lastRuns: Record<string, Run | undefined>;
  streak: Streak;
  profile: Profile;
  /** The memory model: a card per question, the slips. */
  memory: Memory;
};

const empty: CourseState = { loaded: false, finished: new Set(), registeredFinished: new Set(), started: new Set(), saved: {}, lastRuns: {}, streak: emptyStreak, profile: emptyProfile, memory: emptyMemory() };

/** What the last tab loaded: a tab opened for the first time draws it at once instead of popping in a moment later. */
let last: CourseState = empty;

/** Optional stable listener distinguishes a cached tab snapshot from this visit's device read. */
export function useCourseState(
  onFocusRead?: (ready: boolean) => void,
  { onProgressError, onReadFailure, attempt = 0, strictRuns = false, browsing = false, batchLessons = browsing }: {
    onProgressError?: () => void;
    /** Optional observer, without switching the underlying reads to strict mode. */
    onReadFailure?: () => void; attempt?: number; strictRuns?: boolean; browsing?: boolean; batchLessons?: boolean;
  } = {},
): CourseState {
  "use no memo";
  // A retry intentionally replaces the focus callback even when all other
  // inputs are identical. Keep its explicit dependency on the attempt.
  const [state, setState] = useState<CourseState>(last);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      // The map relies on lesson availability, not streaks or practice history.
      // Keep damaged records browsable there. Players still validate before editing.
      const strict = !!onProgressError && !browsing;
      const progressRead = browsing && onProgressError ? 'device' : strict;
      (async () => {
        const [ever, streak, profile, memory, batch] = await Promise.all([
          loadFinishedLessons(progressRead), loadStreak(strict), loadProfile(), loadMemory(strict),
          // Batch transport separately from validation. Home still requires a valid draft.
          batchLessons ? readMapBatch(readyRefs.map(({ r }) => r.id)) : undefined,
        ]);
        if (!alive) return;
        const saved: Record<string, Saved> = {};
        const lastRuns: Record<string, Run | undefined> = {};
        await Promise.all(
          readyRefs.map(async ({ r }) => {
            const [p, runs] = await Promise.all([loadProgress(lessons[r.id], progressRead, batch), loadRuns(r.id, strictRuns, batch)]);
            if (p) saved[r.id] = { index: p.state.index, finished: p.state.finished, updatedAt: p.updatedAt };
            lastRuns[r.id] = runs[runs.length - 1];
          }),
        );
        const finished = new Set([...ever, ...Object.entries(saved).filter(([, s]) => s.finished).map(([id]) => id)]);
        const started = new Set(Object.entries(saved).filter(([, s]) => !s.finished && s.index > 0).map(([id]) => id));
        const next: CourseState = { loaded: true, finished, registeredFinished: ever, started, saved, lastRuns, streak, profile, memory };
        if (!alive) return;
        last = next;
        // nothing new: keep the old object, so coming back to a tab does not redraw it
        setState((now) => (sameData(now, next) ? now : next));
        onFocusRead?.(true);
      })().catch(() => {
        if (alive) {
          onProgressError?.();
          onReadFailure?.();
        }
      });
      return () => {
        alive = false;
        onFocusRead?.(false);
      };
    }, [onFocusRead, onProgressError, onReadFailure, attempt, strictRuns, browsing, batchLessons]),
  );
  return state;
}
