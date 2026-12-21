import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { isStartedMix } from '@/practice/mixed-review';
import { allowDailyOffer } from './daily-offer';
import { freshPractice, mixedReview } from '@/session/storage';
import type { CourseState } from '@/session/useCourseState';
import { resumeWork, type ResumeWork } from './resume-work';

type Snapshots = Parameters<typeof resumeWork>[1];
const empty: readonly ResumeWork[] = [];

/** Optional reads must not block Home or replay a write (including a pending
 * streak credit). Only current, independently validated stores can add rows. */
export function useResumeWork(state: CourseState, ready: boolean, heroLessonId?: string, attempt = 0) {
  const [stored, setStored] = useState<Snapshots & { readsOk: boolean }>();
  useFocusEffect(useCallback(() => {
    let live = true;
    setStored(undefined);
    Promise.allSettled([freshPractice.peek(), mixedReview.load()]).then(([fresh, mixed]) => {
      if (live) setStored({
        readsOk: fresh.status === 'fulfilled' && mixed.status === 'fulfilled',
        fresh: fresh.status === 'fulfilled' ? fresh.value.active : null,
        mixed: mixed.status === 'fulfilled' ? mixed.value : null,
      });
    });
    return () => { live = false; setStored(undefined); };
  }, [attempt]));
  const settled = ready && state.loaded && !!stored;
  return { works: settled ? resumeWork(state, stored, heroLessonId) : empty, settled,
    offerDaily: allowDailyOffer({ ready: settled, readsOk: stored?.readsOk === true, lessonsStarted: state.started.size,
      freshActive: !!stored?.fresh, mixedStarted: !!stored?.mixed && isStartedMix(stored.mixed) }) };
}
