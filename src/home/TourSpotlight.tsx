import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, radius, touch } from '@/theme/tokens';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { TourRail } from './TourRail';

type TourStep = 'learn' | 'practice' | 'me';
const stations = { learn: 1, practice: 2, me: 3 } as const;
const tones = { learn: levelColors.motion, practice: levelColors.forces, me: levelColors.fluids };

/** A guide rail in the screen flow. It never dims, covers, or replaces the actual controls. */
export function TourSpotlight({ step, cue, onSkip, next, insetTop = false }: {
  step: TourStep; cue: string; onSkip: () => void; insetTop?: boolean; next?: { label: string; onPress: () => void };
}) {
  const { palette: p, level } = useTheme();
  const accent = level(tones[step]);
  const safe = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 660;
  return <View style={[s.railOuter, { paddingLeft: safe.left + 12, paddingRight: safe.right + 12, paddingTop: 4 + (insetTop ? safe.top : 0) }]}>
    <View testID={'tour-spotlight-' + step}
      style={[s.rail, (!next || wide) && s.row, { backgroundColor: accent.soft }]}>
      <View style={s.cue}>
        {width >= 360 && <View style={s.orbit}><TourRail stop={stations[step]} compact={!wide} /></View>}
        <Text accessibilityLiveRegion="polite" style={[s.copy, wide && s.wideCopy, { color: p.ink }]}>{cue}</Text>
      </View>
      <View style={s.actions}>
        <Pressable {...immediatePress} accessibilityRole="button" testID={'tour-skip-' + step} accessibilityLabel="Skip tour" onPress={onSkip}
          style={({ pressed }) => [s.skip, { opacity: pressed ? .67 : 1 }]}>
          <Text style={[s.skipText, { color: accent.text }]}>{width < 365 ? 'Skip' : 'Skip tour'}</Text>
        </Pressable>
        {next && <View style={s.next}><MainButton testID={'tour-next-' + step} label={next.label}
          tone="level" color={tones[step]} onPress={next.onPress} /></View>}
      </View>
    </View>
  </View>;
}

const corners: ViewStyle[] = [
  { top: 0, left: 0, borderTopWidth: 2, borderLeftWidth: 2, borderTopLeftRadius: 8 },
  { top: 0, right: 0, borderTopWidth: 2, borderRightWidth: 2, borderTopRightRadius: 8 },
  { bottom: 0, left: 0, borderBottomWidth: 2, borderLeftWidth: 2, borderBottomLeftRadius: 8 },
  { bottom: 0, right: 0, borderBottomWidth: 2, borderRightWidth: 2, borderBottomRightRadius: 8 },
];

/** A viewfinder painted on the real target, so it remains aligned as that target moves. */
export function TourBracket({ target, inset = 0, step = 'learn' }: { target: string; inset?: number; step?: TourStep }) {
  const { level } = useTheme();
  const accent = level(tones[step]);
  const reduced = useReducedMotionPref();
  const focus = useSharedValue(reduced ? 1 : .58);
  useEffect(() => {
    focus.set(reduced ? 1 : withTiming(1, { duration: 200, easing: Easing.out(Easing.cubic) }));
  }, [focus, reduced, target]);
  const settle = useAnimatedStyle(() => ({ opacity: focus.get() }));
  return <Animated.View testID={'tour-target-' + target} pointerEvents="none" aria-hidden accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants" style={[s.bracket, { top: inset, right: inset, bottom: inset, left: inset }, settle]}>
    {corners.map((corner, index) => <View key={index} style={[s.corner, corner, { borderColor: accent.text }]} />)}
  </Animated.View>;
}

const s = StyleSheet.create({
  railOuter: { flexShrink: 0, width: '100%', maxWidth: 1100, alignSelf: 'center', paddingTop: 4, paddingBottom: 4 },
  rail: { borderRadius: radius.m, paddingHorizontal: 10, paddingVertical: 4, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cue: { flexGrow: 1, flexShrink: 1, minWidth: 0, minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 8 },
  orbit: { flexShrink: 0 },
  copy: { minWidth: 0, flexShrink: 1, fontFamily: font.displaySemi, fontSize: 17, lineHeight: 23 },
  wideCopy: { fontSize: 19, lineHeight: 25 },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  skip: { minWidth: touch, minHeight: touch, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  skipText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, textAlign: 'center' },
  next: { flexBasis: 209, flexShrink: 1, minWidth: 112 },
  bracket: { position: 'absolute', zIndex: 2 },
  corner: { position: 'absolute', width: 12, height: 12 },
});
