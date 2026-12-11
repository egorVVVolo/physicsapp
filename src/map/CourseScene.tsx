// The picture of the Mechanics and Materials course, drawn in code and moving by formulas: a ball flies along its
// parabola (constant horizontal speed, constant downward acceleration) and a mass swings on a spring (simple harmonic motion). Flat
// colours: the ball is blue (Motion), the mass is green (Materials); everything else is paper and ink lines.
// The clock stops when the tab is not in view and with reduced motion (a still frame).
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import Animated, { Easing, cancelAnimation, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedEllipse = Animated.createAnimatedComponent(Ellipse);

const W = 320;
const H = 150;
export const SCENE_RATIO = H / W;

const BALL_R = 12;
const FLIGHT = 2.4; // s, one throw
const CYCLE = 3.1; // s, a throw and a short pause with the ball out of sight
const FROM = 34;
const RANGE = 160;

const SPRING_X = 262;
const BEAM_Y = 16;
const SWING = 13;
const PERIOD = 1.9; // s
const MASS_W = 40;
const MASS_H = 30;

/** The curves of the spring from the beam down to the mass. */
function springPath(bottom: number): string {
  'worklet';
  const coils = 10;
  const y0 = BEAM_Y + 7;
  const y1 = bottom - 7;
  let d = `M${SPRING_X} ${BEAM_Y} L${SPRING_X} ${y0}`;
  const step = (y1 - y0) / coils;
  for (let i = 0; i < coils; i++) {
    const x = SPRING_X + (i % 2 ? -16 : 16);
    const y = y0 + step * i;
    d += ` C${x} ${y.toFixed(2)} ${x} ${(y + step).toFixed(2)} ${SPRING_X} ${(y + step).toFixed(2)}`;
  }
  return `${d} L${SPRING_X} ${y1} L${SPRING_X} ${bottom}`;
}

export function CourseScene({ width, height = width * SCENE_RATIO }: { width: number; height?: number }) {
  // Tall phones allow a higher throw and a longer spring, never a stretched ball.
  const sheet = Math.round(height * W / width);
  const ground = sheet - 26;
  const apex = ground - BALL_R - 36;
  const rest = sheet * 0.54;
  const start = ground - BALL_R;
  const arc = `M${FROM} ${start} q${RANGE / 2} ${-2 * apex} ${RANGE} 0`;
  const { palette: p, level, dark } = useTheme();
  const reduced = useReducedMotionPref();
  const t = useSharedValue(0.95); // s; the still frame shows the ball in the air and the mass at rest
  // the clock is one linear run of the shared value (on the UI thread, nothing per frame on the JS thread)
  useFocusEffect(
    useCallback(() => {
      // One flight per visit, then hold the ball in mid-air rather than
      // leaving a moving target behind the course title indefinitely.
      t.set(0.95);
      if (reduced) return;
      t.set(withTiming(0.95 + CYCLE, { duration: CYCLE * 1000, easing: Easing.linear }));
      return () => cancelAnimation(t);
    }, [t, reduced]),
  );

  const ball = level(levelColors.motion);
  const mass = level(levelColors.materials);

  // Read t in each animated-props callback. The web mapper cannot track a
  // clock read hidden inside a helper, leaving highlights and the mass behind.
  const position = (time: number) => {
    'worklet';
    const u = Math.min(1, (time % CYCLE) / FLIGHT);
    return {
      cx: FROM + RANGE * u,
      cy: start - 4 * apex * u * (1 - u),
      opacity: Math.min(1, u * 12, (1 - u) * 12),
    };
  };
  const ballProps = useAnimatedProps(() => position(t.get()));
  const glintProps = useAnimatedProps(() => {
    const { cx, cy, opacity } = position(t.get());
    return { cx: cx - 4, cy: cy - 4, opacity: 0.7 * opacity };
  });
  const massTop = (time: number) => {
    'worklet';
    return rest + SWING * Math.sin((2 * Math.PI * time) / PERIOD);
  };
  const massProps = useAnimatedProps(() => ({ y: massTop(t.get()) }));
  const massFootProps = useAnimatedProps(() => ({ y: massTop(t.get()) + MASS_H - 6 }));
  // the shadow of the ball on the ground follows it and shrinks as the ball goes up
  const shadowProps = useAnimatedProps(() => {
    const u = Math.min(1, (t.get() % CYCLE) / FLIGHT);
    return { cx: FROM + RANGE * u, rx: BALL_R * (1.5 - 1.1 * 4 * u * (1 - u)), opacity: 0.22 * Math.min(1, u * 12, (1 - u) * 12) };
  });
  const springProps = useAnimatedProps(() => ({ d: springPath(massTop(t.get())) }));

  // a faint drawing grid, every 20 units
  let grid = '';
  for (let x = 20; x < W; x += 20) grid += `M${x} 0 V${sheet} `;
  for (let y = 20; y < sheet; y += 20) grid += `M0 ${y} H${W} `;

  return (
    <Svg width={width} height={height} viewBox={`0 0 ${W} ${sheet}`} accessibilityLabel="A ball flying along its arc and a mass swinging on a spring">
      <Path d={grid} stroke={p.paperLine} strokeWidth={0.8} opacity={0.5} />
      {/* ground under the throw */}
      <Line x1={14} y1={ground} x2={210} y2={ground} stroke={p.ink} strokeWidth={2} strokeLinecap="round" />
      <Path d={arc} stroke={ball.main} strokeOpacity={0.72} strokeWidth={2} strokeDasharray="1 7" strokeLinecap="round" fill="none" />
      <AnimatedEllipse cy={ground + 4} ry={2.2} fill={p.ink} animatedProps={shadowProps} />
      <AnimatedCircle r={BALL_R} fill={ball.face} animatedProps={ballProps} />
      <AnimatedCircle r={3} fill={dark ? p.ink : p.page} animatedProps={glintProps} />
      {/* the spring hangs from a beam */}
      <Path d="M234 15l7-7 M244 15l7-7 M254 15l7-7 M264 15l7-7 M274 15l7-7 M284 15l7-7" stroke={p.muted} strokeWidth={1.4} />
      <Line x1={SPRING_X - 30} y1={BEAM_Y} x2={SPRING_X + 30} y2={BEAM_Y} stroke={p.ink} strokeWidth={3} strokeLinecap="round" />
      <AnimatedPath stroke={p.ink} strokeWidth={1.8} strokeLinejoin="round" strokeLinecap="round" fill="none" animatedProps={springProps} />
      <AnimatedRect x={SPRING_X - MASS_W / 2} width={MASS_W} height={MASS_H} rx={3} fill={mass.face} animatedProps={massProps} />
      <AnimatedRect x={SPRING_X - MASS_W / 2} width={MASS_W} height={6} rx={3} fill={mass.side} animatedProps={massFootProps} />
    </Svg>
  );
}

// Let the illustration take spare height after the actual type has wrapped.
// Growing type always keeps priority over this non-essential drawing.
export function SceneBox() {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const width = Math.min(room.width, (room.height - 16) / SCENE_RATIO);
  const height = Math.min(room.height - 16, width * 0.65);
  return (
    <View style={{ flexGrow: 1, minHeight: 24 }} aria-hidden accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants" pointerEvents="none"
      onLayout={({ nativeEvent: { layout: { width, height } } }) => setRoom({ width, height })}>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
        {height >= 50 && <CourseScene width={width} height={height} />}
      </View>
    </View>
  );
}
