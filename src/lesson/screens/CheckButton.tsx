import { useLayoutEffect, useRef } from 'react';
import { MainButton } from '@/ui/parts';
import type { ResultStatus } from '@/ui/verdict-copy';

/** Consume the current Check before it can record a miss or play a cue.
 * Two activations may arrive in the same render. A stale handler must not
 * submit the next attempt, a different exam part, or a restored answer. */
export function CheckButton({ disabled, onPress, resultStatus }: { disabled: boolean; onPress: () => void; resultStatus?: ResultStatus }) {
  const available = useRef<(() => void) | null>(null);
  useLayoutEffect(() => {
    available.current = disabled ? null : onPress;
    return () => { available.current = null; };
  }, [disabled, onPress]);

  return <MainButton label="Check" disabled={disabled} resultStatus={resultStatus} onPress={() => {
    if (available.current !== onPress) return;
    available.current = null;
    onPress();
  }} />;
}
