import { useEffect } from 'react';
import { useOnceTime } from './anim';

export type BenchClip = {
  playing?: boolean;
  still?: boolean;
  setEnded?: (ended: boolean) => void;
};

// Pausing holds the exact sample. A still or reduced-motion sheet instead
// shows the final measurement. Sheet owns Replay and clears its ended flag.
export function useBenchTime(duration: number, { playing, still, setEnded }: BenchClip) {
  const t = useOnceTime(duration, !!playing && duration>0 && !still, still);
  const ended = duration>0 && t>=duration;
  useEffect(() => {
    if (ended && !still) setEnded?.(true);
  }, [ended, still, setEnded]);
  return still ? duration : t;
}
