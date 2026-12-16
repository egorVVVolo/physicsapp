import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { freshPractice, mixedReview } from '@/session/storage';
import type { CourseState } from '@/session/useCourseState';
import { resumeWork, type ResumeWork } from './resume-work';

type Snapshots = Parameters<typeof resumeWork>[1];
const empty: readonly ResumeWork[] = [];

/** Optional reads must not block Home or replay a write (including a pending
 * streak credit). Only current, independently validated stores can add rows. */
export function useResumeWork(state: CourseState, ready: boolean, heroLessonId?: string): readonly ResumeWork[] {
  const [stored, setStored] = useState<Snapshots>();
  useFocusEffect(useCallback(() => {
    let live = true;
    setStored(undefined);
    Promise.allSettled([freshPractice.peek(), mixedReview.load()]).then(([fresh, mixed]) => {
      if (live) setStored({
        fresh: fresh.status === 'fulfilled' ? fresh.value.active : null,
        mixed: mixed.status === 'fulfilled' ? mixed.value : null,
      });
    });
    return () => { live = false; setStored(undefined); };
  }, []));
  return ready && state.loaded && stored ? resumeWork(state, stored, heroLessonId) : empty;
}
