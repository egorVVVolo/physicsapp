// One slow-motion exposure, with matching pairs of dots left behind.
// The rig and trails stay still. Only two ball layers, two shadows and the
// horizontal sight line move, driven by the very same fraction of flight.
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { flightAt } from '@/physics/first-flight';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, levelColors, solidTones, darkSolidTones } from '@/theme/tokens';

type Ball = 'drop' | 'launch';

/** The dot and the ring distinguish the balls even in greyscale. */
export function Marble({ kind, size }: { kind: Ball; size: number }) {
  const tones = kind === 'drop' ? levelColors.forces : levelColors.fluids;
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <Circle cx={24} cy={24} r={24} fill={tones.lip} />
      <Circle cx={23} cy={22} r={22} fill={tones.face} />
      <Path d="M3 19A21 21 0 0 1 36 5Q15 6 8 30Q4 26 3 19" fill={tones.inner} />
      <Ellipse cx={15} cy={9} rx={5.5} ry={2.6} transform="rotate(-32 15 9)" fill="white" opacity={0.78} />
      {kind === 'drop'
        ? <Circle cx={25} cy={24} r={5} fill="white" />
        : <Circle cx={25} cy={24} r={7} fill="none" stroke="white" strokeWidth={3} />}
    </Svg>
  );
}

type BenchProps = {
  width: number; height: number; time: SharedValue<number>; fast: boolean;
  ready: boolean; finished: boolean;
};

