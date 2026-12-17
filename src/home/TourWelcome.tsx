import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { mark } from '@/art/brand';
import { APP_NAME } from '@/config';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, reward, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { TAB_BAR_HEIGHT } from '@/ui/TabBar';

type Props = { onStart: () => void; onSkip: () => void; onExperiment?: () => void };

/** The carts seen here reappear in the ungraded Practice race. */
export function TourWelcome({ onStart, onSkip, onExperiment }: Props) {
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const [skipHeight, setSkipHeight] = useState(0);
  const scale = Math.max(1, fontScale, skipHeight / 23);
  const room = height - safe.top - safe.bottom - TAB_BAR_HEIGHT - (onExperiment ? 44 : 0);
  const wide = width >= 980 && room >= 436 * scale;
  const compact = !wide && room / scale < 455;
  const side = { paddingLeft: safe.left + 20, paddingRight: safe.right + 20 };
  const artWidth = wide ? Math.min(484, width * .44)
    : Math.max(128, Math.min(420, width - 40, (room - 140 - 145 * scale) * 1.65));
  const actions = <>
    <MainButton testID="app-tour-start" label="Start tour" onPress={onStart} />
    {onExperiment && <Pressable accessibilityRole="button" testID="app-tour-experiment"
      onPress={onExperiment} style={({ pressed }) => [s.link, { alignSelf: 'center', opacity: pressed ? .65 : 1 }]}>
      <Text style={[s.linkText, { color: p.forceText }]}>Ball-drop demo</Text>
    </Pressable>}
  </>;
  return <View testID="app-tour-welcome" style={[s.page, { backgroundColor: p.page, paddingTop: safe.top + (compact ? 4 : 14) }]}>
    <View style={[s.column, s.top, wide && s.wideTop, side]}>
      <View style={s.brand}>
        <Art xml={mark({ ring: p.ink, planet: p.force, star: reward.face })} width={34} />
        {width / scale >= 308 && <Text style={[s.name, { color: p.ink }]}>{APP_NAME}</Text>}
      </View>
      <Pressable testID="app-tour-skip" accessibilityRole="button" onPress={onSkip}
        style={({ pressed }) => [s.link, { opacity: pressed ? .65 : 1 }]}>
        <Text onLayout={e => setSkipHeight(e.nativeEvent.layout.height)}
          style={[s.linkText, { color: p.forceText }]}>Skip to Home</Text>
      </Pressable>
    </View>
    <ScrollView style={s.reading} contentContainerStyle={[s.outer, side]} bounces={false} alwaysBounceVertical={false}>
      <View style={[s.column, s.body, wide && s.wide, compact && s.tight]}>
        <StartingGrid width={artWidth} />
        <View style={[s.copy, wide && s.wideCopy]}>
          <Text testID="app-tour-title" accessibilityRole="header"
            style={[s.title, wide && s.wideTitle, compact && s.smallTitle, { color: p.ink }]}>
            {compact ? 'Race day' : 'Ready to race?'}
          </Text>
          <Text style={[s.note, wide && s.wideNote, { color: p.muted }]}>
            {compact ? 'Explore lessons and race two carts. No marks.'
              : 'Browse lessons, race two carts and see where your marks go. The race isn’t graded.'}
          </Text>
          {wide && <View style={s.wideActions}>{actions}</View>}
        </View>
      </View>
    </ScrollView>
    {!wide && <View style={[s.column, side, s.footer, { paddingBottom: compact ? 8 : 24 }]}>{actions}</View>}
  </View>;
}

