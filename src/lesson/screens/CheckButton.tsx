import { useLayoutEffect, useRef } from 'react';
import { MainButton } from '@/ui/parts';

/** Consume the current Check before it can record a miss or play a cue.
 * Two activations may arrive in the same render. A stale handler must not
 * submit the next attempt, a different exam part, or a restored answer. */
export function CheckButton({ disabled, onPress }: { disabled: boolean; onPress: () => void }) {
  const available = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    available.current = disabled ? null : onPress;
    return () => { available.current = null; };
  }, [disabled, onPress]);

  return <MainButton label="Check" disabled={disabled} onPress={() => {
    if (available.current !== onPress) return;
    available.current = null;
    onPress();
  }} />;
}
