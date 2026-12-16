import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { freshPractice } from '@/session/storage';
import type { FreshState } from './fresh-state';

type Overview = { kind: 'loading' } | { kind: 'error' } | {
  kind: 'ready'; fresh: FreshState; registeredFinished: Set<string>;
};

/** Never render a cached offer as current while the route refreshes. */
export function useFreshOverview(enabled = true, readOnly = false) {
  'use no memo';
  const [snapshot, setSnapshot] = useState<Overview>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    if (!enabled) return;
    let alive = true;
    setSnapshot({ kind: 'loading' });
    Promise.all([readOnly ? freshPractice.peek() : freshPractice.load(), freshPractice.registeredFinished()]).then(
      ([fresh, registeredFinished]) => { if (alive) setSnapshot({ kind: 'ready', fresh, registeredFinished }); },
      () => { if (alive) setSnapshot({ kind: 'error' }); },
    );
    return () => { alive = false; };
  }, [attempt, enabled, readOnly]));
  return { snapshot, refresh: () => setAttempt(n => n + 1) };
}
