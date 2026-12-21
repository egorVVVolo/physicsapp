import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';
import type { DailyLab } from './catalog';
import { LabSketch } from './LabSketch';

// Measurements are authoritative immediately; motion only draws the evidence.
// A restored receipt or reduced-motion reveal never runs another animation.
export function LabReadout({ lab, result, animate, compact, showSketch }: { lab: DailyLab; result: boolean; animate: boolean; compact: boolean; showSketch: boolean }) {
  const { palette: p, dark } = useTheme();
  const reduced = useReducedMotionPref();
  const trace = dark ? motionTrace.dark : motionTrace.light;
  const collision = lab.id === 'sticky-or-springy';
  const max = Math.max(0, ...lab.visual.lanes.map(lane => lane.amount));
  const k = useSharedValue(1);
  useEffect(() => {
    k.set(1);
    if (result && animate && !reduced) {
      k.set(0);
      k.set(withTiming(1, { duration: 540, easing: Easing.out(Easing.cubic) }));
    }
  }, [animate, k, reduced, result]);
  return <View style={[s.instrument, compact && s.compactInstrument, { backgroundColor: p.paper }]} testID="daily-readout">
    {showSketch && <LabSketch id={lab.id} result={result} />}
    {result && <Text accessibilityRole="header" style={[s.quantity, { color: p.ink }]}>{lab.visual.quantity}</Text>}
    {lab.visual.lanes.map((lane, i) => {
      const color = i === 0 ? trace.blue.edge : trace.teal.edge;
      return <View key={lane.label} style={s.lane}>
        <View style={[s.row, !result && { gap: 7 }]}>
          <Text style={[s.source, { color }]}>{lane.label}</Text>
          <Text style={[s.reading, { color: result ? p.ink : p.muted }]}>{result ? lane.reading : lane.condition}</Text>
          {!result && collision && !showSketch && <CollisionTrack edge={color} fill={i === 0 ? trace.blue.fill : trace.teal.fill} />}
        </View>
        {result && <Trace ratio={max > 0 ? lane.amount / max : 0} k={k} color={color} grid={p.paperLine} />}
      </View>;
    })}
  </View>;
}

function CollisionTrack({ edge, fill }: { edge: string; fill: string }) {
  // Preview depicts only shared incoming motion. The outgoing motion and
  // the measured comparison are deliberately kept for the result.
  const { palette: p } = useTheme();
  return <Svg width={72} height={19} viewBox="0 0 72 19" aria-hidden>
    <Circle cx={14} cy={9.5} r={7} strokeWidth={1.6} stroke={edge} fill={fill} />
    <Line x1={27} y1={9.5} x2={53} y2={9.5} stroke={edge} strokeWidth={1.7} />
    <Path d="M48 5.5l5 4-5 4" fill="none" stroke={edge} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    <Path d="M63 2v15m0-14 6 3m-6 3 6 3m-6 3 6 3" fill="none" stroke={p.muted} strokeWidth={1.2} />
  </Svg>;
}

function Trace({ ratio, color, grid, k }: { ratio: number; color: string; grid: string; k: { get: () => number } }) {
  const width = useAnimatedStyle(() => ({ width: `${ratio * 100 * k.get()}%` as `${number}%` }));
  return <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[s.track, { backgroundColor: grid }]}>
    <Animated.View style={[s.fill, { backgroundColor: color }, width]} />
  </View>;
}

const s = StyleSheet.create({
  instrument: { borderRadius: 16, paddingVertical: 15, paddingHorizontal: 16, gap: 11 },
  compactInstrument: { paddingVertical: 8, paddingHorizontal: 12, gap: 5 },
  quantity: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 23 },
  lane: { gap: 3 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 1 },
  source: { fontFamily: font.bodyBold, fontSize: 16, lineHeight: 21 },
  reading: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 21, flexShrink: 1, fontVariant: ['tabular-nums'] },
  track: { height: 6, overflow: 'hidden', borderRadius: 3 },
  fill: { height: 6, borderRadius: 3 },
});
