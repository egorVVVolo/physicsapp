// The optional Welcome route: the app's mark and name, and a puck hanging on a spring. Pull the puck
// down (up to 120 pt) and let go: it bobs by the model of a damped spring (bobStep, src/physics/springs.ts), three or four
// swings before it settles. "Physics you can move." and Start, to the exam date.
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { mark } from '@/art/brand';
import { uiIcon } from '@/art/uiIcons';
import { APP_NAME } from '@/config';
import { Puck } from '@/figures/Puck';
import { CONTENT_MAX } from '@/lesson/Frame';
import { bobStep } from '@/physics/springs';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, reward } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { MainButton, useReducedMotionPref } from '@/ui/parts';

const REST = 96; // pt, the spring's length with the puck hanging still
const PULL = 120; // pt, the furthest the puck can be pulled down
const OMEGA = 10.5; // rad s⁻¹: a swing of about 0.6 s
const ZETA = 0.08; // light damping: three or four visible swings
const PUCK = 104;
const COILS = 9;
const BELOW_SPRING = PUCK * 0.76 - 24; // the top of the drawn puck overlaps the spring
const CEILING = 12;

export default function Welcome() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const [pulled, setPulled] = useState(false);
  const [latched, setLatched] = useState(false);
  const [moving, setMoving] = useState(false);
  const [space, setSpace] = useState(240);
  const maxPull = Math.max(42, Math.min(PULL, space - CEILING - REST - BELOW_SPRING - 20));
  const y = useSharedValue(0);
  const v = useSharedValue(0);
  const held = useSharedValue(false);

  const pluck = () => {
    setPulled(true);
    feedback.pick();
    v.set(0);
    if (reduced) {
      // A discrete second press releases it, without playing a spring animation.
      y.set(latched ? 0 : maxPull * 0.75);
      setLatched(!latched);
    } else {
      y.set(maxPull * 0.75);
      setMoving(true);
    }
  };
  const release = () => {
    feedback.pick();
    setLatched(false);
    if (!reduced) setMoving(true);
  };
  const pan = Gesture.Pan()
    .onStart(() => {
      held.set(true);
      v.set(0);
      scheduleOnRN(setPulled, true);
    })
    .onUpdate(e => {
      y.set(Math.max(-20, Math.min(maxPull, e.translationY)));
    })
    .onFinalize(() => {
      if (!held.get()) return;
      held.set(false);
      if (reduced) y.set(0);
      scheduleOnRN(release);
    });
  const tap = Gesture.Tap().onEnd((_event, success) => {
    if (success) scheduleOnRN(pluck);
  });

  // Run the solver only for the free oscillation, never on an idle or hidden screen.
  const frame = useFrameCallback(info => {
    if (held.get() || reduced) return;
    const dt = Math.min(0.05, (info.timeSincePreviousFrame ?? 16) / 1000);
    const next = bobStep({ x: y.get(), v: v.get() }, 0, OMEGA, ZETA, dt);
    const still = Math.abs(next.x) < 0.2 && Math.abs(next.v) < 2;
    y.set(still ? 0 : next.x);
    v.set(still ? 0 : next.v);
    if (still) scheduleOnRN(setMoving, false);
  }, false);
  useEffect(() => { frame.setActive(moving && !reduced); }, [frame, moving, reduced]);
  useFocusEffect(useCallback(() => {
    const reset = () => {
      setMoving(false);
      setLatched(false);
      held.set(false);
      v.set(0);
      y.set(0);
    };
    reset();
    return reset;
  }, [held, reduced, v, y]));

  const springStyle = useAnimatedStyle(() => ({ height: REST + y.get() }));
  // one zigzag, stretched with the spring
  const zig = `M20,0 ${Array.from({ length: COILS }, (_, i) => `L${i % 2 ? 6 : 34},${((i + 0.5) / COILS) * 100}`).join(' ')} L20,100`;

  return (
    <ScrollView bounces={false} alwaysBounceVertical={false} style={{ backgroundColor: p.page }}
      contentContainerStyle={[styles.root, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 16 }]}>
      <View style={[styles.column, styles.brand]}>
        <Art xml={mark({ ring: p.ink, planet: p.force, star: reward.face })} width={48} />
        <Text style={[styles.name, { color: p.ink }]}>{APP_NAME}</Text>
      </View>

      <View style={styles.stage} onLayout={e => setSpace(e.nativeEvent.layout.height)}>
        {/* the ceiling the spring hangs from */}
        <Svg width={140} height={CEILING}>
          <Line x1={0} y1={2} x2={140} y2={2} stroke={p.draw} strokeWidth={2.4} />
          {Array.from({ length: 10 }, (_, i) => (
            <Line key={i} x1={6 + i * 14} y1={2} x2={i * 14} y2={11} stroke={p.draw} strokeWidth={1.2} />
          ))}
        </Svg>
        {/* Tap already maps Space and Enter on web. A second key handler would pluck twice. */}
        <GestureDetector gesture={Gesture.Race(pan, tap)}>
          <View tabIndex={0} style={[styles.hang, { height: REST + maxPull + BELOW_SPRING }]}
            accessible accessibilityRole="button" accessibilityLabel={latched ? 'Release the puck' : 'Pull the puck'}
            accessibilityHint="A puck hanging from a spring. Tap or drag it down."
            accessibilityActions={[{ name: 'activate' }]} onAccessibilityAction={event => {
              if (event.nativeEvent.actionName === 'activate') pluck();
            }}>
            <Animated.View testID="welcome-spring" style={[styles.spring, springStyle]}>
              <Svg width={40} height="100%" viewBox="0 0 40 100" preserveAspectRatio="none">
                <Path d={zig} fill="none" stroke={p.draw} strokeWidth={2.4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </Svg>
            </Animated.View>
            {/* the puck hangs under the spring: it moves as the spring stretches */}
            <View testID="welcome-puck" style={styles.puck}>
              <Puck size={PUCK} state="current" color={courseBlue} />
            </View>
            {!pulled && <View pointerEvents="none" style={styles.hint}>
              <Art xml={uiIcon('drag')} width={18} color={p.muted} />
              <Text style={[styles.hintText, { color: p.muted }]}>Pull the puck</Text>
            </View>}
          </View>
        </GestureDetector>
      </View>

      <View style={[styles.column, { gap: 12 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
          Physics you can move.
        </Text>
        <Text style={[styles.line, { color: p.muted }]}>Interactive physics for Edexcel IAL Unit 1.</Text>
        <View style={{ marginTop: 8 }}>
          <MainButton label="Start" onPress={() => router.push('/onboarding/exam')} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flexGrow: 1, paddingHorizontal: 20, justifyContent: 'space-between' },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  name: { fontFamily: font.display, fontSize: 20 },
  stage: { alignItems: 'center', flexGrow: 1, minHeight: 230, justifyContent: 'center' },
  hang: { alignItems: 'center', width: 200 },
  spring: { width: 40, overflow: 'visible' },
  puck: { marginTop: -24 },
  hint: { position: 'absolute', top: REST + BELOW_SPRING + 14, flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintText: { fontFamily: font.bodySemi, fontSize: 14 },
  title: { fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  line: { fontFamily: font.body, fontSize: 17, lineHeight: 24 },
});
