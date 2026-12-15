import { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Path, Rect, Text as Digit } from 'react-native-svg';
import { EndFace, useBench } from '@/figures/MaterialsBench';
import { useAppActive } from '@/figures/anim';
import { gaugeRun, type GaugeId } from '@/physics/micrometer';
import { font, motion } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import { mm } from './micrometer-lab';

// The enlarged gap measures the actual specimen, not its biased display.
// The housing conceals the sliding spindle. The wire clears both faces
// before they meet; the display settles only when there is contact again.
export function MicrometerFigure({ id, empty }: { id: GaugeId; empty: boolean }) {
  const { steel, copper, leaf, dark } = useBench();
  // Set the open position as a fraction of the drawing, even in static
  // markup. Only the subsequent closing motion needs the measured width.
  const [width, setWidth] = useState(0);
  const reduced = useReducedMotionPref();
  const active = useAppActive();
  const run = gaugeRun(id);
  const gap = run.corrected * 90;
  const scale = width / 360;
  const canvas = { width: '100%', height: '100%', viewBox: '0 0 360 160', 'aria-hidden': true } as const;
  const t = useSharedValue(empty ? 1 : 0);
  useEffect(() => {
    if (!empty || reduced) {
      t.set(empty ? 1 : 0);
    } else if (active && t.get() < 1) {
      t.set(withTiming(1, { duration: motion.scene * (1 - t.get()), easing: Easing.linear }));
      return () => cancelAnimation(t);
    }
  }, [empty, reduced, active, t]);
  const wire = useAnimatedStyle(() => {
    const u = Math.min(1, t.get() * 2);
    return { transform: [{ translateY: -scale * 74 * u * u }], opacity: 1 - u ** 4 };
  });
  const spindle = useAnimatedStyle(() => {
    const u = Math.max(0, t.get() * 2 - 1);
    return { transform: [{ translateX: -gap * scale * u * (2 - u) }] };
  });
  // Keep the new reading hidden from its first paint until contact. React
  // can replace the digits before a changed worklet runs on the UI thread.
  const display = useAnimatedStyle(() => ({ opacity: Math.max(0, 20 * t.get() - 19) }));
  const reading = mm(empty ? run.zero : run.reading);
  const frame = 'M9 49 Q9 42 17 42 H34 V77 C34 114 60 128 87 128 Q130 128 144 80 H177 Q168 157 88 157 C42 157 9 130 9 81 Z';

  return <View style={s.device} onLayout={e => setWidth(e.nativeEvent.layout.width)}
    accessible accessibilityRole="image" accessibilityLiveRegion="polite"
    accessibilityLabel={(empty ? 'Empty jaws closed. ' : 'Wire between the jaws. ') + 'Gauge reads ' + reading.replace('−', 'minus ')}>
    <Animated.View style={[StyleSheet.absoluteFill, wire]}>
      <Svg {...canvas}>
        <Circle cx={54 + gap / 2} cy={62} r={gap / 2} fill={copper.side} />
        <Circle cx={54 + gap / 2} cy={62} r={gap / 2 - 2} fill={copper.face} />
        <Path d={`M60 59 a${gap / 2 - 6} ${gap / 2 - 6} 0 0 1 ${gap / 2 - 6} ${6 - gap / 2}`}
          stroke={copper.highlight} strokeWidth={3} strokeLinecap="round" fill="none" />
      </Svg>
    </Animated.View>
    <Animated.View style={[s.spindle, { left: `${100 * gap / 360}%` }, spindle]}>
      <Svg {...canvas} viewBox="0 0 180 160">
        <Rect x={54} y={51} width={110} height={22} fill={steel.side} />
        <Rect x={57} y={52} width={107} height={17} fill={steel.face} />
        <Path d="M58 56H159" stroke={steel.highlight} strokeWidth={4} />
        <Rect x={54} y={49} width={5} height={26} rx={1} fill={steel.edge} />
      </Svg>
    </Animated.View>
    <View style={StyleSheet.absoluteFill}>
      <Svg {...canvas}>
        <Path d={frame} fill={leaf.lip} />
        <Path d={frame} transform="translate(0 -5)" fill={leaf.face} />
        <Path d="M14 48V80Q14 131 67 145" fill="none" stroke={leaf.inner} strokeWidth={4} strokeLinecap="round" />
        <Path d="M49 129Q82 150 122 131" fill="none" stroke={leaf.lip} strokeWidth={11} strokeLinecap="round" />
        <Rect x={6} y={42} width={26} height={40} rx={6} fill={leaf.lip} />
        <Rect x={9} y={43} width={21} height={34} rx={4} fill={leaf.inner} />
        <Rect x={26} y={51} width={27} height={22} fill={steel.side} />
        <Rect x={26} y={52} width={23} height={17} fill={steel.face} />
        <Path d="M27 56H49" stroke={steel.highlight} strokeWidth={4} />
        <Rect x={49} y={49} width={5} height={26} rx={1} fill={steel.edge} />
        <Rect x={119} y={45} width={234} height={34} rx={6} fill={steel.side} />
        <Rect x={120} y={47} width={231} height={24} rx={4} fill={steel.face} />
        <Rect x={286} y={35} width={48} height={53} rx={5} fill={steel.side} />
        <Rect x={286} y={35} width={48} height={45} rx={5} fill={steel.face} />
        {Array.from({ length: 7 }, (_, i) =>
          <Path key={i} d={`M290 ${41 + i * 6}h40`} stroke={i === 1 ? steel.highlight : steel.edge}
            strokeWidth={2.2} strokeLinecap="round" />)}
        <Rect x={131} y={21} width={148} height={88} rx={16} fill={steel.side} />
        <Rect x={129} y={15} width={148} height={88} rx={16} fill={steel.edge} />
        <Path d="M133 38v-6q0-13 13-13h112" fill="none" stroke={steel.face} strokeWidth={3} strokeLinecap="round" />
        <Rect x={136} y={30} width={134} height={56} rx={7} fill={steel.side} />
        <Rect x={138} y={33} width={130} height={50} rx={5} fill={dark ? '#C3DBD0' : '#E0F0DD'} />
        <G fill={steel.face}><Circle cx={146} cy={94} r={3} /><Circle cx={261} cy={94} r={3} /></G>
      </Svg>
    </View>
    <Animated.View key={reading} style={[StyleSheet.absoluteFill, empty && !reduced && display]}>
      <Svg {...canvas}>
        <Digit x={203} y={68} textAnchor="middle" fontFamily={font.monoBold} fontSize={24} fill="#162621">
          {reading}
        </Digit>
      </Svg>
    </Animated.View>
  </View>;
}

