import { useRef, useState } from 'react';

/** Keep the exact checked work and its retry handles, even if the player
 * unmounts while storage is unavailable. Two quick taps share one attempt. */
export function useCheckedSave() {
  const task = useRef<(() => Promise<void>) | null>(null);
  const busy = useRef(false);
  const [phase, setPhase] = useState<'idle' | 'saving' | 'failed'>('idle');

  const retry = async () => {
    if (!task.current || busy.current) return;
    busy.current = true;
    // Fast local writes should not flash a separate loading screen.
    const timer = setTimeout(() => setPhase('saving'), 350);
    try {
      await task.current();
      task.current = null;
      setPhase('idle');
    } catch {
      setPhase('failed');
    } finally {
      clearTimeout(timer);
      busy.current = false;
    }
  };

  const start = (save: () => Promise<void>) => {
    if (task.current) return;
    task.current = save;
    void retry();
  };
  return { start, retry, phase, pending: () => !!task.current };
}
