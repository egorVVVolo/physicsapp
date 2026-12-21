import { useCallback, useRef, useState } from 'react';
import { DAILY_RECEIPT_PREFIX } from '@/daily/receipt';
import { Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { firstFlight } from '@/session/storage';
import type { FlightPrediction, FlightState } from '@/session/first-flight';

export function useFirstFlight(attempt: number, refreshHome: () => void) {
  'use no memo'; // A new focus read must invalidate any previous actions.
  const [state, setState] = useState<FlightState>();
  const current = useRef<FlightState | undefined>(undefined);
  const epoch = useRef(0);

  useFocusEffect(useCallback(() => {
    const visit = ++epoch.current;
    current.current = undefined;
    setState(undefined);
    firstFlight.open().then(value => {
      if (visit !== epoch.current) return;
      current.current = value;
      setState(value);
    });

    // A real lesson, a skip, or an answer in another tab outranks this
    // invitation. Refresh the course too, so Home offers the current draft.
    const changed = (event: StorageEvent) => {
      if (current.current === 'done' || event.key?.startsWith(DAILY_RECEIPT_PREFIX)) return;
      epoch.current++;
      current.current = 'done';
      refreshHome();
    };
    if (Platform.OS === 'web') window.addEventListener('storage', changed);
    return () => {
      epoch.current++;
      current.current = undefined;
      if (Platform.OS === 'web') window.removeEventListener('storage', changed);
    };
  }, [attempt, refreshHome]));

  function predict(choice: FlightPrediction) {
    if (current.current !== null) return;
    const visit = epoch.current;
    // Start the experiment on this tap, not when disk I/O finishes.
    current.current = choice;
    setState(choice);
    firstFlight.predict(choice).then(stored => {
      if (visit === epoch.current && current.current === choice && stored !== choice) refreshHome();
    });
  }

  function leave(start?: () => void) {
    if (current.current === undefined || current.current === 'done' || (start && current.current === null)) return;
    const visit = epoch.current;
    current.current = 'done';
    firstFlight.dismiss().then(fresh => {
      if (visit !== epoch.current) return;
      if (!fresh) refreshHome();
      else if (start) start();
      else setState('done');
    });
  }

  return { state, predict, leave };
}
