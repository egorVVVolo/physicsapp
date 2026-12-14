import { useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { G as Group } from 'react-native-svg';
import { SheetMinText, SheetScale } from './draw';
import { SheetReplay, useFrame } from './anim';

/** Leave a completed experiment on its evidence. Only a deliberate replay or
 * another experiment moves the trolleys back to their starting positions.
 * A mass or rebound edit keeps the time, including on a paused frame. */
export function useMomentumTime(running: boolean, length: number, experiment: string, setEnded: (ended: boolean) => void) {
  const replay = useContext(SheetReplay);
  const [clock] = useState(() => ({ time: 0 }));
  const [time, setTime] = useState(0);
  // Reset before paint, so Replay never shows the old result under Pause.
  useLayoutEffect(() => {
    clock.time = 0;
    setTime(0);
    setEnded(false);
  }, [clock, replay, experiment, setEnded]);
  useFrame(running && length > 0, dt => {
    clock.time = Math.min(length, clock.time + Math.max(0, dt));
    setTime(clock.time);
    if (clock.time === length) {
      setEnded(true);
      return false;
    }
  }, experiment + ':' + replay);
  return time;
}

/** One description, not a screen reader stop for every tick, letter or moving wheel. */
export function MomentumDrawing({ description, children }: { description: string; children: ReactNode }) {
  const scale = useContext(SheetScale);
  const compact = useContext(SheetMinText) > 0;
  // Compact reminders still need readable cart names and signed values. The
  // drawing reserves room for a 16.7-unit label, including the small 320pt sheet.
  const drawing = <SheetScale.Provider value={compact ? 0.84 : scale}>{children}</SheetScale.Provider>;
  return Platform.OS === 'web'
    ? <Group role="img" aria-label={description}>{drawing}</Group>
    : <Group accessible accessibilityLabel={description}>{drawing}</Group>;
}