export function WireComparison({ id, reveal }: { id: GaugeId; reveal: boolean }) {
  const { p } = useBench();
  const { width, height } = useWindowDimensions();
  const { reading, corrected, raw, fixed } = gaugeRun(id);
  const size = height <= 680 ? 84 : Math.min(135, (width - 48) / 2);
  return <View style={s.comparison} accessibilityLiveRegion="polite">
    {[reading, corrected].map((diameter, i) => <View key={i} style={s.column}>
      <Text style={[s.label, { color: p.muted }]}>{i ? 'Corrected' : 'As read'}</Text>
      <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden>
        <EndFace x={49} y={49} radius={diameter * 72} warm />
      </Svg>
      <Text style={[s.number, { color: p.ink }]}>{mm(diameter)}</Text>
      {reveal && <Text style={[s.number, { color: p.forceText }]}>
        {Math.round((i ? fixed : raw).gpa)} GPa
      </Text>}
    </View>)}
  </View>;
}

const s = StyleSheet.create({
  device: { alignSelf: 'center', width: '100%', maxWidth: 430, aspectRatio: 360 / 160, overflow: 'hidden' },
  spindle: { position: 'absolute', top: 0, width: '50%', height: '100%' },
  comparison: { flexDirection: 'row', alignSelf: 'center', width: '100%', maxWidth: 430, gap: 8 },
  column: { flex: 1, alignItems: 'center', gap: 2 },
  label: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  number: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 26, fontVariant: ['tabular-nums'] },
});
