import { useLayoutEffect, useRef, type ComponentRef, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { LessonFigs, SharedSheet } from '@/figures/anim';
import { useVerdictLock } from '@/ui/parts';
import { verdictActivation } from '@/ui/verdict-activation';
import { PuzzleContext } from '../puzzle';

/** This is an ungraded experiment inside the current checkpoint, not a new page. */
export function ForecastObservationBoundary({ children }: { children: ReactNode }) {
  const locked = useVerdictLock();
  const content = useRef<ComponentRef<typeof View>>(null);
  useLayoutEffect(() => {
    const node = content.current;
    if (Platform.OS === 'web' && verdictActivation().moveFocus && node instanceof HTMLElement) {
      node.focus({ preventScroll: true });
    }
  }, []);
  return <LessonFigs.Provider value={null}>
    <SharedSheet.Provider value={null}>
      <PuzzleContext.Provider value={null}>
        <View ref={content} tabIndex={-1} style={{ flex: 1, minHeight: 0 }}
          testID="prediction-observation" pointerEvents={locked ? 'none' : undefined}>
          {children}
        </View>
      </PuzzleContext.Provider>
    </SharedSheet.Provider>
  </LessonFigs.Provider>;
}
