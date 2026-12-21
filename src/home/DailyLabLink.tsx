import { useCallback, useRef, type ComponentRef, type RefObject } from 'react';
import { Platform, Pressable, StyleSheet, Text } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';

type Button = ComponentRef<typeof Pressable>;

/** A secondary experiment, never a replacement for Start, Continue or a saved
 * grade. Keyboard return waits until the entry, or a more relevant draft, is visible. */
export function useDailyLink(ready: boolean, fallback?: RefObject<Button | null>) {
  const button = useRef<Button>(null);
  const returnHere = useRef(false);
  useFocusEffect(useCallback(() => {
    if (!ready || !returnHere.current || Platform.OS !== 'web') return;
    const frame = requestAnimationFrame(() => {
      const target = button.current ?? fallback?.current;
      if (target instanceof HTMLElement) {
        target.focus({ preventScroll: true });
        returnHere.current = false;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [ready, fallback]));
  return { button, open: () => {
    returnHere.current = Platform.OS === 'web' && !!document.activeElement?.matches(':focus-visible');
    router.push('/daily-lab');
  } };
}

export function DailyLabLink({ entry, small, wide }: {
  entry: ReturnType<typeof useDailyLink>; small?: boolean; wide?: boolean;
}) {
  const { palette: p } = useTheme();
  return <Pressable ref={entry.button} testID="daily-lab-entry" accessibilityRole="button"
    accessibilityLabel="Daily Lab" accessibilityHint="Open today's ungraded physics experiment."
    onPress={entry.open} style={({ pressed }) => [s.link, pressed && s.pressed]}>
    <Text style={[s.label, small && s.small, wide && s.wide, { color: p.forceText }]}>Daily Lab</Text>
  </Pressable>;
}
const s = StyleSheet.create({
  link: { minHeight: touch, minWidth: touch, paddingHorizontal: 2, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 23 },
  small: { fontSize: 16, lineHeight: 21 }, wide: { fontSize: 19, lineHeight: 25 }, pressed: { opacity: 0.65 },
});
