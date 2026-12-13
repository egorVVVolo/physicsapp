import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { loadProfile, type Profile } from './storage';

/** Read on entry and after an explicit retry. A delayed result belongs only
 * to its own visit; an unreadable profile is not a "Not sure yet" choice. */
export function useExamProfile() {
  'use no memo'; // Preserve the explicit retry dependency in production builds.
  const [result, setResult] = useState<Profile | 'error'>();
  const [attempt, setAttempt] = useState(0);
  useFocusEffect(useCallback(() => {
    let live = true;
    setResult(undefined);
    loadProfile(true).then(
      profile => { if (live) setResult(profile); },
      () => { if (live) setResult('error'); },
    );
    return () => { live = false; };
  }, [attempt]));
  return {
    profile: result === 'error' ? undefined : result,
    readError: result === 'error',
    retry: () => setAttempt(n => n + 1),
  };
}
