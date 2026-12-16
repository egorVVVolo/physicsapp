import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { Platform } from 'react-native';
import { mixedReview } from '../session/storage';
import { mixView, mixResults, type MixState } from './mixed-review';
import { MIXED_KEY, MixChanged, MixDamaged, type MixCommand } from './mixed-storage';

type Loaded = Awaited<ReturnType<typeof mixedReview.open>>;
type Page = { status: 'loading' } | { status: 'error'; damaged: boolean } | { status: 'loaded'; data: Loaded };

export function useMixedReview(expectedId?: string) {
  'use no memo';
  // Retry and cross-tab refresh need a new focus callback even if the request
  // has exactly the same arguments. Preserve the explicit request dependency.
  const [page, setPage] = useState<Page>({ status: 'loading' });
  const [request, refresh] = useState(0);
  const restart = useRef(false);
  const [busy, setBusy] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const current = useRef<MixState | null>(null);
  const epoch = useRef(0);

  useFocusEffect(useCallback(() => {
    const visit = ++epoch.current;
    setPage({ status: 'loading' });
    setBusy(false);
    setSaveFailed(false);
    const replaceDamaged = restart.current;
    restart.current = false;
    const opened = expectedId === undefined ? mixedReview.open(replaceDamaged) : mixedReview.openExisting(expectedId);
    opened.then(data => {
      if (visit !== epoch.current) return;
      current.current = data.state;
      setPage({ status: 'loaded', data });
    }, error => {
      if (visit === epoch.current) setPage({ status: 'error', damaged: error instanceof MixDamaged });
    });
    // Another tab can finish this question, or reset the device. Refresh even
    // when the learner hasn't pressed anything on this screen yet.
    const changed = (event: StorageEvent) => {
      if (event.key === null || event.key === MIXED_KEY) refresh(n => n + 1);
    };
    if (Platform.OS === 'web') window.addEventListener('storage', changed);
    return () => {
      epoch.current++;
      current.current = null;
      if (Platform.OS === 'web') window.removeEventListener('storage', changed);
    };
  }, [request, expectedId]));

  if (page.status === 'loading') return page;
  if (page.status === 'error') return { ...page, retry: () => { restart.current = page.damaged; refresh(n => n + 1); } };
  const { state, lessons } = page.data;
  if (!state) return expectedId === undefined ? { status: 'locked' as const, completed: lessons.length } : { status: 'stale' as const };

  // The pending lock lives in a ref so two taps in one frame cannot both submit.
  const act = (previous: MixState, action: MixCommand) => {
    if (current.current !== previous) return;
    const visit = epoch.current;
    current.current = null;
    setBusy(true);
    setSaveFailed(false);
    mixedReview.act(previous, action).then(next => {
      if (visit !== epoch.current) return;
      current.current = next;
      setBusy(false);
      setPage({ status: 'loaded', data: { state: next, lessons } });
    }, error => {
      if (visit !== epoch.current) return;
      setBusy(false);
      if (error instanceof MixChanged || error instanceof MixDamaged) {
        refresh(n => n + 1);
      } else {
        current.current = previous;
        setSaveFailed(true);
      }
    });
  };

  if (state.stage === 'complete') return {
    status: 'complete' as const, busy, saveFailed, results: mixResults(state), replay: state.replay,
    hasMore: lessons.some(id => !state.lessonIds.includes(id)),
    revisit: () => act(state, { type: 'revisit' }),
    another: () => act(state, { type: 'another' }),
  };
  return {
    status: 'playing' as const, busy, saveFailed, ...mixView(state),
    pick: (index: number) => act(state, { type: 'pick', index }),
    check: () => act(state, { type: 'check' }),
    advance: () => act(state, { type: 'advance' }),
  };
}
