import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { loadFinishedLessons, loadMemory } from '@/session/storage';
import { emptyMemory, type Memory } from './memory';

type ReviewHistory = { loaded: boolean; failed: boolean; memory: Memory; registeredFinished: Set<string> };
const empty: ReviewHistory = { loaded: false, failed: false, memory: emptyMemory(), registeredFinished: new Set() };

/** Use exactly the records needed to open the set. A blocked read is not an
 * empty review queue, nor should an unrelated lesson draft block review. */
export function useReviewHistory() {
  'use no memo';
  const [history, setHistory] = useState(empty);
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    let active = true;
    setHistory(empty);
    Promise.all([loadFinishedLessons(true), loadMemory(true)]).then(
      ([registeredFinished, memory]) => { if (active) setHistory({ loaded: true, failed: false, registeredFinished, memory }); },
      () => { if (active) setHistory({ ...empty, failed: true }); },
    );
    return () => { active = false; };
  }, [attempt]));
  return { ...history, retry: () => setAttempt(n => n + 1) };
}
