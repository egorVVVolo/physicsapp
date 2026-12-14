import { useContext, useLayoutEffect, useRef } from 'react';
import { cancelAnimation, Easing, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { PlayerActive } from '@/figures/anim';

type Run = { token: number; from: number; to: number; ms: number; finish?: () => void };

/** A finite constant-rate clip stays on the native animation thread. Only when
 * the lesson is covered do we stop it; resume uses the remaining real span. */
export function useActiveTiming(clock: SharedValue<number>) {
  const active = useContext(PlayerActive) !== false;
  const token = useRef(0);
  const pending = useRef<Run | null>(null);

  function settle(id: number) {
    const run = pending.current;
    if (!run || run.token !== id) return;
    pending.current = null;
    run.finish?.();
  }

  function continueAt(run: Run, at: number) {
    const span = Math.abs(run.to - run.from);
    const remaining = span > 0 ? Math.min(1, Math.abs(run.to - at) / span) : 0;
    const id = run.token;
    if (remaining <= 0.0001 || !(run.ms > 0)) {
      clock.set(run.to);
      settle(id);
      return;
    }
    clock.set(withTiming(run.to, { duration: run.ms * remaining, easing: Easing.linear },
      done => { if (done) scheduleOnRN(settle,id); }));
  }

  useLayoutEffect(() => {
    if (!active) {
      cancelAnimation(clock);
      return;
    }
    if (pending.current) continueAt(pending.current, clock.get());
  }, [active, clock]);

  useLayoutEffect(() => () => {
    pending.current = null;
    cancelAnimation(clock);
  }, [clock]);

  function jump(at: number) {
    pending.current = null;
    cancelAnimation(clock);
    clock.set(at);
  }
  function play(from: number, to: number, ms: number, finish?: () => void) {
    jump(from);
    const run = { token: ++token.current, from, to, ms, finish };
    pending.current = run;
    if (active) continueAt(run, from);
  }
  return { jump, play };
}
