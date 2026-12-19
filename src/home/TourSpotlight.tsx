import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, touch } from '@/theme/tokens';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { TourRail } from './TourRail';

type TourStep = 'learn' | 'practice' | 'me';
const stations = { learn: 1, practice: 2, me: 3 } as const;
const tones = { learn: levelColors.motion, practice: levelColors.forces, me: levelColors.fluids };

const titles = { learn: 'Learn', practice: 'Practice', me: 'Me' };

/** A single landmark and exit on all three tabs. The final lesson is an explicit choice, never the default exit. */
export function TourSpotlight({ step, cue, onSkip, next, insetTop = false, onTitleHeight }: {
  step: TourStep; cue: string; onSkip: () => void; insetTop?: boolean; next?: { label: string; onPress: () => void; homeAlternative?: boolean };
  onTitleHeight?: (height: number) => void;
}) {
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const wide = width >= 880;
  const title = titles[step];
  const finish = step === 'me' && !!next;
  const launch = finish && next?.homeAlternative;
  return <View testID={'tour-spotlight-' + step}
    style={[s.railOuter, { paddingLeft: safe.left + 18, paddingRight: safe.right + 18, paddingTop: 6 + (insetTop ? safe.top : 0) }]}>
    <View style={s.row}>
      <Text accessibilityRole="header" onLayout={onTitleHeight ? e => onTitleHeight(e.nativeEvent.layout.height) : undefined}
        style={[s.heading, wide && s.wideHeading, { color: p.ink }]}>{launch ? 'Tour complete' : title}</Text>
      {(!next || width >= 480) && <TourRail stop={stations[step]} compact={width < 560} />}
      {(!finish || launch) && <Pressable {...immediatePress} accessibilityRole="button" testID={'tour-skip-' + step} accessibilityLabel={launch ? 'Go to Home' : 'Exit tour'} onPress={onSkip}
        style={({ pressed }) => [s.skip, { opacity: pressed ? .67 : 1 }]}>
        <Text style={[s.skipText, { color: p.forceText }]}>{launch ? 'Home' : width < 370 ? 'Exit' : 'Exit tour'}</Text>
      </Pressable>}
      {next && !launch && <View style={s.next}><MainButton testID={'tour-next-' + step} label={next.label}
        tone="level" color={tones[step]} onPress={next.onPress} /></View>}
    </View>
    {launch && next && <View style={s.lesson}><MainButton testID={'tour-next-' + step} label={next.label} onPress={next.onPress} /></View>}
    {cue !== title && <Text accessibilityLiveRegion="polite" style={[s.copy, wide && s.wideCopy,
      { color: p.ink, marginTop: height < 660 ? 0 : 6 }]}>{cue}</Text>}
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
  railOuter: { flexShrink: 0, width: '100%', maxWidth: 980, alignSelf: 'center', paddingBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: touch },
  heading: { fontFamily: font.display, fontSize: 27, lineHeight: 33 },
  wideHeading: { fontSize: 34, lineHeight: 41 },
  copy: { fontFamily: font.body, fontSize: 18, lineHeight: 23 },
  wideCopy: { fontSize: 21, lineHeight: 28 },
  skip: { minWidth: touch, minHeight: touch, justifyContent: 'center', alignItems: 'center' },
  skipText: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  lesson: { width: '100%', maxWidth: 450, alignSelf: 'center', paddingVertical: 2 },
  next: { flexBasis: 210, flexShrink: 1, minWidth: 110 },
  bracket: { position: 'absolute', zIndex: 2 },
  corner: { position: 'absolute', width: 12, height: 12 },
});
