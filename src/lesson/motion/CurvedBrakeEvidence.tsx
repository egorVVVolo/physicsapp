import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { brakeTraceDisplacement, brakeTraceGeometry, brakeTraceVelocity, curvedBrake, type BrakeTrace } from '@/physics/curved-trace';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { Body } from '../text';

const width = 288, height = 104;
const left = 28, right = 252, top = 27, baseline = 72;
const timeX = (t: number) => left + (right - left) * t / curvedBrake.duration;
const speedY = (v: number) => baseline - (baseline - top) * v / curvedBrake.initial;
const point = (r: { time: number; velocity: number }) => `${timeX(r.time)} ${speedY(r.velocity)}`;
const { start, control, end } = brakeTraceGeometry();
const recorded = `M${point(start)} Q${point(control)} ${point(end)}`;
const chord = `M${point(start)} L${point(end)}`;
const area = (trace: BrakeTrace) => `${trace === 'observed' ? recorded : chord} L${left} ${baseline} Z`;
const ticks = { time: [0, 1, 2, 3], speed: [0, 2, 4, 6] };
const between = [1, 2].map(t => `${brakeTraceVelocity('observed', t).toFixed(2)} at ${t} second${t === 1 ? '' : 's'}`);
const description = 'Recorded velocity in metres per second against time in seconds. ' +
  `Readings: ${curvedBrake.initial} at 0 seconds, ${between.join(', ')}, and 0 at ${curvedBrake.duration} seconds.`;

function BrakePlot({ comparison }: { comparison?: BrakeTrace }) {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const viewed = comparison === 'straight' ? teal : blue;
  const units = comparison === 'straight' ? 'Straight line joining the same endpoints. ' : 'Recorded curve. ';
  const label = comparison
    ? `${units}Area from 0 to ${curvedBrake.duration} seconds: ${brakeTraceDisplacement(comparison)} metres.`
    : description;
  return <View style={[styles.plot, { backgroundColor: p.paper }]}
    testID={comparison ? 'assume-trace-compare-plot' : 'assume-trace'}
    accessible accessibilityRole="image" accessibilityLabel={label}>
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      {comparison && <Path testID="assume-trace-area" d={area(comparison)} fill={viewed.fill} />}
      {ticks.speed.map(v => (
        <Line key={v} x1={left} x2={right} y1={speedY(v)} y2={speedY(v)} stroke={p.paperLine} strokeWidth={1} />
      ))}
      <Path d={`M${left} ${top}V${baseline}H${right}`} fill="none" stroke={p.muted} strokeWidth={1.4} />
      <SvgText x={9} y={17} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Velocity (m/s)</SvgText>
      <SvgText x={280} y={101} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Time (s)</SvgText>
      {ticks.speed.map(v => <SvgText key={v} x={left - 7} y={speedY(v) + 4}
        textAnchor="end" fill={p.ink} fontFamily={font.bodyMedium} fontSize={15}>{v}</SvgText>)}
      {ticks.time.map(t => <SvgText key={t} x={timeX(t)} y={89}
        textAnchor="middle" fill={p.ink} fontFamily={font.bodyMedium} fontSize={15}>{t}</SvgText>)}
      <Path testID="assume-trace-curve" d={recorded} fill="none"
        stroke={blue.edge} strokeWidth={3} strokeLinecap="round" />
      {comparison && <Path testID="assume-trace-chord" d={chord} fill="none"
        stroke={comparison === 'straight' ? teal.edge : p.muted}
        strokeWidth={comparison === 'straight' ? 3 : 1.8} strokeDasharray="5 4" strokeLinecap="round" />}
      <Circle cx={left} cy={top} r={3.1} fill={p.paper} stroke={blue.edge} strokeWidth={1.8} />
      <Circle cx={right} cy={baseline} r={3.1} fill={p.paper} stroke={blue.edge} strokeWidth={1.8} />
    </Svg>
  </View>;
}

export function CurvedBrakeEvidence() {
  return <BrakePlot />;
}

export function CurvedBrakeWhy() {
  const { palette: p } = useTheme();
  const [picked, setPicked] = useState<BrakeTrace>('observed');
  const label = picked === 'observed' ? 'Displacement' : 'Straight line';
  const readings = `${label}: ${brakeTraceDisplacement(picked)} m`;
  return <View testID="assume-trace-compare" style={styles.group}>
    <BrakePlot comparison={picked} />
    <View style={styles.controls}>
      {(['observed', 'straight'] as const).map(trace => {
        const selected = picked === trace;
        return <Pressable key={trace} accessibilityRole="button" aria-pressed={selected}
          accessibilityLabel={trace === 'observed' ? 'Observed curve' : 'Straight line'} accessibilityState={{ selected }}
          style={({ pressed }) => [styles.control, { backgroundColor: selected ? p.ink : p.page,
            borderColor: selected ? p.ink : p.lineStrong, opacity: pressed ? .75 : 1 }]}
          onPress={() => setPicked(trace)}>
          <Text style={[styles.controlLabel, { color: selected ? p.page : p.ink }]}>{trace === 'observed' ? 'Curve' : 'Straight'}</Text>
        </Pressable>;
      })}
    </View>
    <Text testID="assume-trace-reading" accessibilityLiveRegion="polite"
      style={[styles.reading, { color: p.ink }]}>{readings}</Text>
    <Body>{`The slope changes, so acceleration changes. The line adds ${brakeTraceDisplacement('straight') - brakeTraceDisplacement('observed')} m.`}</Body>
  </View>;
}

const styles = StyleSheet.create({
  plot: { width: '100%', maxWidth: 384, alignSelf: 'center', borderRadius: radius.m },
  group: { gap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  control: { minHeight: 44, paddingHorizontal: 13, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: radius.m },
  controlLabel: { fontFamily: font.bodyMedium, fontSize: 15 },
  reading: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 25 },
});