export function FlightBench({ width: w, height: h, time, fast, ready, finished }: BenchProps) {
  const { palette: p, dark, level } = useTheme();
  const metal = (dark ? darkSolidTones : solidTones).slab;
  const blue = level(courseBlue);
  const a = level(levelColors.forces), b = level(levelColors.fluids);
  const r = Math.min(w * 0.067, h * 0.104);
  const x = w * 0.205, u = w * 0.465, range = w * 0.212;
  const arm = Math.min(h * 0.084, 21);
  const y = arm * 1.93 + r;
  const floor = h - arm * 1.2;
  const fall = floor - y - r;
  const distance = flightAt(1, fast).across * range;
  const support = w * 0.065;
  const rail = w * 0.55;

  // Horizontal line through the centres: stretching about its midpoint
  // needs half of the travel as an offset, so its left end stays at x.
  const sight = useAnimatedStyle(() => {
    const { across, down } = flightAt(time.get(), fast);
    return {
      opacity: time.get() > 0 && time.get() < 1 ? 0.65 : 0,
      transform: [{ translateX: range * across / 2 }, { translateY: fall * down }, { scaleX: 1 + range * across / (u - x) }],
    };
  });

  return (
    <View testID="first-flight-scene" style={{ width: w, height: h }} accessible accessibilityRole="image"
      accessibilityLabel={ready ? 'Left ball held still. Right ball about to launch horizontally from the same height.'
        : finished ? 'At each marked instant both balls were at the same height. Only the right ball moved sideways.'
        : 'The horizontal line joins the balls at the same instant.'}>
      <Svg width={w} height={h} style={StyleSheet.absoluteFill} aria-hidden>
        {/* A freestanding drop rig with a ruler, two release pads and a flat floor. */}
        <Rect x={support - arm * 0.46} y={arm} width={arm} height={floor - arm} fill={metal.left} />
        <Rect x={support - arm * 0.46} y={arm} width={arm * 0.23} height={floor - arm} fill={metal.right} />
        {Array.from({ length: 13 }, (_, i) =>
          <Line key={i} x1={support + arm * (i % 3 ? 0.27 : 0.04)} x2={support + arm * 0.54}
            y1={y + fall * i / 12} y2={y + fall * i / 12} stroke={p.muted} strokeWidth={1.2} />)}
        {[x, u].map((cx, i) => <G key={i}>
          <Rect x={cx - arm * 0.48} y={arm} width={arm * 0.96} height={arm * 0.8} fill={metal.right} />
          <Rect x={cx - arm * 0.8} y={arm * 1.56} width={arm * 1.6} height={arm * 0.37}
            rx={arm * 0.15} fill={dark ? p.muted : p.draw} />
        </G>)}
        <Rect x={support - arm * 0.69} y={arm * 0.12} width={rail - support + arm * 0.69}
          height={arm * 1.13} rx={arm * 0.32} fill={blue.lip} />
        <Rect x={support - arm * 0.69} y={0} width={rail - support + arm * 0.69}
          height={arm * 0.93} rx={arm * 0.32} fill={blue.face} />
        <Path d={`M${support - arm * 0.28} ${arm * 0.15}H${rail - arm * 0.42}`}
          stroke={blue.inner} strokeWidth={1.6} strokeLinecap="round" />
        {[support, x, u].map(cx => <Circle key={cx} cx={cx} cy={arm * 0.55} r={arm * 0.17} fill={blue.soft} />)}
        <Rect x={0} y={floor - arm * 0.33} width={w} height={arm * 1.48} rx={arm * 0.47} fill={metal.right} />
        <Rect x={0} y={floor - arm * 0.33} width={w} height={arm * 0.91} rx={arm * 0.42} fill={metal.top} />
        <Rect x={support - arm * 0.9} y={floor - arm * 0.53} width={arm * 1.85} height={arm * 0.82}
          rx={arm * 0.22} fill={blue.side} />
        <Rect x={support - arm * 0.9} y={floor - arm * 0.53} width={arm * 1.85} height={arm * 0.31}
          rx={arm * 0.14} fill={blue.inner} />
        {ready && <Path d={`M${u + r + 8} ${y}h${distance}m${-r * 0.46} ${-r * 0.46}l${r * 0.46} ${r * 0.46}l${-r * 0.46} ${r * 0.46}`}
          stroke={b.text} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
        {finished && <G>
          <Line x1={x} y1={y} x2={x} y2={floor - r} stroke={a.text} strokeWidth={2} />
          {/* x is linear and y is quadratic, hence this exact Bézier. */}
          <Path d={`M${u} ${y}Q${u + distance / 2} ${y} ${u + distance} ${floor - r}`} stroke={b.text} strokeWidth={2} fill="none" />
          {[0, 1 / 3, 2 / 3].map(t => {
            const point = flightAt(t, fast);
            const cy = y + fall * point.down;
            const cx = u + range * point.across;
            return <G key={t}>
              {t !== 0 && <Line x1={x} x2={cx} y1={cy} y2={cy} stroke={p.faint} strokeDasharray="4 5" strokeWidth={1.5} />}
              <Circle cx={x} cy={cy} r={t === 0 ? 2.5 : 4} fill={a.text} />
              <Circle cx={cx} cy={cy} r={t === 0 ? 2.5 : 4} stroke={b.text} strokeWidth={2} fill={p.page} />
            </G>;
          })}
        </G>}
      </Svg>
      <Animated.View style={[styles.sight, { top: y - 1, left: x, width: u - x, backgroundColor: p.faint }, sight]} />
      <MovingBall kind="drop" origin={x} {...{ y, r, floor, fall, time, fast, range }} />
      <MovingBall kind="launch" origin={u} {...{ y, r, floor, fall, time, fast, range }} />
    </View>
  );
}

function MovingBall({ kind, origin, y, r, floor, fall, time, fast, range }: {
  kind: Ball; origin: number; y: number; r: number; floor: number; fall: number;
  time: SharedValue<number>; fast: boolean; range: number;
}) {
  const { palette: p } = useTheme();
  const position = useAnimatedStyle(() => {
    const { down, across } = flightAt(time.get(), fast);
    return { transform: [{ translateX: kind === 'drop' ? 0 : range * across }, { translateY: fall * down }] };
  });
  const shadow = useAnimatedStyle(() => {
    const { down, across } = flightAt(time.get(), fast);
    return { opacity: 0.14 + 0.33 * down,
      transform: [{ translateX: kind === 'drop' ? 0 : range * across }, { scaleX: 1 - 0.34 * down }] };
  });
  return (
    <>
      <Animated.View style={[styles.shadow, { backgroundColor: p.muted, left: origin - r, top: floor - r * 0.1, width: 2 * r, height: r * 0.28 }, shadow]} />
      <Animated.View testID={`first-flight-ball-${kind}`} style={[styles.ball, { left: origin - r, top: y - r }, position]}>
        <Marble kind={kind} size={r * 2} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  ball: { position: 'absolute' },
  sight: { position: 'absolute', height: 2 },
  shadow: { position: 'absolute', borderRadius: 100 },
});
