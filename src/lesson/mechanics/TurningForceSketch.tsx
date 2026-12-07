// Static exam drawings. Only the givens are drawn: no projection, lever-arm length, or turning arrow.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text } from 'react-native-svg';
import { PEDAL, WHEEL } from '@/content/turning-forces';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { Prompt } from '../text';

const metre = (value: number) => `${fixed(value, 2)} m`;
const newton = (value: number) => `${value} N`;

function Label({ x, y, text, note = false, anchor = 'middle' }: { x: number; y: number; text: string; note?: boolean; anchor?: 'start' | 'middle' | 'end' }) {
  const { palette: p } = useTheme();
  return <Text x={x} y={y} textAnchor={anchor} fontSize={note ? 14 : 16} fontFamily={note ? font.bodyMedium : font.bodySemi} fill={note ? p.muted : p.ink}>{text}</Text>;
}

function VerticalPush({ x, start, end, name }: { x: number; start: number; end: number; name: string }) {
  const { palette: p } = useTheme();
  const back = end - 7 * Math.sign(end - start);
  return <G>
    <Line testID={name} x1={x} x2={x} y1={start} y2={end} stroke={p.select} strokeWidth={2.8} strokeLinecap="round" />
    <Path d={`M${x - 5} ${back} L${x} ${end} L${x + 5} ${back}`} fill="none" stroke={p.select} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
  </G>;
}

export function PedalPaper({ prompt }: { prompt: string }) {
  const { palette: p, soft } = useTheme();
  const ax = 101;
  const ay = 40;
  const theta = PEDAL.below * Math.PI / 180;
  const length = 94;
  const x = ax + length * Math.cos(theta);
  const y = ay + length * Math.sin(theta);
  const arc = 37;
  const dx = -16 * Math.sin(theta);
  const dy = 16 * Math.cos(theta);
  const description = `Bicycle crank. The ${metre(PEDAL.r)} crank points ${PEDAL.below} degrees below the horizontal, to the right of the axle. A ${newton(PEDAL.F)} force acts vertically down at the pedal.`;
  return <View style={styles.group}>
    <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
      <Svg width="100%" height={161} viewBox="0 0 300 170" accessibilityElementsHidden aria-hidden>
        <Line x1={ax} x2={252} y1={ay} y2={ay} stroke={p.muted} strokeWidth={1.3} strokeDasharray="4 5" />
        <Label x={250} y={ay - 8} text="Horizontal" anchor="end" note />
        <Path d={`M${ax + arc} ${ay} A${arc} ${arc} 0 0 1 ${ax + arc * Math.cos(theta)} ${ay + arc * Math.sin(theta)}`} fill="none" stroke={p.ink} strokeWidth={1.5} />
        <Label x={149} y={72} text={`${PEDAL.below}°`} anchor="start" />
        <Line testID="crank-axis" x1={ax} x2={x} y1={ay} y2={y} stroke={soft.A.edge} strokeWidth={10} strokeLinecap="round" />
        <Line x1={ax} x2={x} y1={ay} y2={y} stroke={soft.A.fill} strokeWidth={6} strokeLinecap="round" />
        <Circle cx={ax} cy={ay} r={8} fill={soft.metal.fill} stroke={p.ink} strokeWidth={1.6} />
        <Circle cx={ax} cy={ay} r={2.6} fill={p.ink} />
        <Label x={ax - 14} y={ay + 4} text="Axle" anchor="end" />
        <Line x1={ax + dx} x2={x + dx} y1={ay + dy} y2={y + dy} stroke={p.muted} strokeWidth={1.2} />
        {[{ x: ax, y: ay }, { x, y }].map((point, i) => <Line key={i} x1={point.x + dx * 0.75} x2={point.x + dx * 1.25} y1={point.y + dy * 0.75} y2={point.y + dy * 1.25} stroke={p.muted} strokeWidth={1.2} />)}
        <Label x={104} y={102} text={metre(PEDAL.r)} anchor="end" />
        <Line x1={x - 13} x2={x + 13} y1={y} y2={y} stroke={p.ink} strokeWidth={4} strokeLinecap="round" />
        <VerticalPush x={x} start={y} end={y + 39} name="pedal-force" />
        <Label x={x + 15} y={y + 30} text={newton(PEDAL.F)} anchor="start" />
      </Svg>
    </View>
    <Prompt>{prompt}</Prompt>
  </View>;
}

export function SteeringWheelSketch() {
  const { palette: p, soft } = useTheme();
  const centre = 150;
  const y = 69;
  const r = 51;
  const left = centre - r;
  const right = centre + r;
  const description = `Steering wheel. The wheel is ${metre(WHEEL.across)} across. There is a ${newton(WHEEL.F)} push up at the left rim, and a ${newton(WHEEL.F)} push down at the right rim.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={157} viewBox="0 0 300 158" accessibilityElementsHidden aria-hidden>
      <Circle cx={centre} cy={y} r={r} fill="none" stroke={soft.A.edge} strokeWidth={8} />
      <Circle cx={centre} cy={y} r={r} fill="none" stroke={soft.A.fill} strokeWidth={5} />
      <Path d={`M${centre} ${y} V${y - r + 4} M${centre - 41} ${y + 25} L${centre} ${y} L${centre + 41} ${y + 25}`} fill="none" stroke={soft.A.edge} strokeWidth={4} strokeLinecap="round" />
      <Circle cx={centre} cy={y} r={12} fill={soft.metal.fill} stroke={p.ink} strokeWidth={1.5} />
      <Circle cx={centre} cy={y} r={3} fill={p.ink} />
      <VerticalPush x={left} start={y} end={y - 43} name="wheel-force-left" />
      <VerticalPush x={right} start={y} end={y + 43} name="wheel-force-right" />
      <Label x={left - 12} y={y - 20} text={newton(WHEEL.F)} anchor="end" />
      <Label x={right + 12} y={y + 25} text={newton(WHEEL.F)} anchor="start" />
      <Path d={`M${left} 100 V142 M${right} 121 V142`} fill="none" stroke={p.muted} strokeWidth={1.1} strokeDasharray="3 4" />
      <Path d={`M${left} 135 H${right} M${left} 130 V140 M${right} 130 V140`} fill="none" stroke={p.muted} strokeWidth={1.4} />
      <Label x={centre} y={153} text={`${metre(WHEEL.across)} across`} />
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 12 },
  paper: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 6, paddingVertical: 6 },
});