/** Both carts roll up to the same start line, without predicting a winner. */
function StartingGrid({ width }: { width: number }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const x = useSharedValue(reduced ? 0 : -18);
  useEffect(() => {
    x.set(reduced ? 0 : withTiming(0, { duration: 540, easing: Easing.out(Easing.cubic) }));
  }, [x, reduced]);
  const settle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <View style={{ width, height: width * .58 }} aria-hidden accessibilityElementsHidden
    importantForAccessibility="no-hide-descendants" pointerEvents="none">
    <Svg width="100%" height="100%" viewBox="0 0 360 209">
      <Path d="M22 104 126 43l214 53v25l-104 61-214-53Z" fill={p.line} />
      <Path d="M22 104 126 43l214 53-104 61Z" fill={p.paper} />
      <Path d="M236 157 340 96v25l-104 61Z" fill={p.lineStrong} />
      <Path d="m32 98 213 53m-128-102 213 53" stroke={p.lineStrong} strokeWidth={2} />
      <Path d="m74 74 214 53" stroke={p.muted} strokeWidth={2} strokeDasharray="11 8" />
      <G transform="matrix(.96 .24 -.87 .51 303 87)">
        <Rect width={18} height={120} fill={p.page} />
        {Array.from({ length: 10 }, (_, n) =>
          <Rect key={n} x={n % 2 * 9} y={n * 12} width={9} height={12} fill={p.ink} />)}
      </G>
      <Path d="M302 83V19" stroke={p.ink} strokeWidth={5} strokeLinecap="round" />
      <Path d="M304 19q13 6 24 2t24 1v28q-12-5-24-1t-24-2Z" fill={reward.face} />
      <Path d="M312 30q12 4 22 0" fill="none" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
    </Svg>
    <Animated.View style={[StyleSheet.absoluteFill, settle]}>
      <Svg width="100%" height="100%" viewBox="0 0 360 209">
        <Cart x={122} y={19} tone="motion" />
        <Cart x={68} y={50} tone="fluids" />
      </Svg>
    </Animated.View>
  </View>;
}

function Cart({ x, y, tone }: { x: number; y: number; tone: 'motion' | 'fluids' }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors[tone]);
  return <G transform={`translate(${x} ${y})`}>
    <Path d="M0 56 39 35l121 30-39 22Z" fill={c.side} opacity={.18} />
    <Path d="M0 31 39 9l121 30v23l-39 22L0 54Z" fill={c.side} />
    <Path d="M0 31 121 61v23L0 54Z" fill={c.face} />
    <Path d="M0 31 39 9l121 30-39 22Z" fill={c.inner} />
    <Path d="m30 30 14-22 26-9 42 11 18 24-27 15Z" fill={c.side} />
    <Path d="m44 8 26-9 42 11-27 10Z" fill={c.soft} />
    <Path d="m85 20 27-10 18 24-27 15Z" fill={c.text} />
    <Path d="m46 13 34 9 13 19-58-14ZM91 22l20-8 13 18-21 11Z" fill={p.paper} />
    <Path d="m9 37 96 24m25 5 21-12" stroke={c.soft} strokeWidth={3} strokeLinecap="round" />
    {[27, 96].map(cx => <G key={cx} transform={`translate(${cx} ${51 + cx / 4})`}>
      <Ellipse cx={4} cy={-2} rx={14} ry={15} fill={c.side} />
      <Circle r={14} fill={p.ink} />
      <Circle r={8} fill={p.page} />
      <Circle r={4} fill={c.face} />
    </G>)}
  </G>;
}

const s = StyleSheet.create({
  page: { flex: 1 },
  column: { width: '100%', maxWidth: 524, alignSelf: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontFamily: font.displaySemi, fontSize: 20, lineHeight: 26 },
  reading: { flex: 1 },
  outer: { flexGrow: 1, justifyContent: 'center', paddingVertical: 6 },
  body: { alignItems: 'center', gap: 28 },
  tight: { gap: 10 },
  wideTop: { maxWidth: 1080 },
  wide: { flexDirection: 'row-reverse', gap: 42, maxWidth: 1040 },
  copy: { gap: 9, width: '100%' },
  wideCopy: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.display, fontSize: 36, lineHeight: 42 },
  smallTitle: { fontSize: 30, lineHeight: 35 },
  wideTitle: { fontSize: 52, lineHeight: 59 },
  note: { fontFamily: font.body, fontSize: 19, lineHeight: 25 },
  wideNote: { fontSize: 22, lineHeight: 30 },
  wideActions: { width: '100%', maxWidth: 360, marginTop: 16 },
  footer: { paddingTop: 6, gap: 4 },
  link: { minHeight: touch, justifyContent: 'center', alignItems: 'center' },
  linkText: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
});
