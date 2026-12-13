// Device choices outlive the Settings screen. Keep the active feedback, theme,
// switches and failed-write retries in sync even if that screen is dismissed.
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { feedback } from '@/ui/feedback';
import { loadPrefs, savePrefs, type Prefs } from './storage';

type Preferences = {
  prefs: Prefs | null;
  readError: boolean;
  unsaved: boolean;
  setMode: (mode: Prefs['mode']) => Promise<void>;
  toggle: (key: 'sound' | 'haptics') => void;
  retry: () => void;
};
const Context = createContext<Preferences | null>(null);

export function usePreferences() {
  const value = useContext(Context);
  if (!value) throw new Error('Missing PreferencesProvider');
  return value;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const local = useRef<Prefs | null>(null);
  const [readError, setReadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [unsaved, setUnsaved] = useState<(keyof Prefs)[]>([]);

  const apply = useCallback((next: Prefs) => {
    local.current = next;
    setPrefs(next);
    feedback.setSound(next.sound);
    feedback.setHaptics(next.haptics);
  }, []);
  useEffect(() => {
    let live = true;
    loadPrefs(true).then(value => {
      if (live) apply(value);
    }, () => {
      if (!live) return;
      // Do not turn on sounds or vibrations that the learner may have muted.
      feedback.setSound(false);
      feedback.setHaptics(false);
      setReadError(true);
    });
    return () => { live = false; };
  }, [apply, attempt]);

  // savePrefs serializes writes. A successful write to one key cannot clear
  // a pending retry for another key, or overwrite a newer optimistic value.
  const persist = useCallback((patch: Partial<Prefs>) => {
    const keys = Object.keys(patch) as (keyof Prefs)[];
    return savePrefs(patch).then(
      () => setUnsaved(prev => prev.filter(key => !keys.includes(key))),
      () => setUnsaved(prev => [...new Set([...prev, ...keys])]),
    );
  }, []);
  const setMode = useCallback(async (mode: Prefs['mode']) => {
    if (!local.current) return;
    apply({ ...local.current, mode });
    await persist({ mode });
  }, [apply, persist]);
  const toggle = (key: 'sound' | 'haptics') => {
    if (!local.current) return;
    const value = !local.current[key];
    apply({ ...local.current, [key]: value });
    void persist({ [key]: value });
    feedback.pick();
  };
  const retry = () => {
    if (readError) {
      setReadError(false);
      setAttempt(n => n + 1);
      return;
    }
    const current = local.current;
    if (current && unsaved.length) void persist(Object.fromEntries(unsaved.map(key => [key, current[key]])));
  };
  return <Context.Provider value={{ prefs, readError, unsaved: !!unsaved.length, setMode, toggle, retry }}>
    {children}
  </Context.Provider>;
}
