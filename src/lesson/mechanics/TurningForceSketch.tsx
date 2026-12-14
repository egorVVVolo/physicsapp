// Static exam drawings. Only the givens are drawn: no projection, lever-arm length, or turning arrow.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text } from 'react-native-svg';
import { PEDAL, WHEEL } from '@/content/turning-forces';
import { Bearing, face } from '@/figures/momentum/LabKit';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { decorativeSvg } from './decorative-svg';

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
    <Line x1={x} x2={x} y1={start} y2={end} stroke={p.paper} strokeWidth={6} strokeLinecap="round" />
    <Line testID={name} x1={x} x2={x} y1={start} y2={end} stroke={p.force} strokeWidth={2.8} strokeLinecap="round" />
    <Path d={`M${x - 5} ${back} L${x} ${end} L${x + 5} ${back}`} fill="none" stroke={p.force} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
  </G>;
}

export function PedalSketch() {
  const { palette: p } = useTheme();
  const c = face('A');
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
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
      <Svg width="100%" height={161} viewBox="0 0 300 170" {...decorativeSvg}>
        <Line x1={ax} x2={252} y1={ay} y2={ay} stroke={p.muted} strokeWidth={1.3} strokeDasharray="4 5" />
        <Label x={250} y={ay - 8} text="Horizontal" anchor="end" note />
        <Path d={`M${ax + arc} ${ay} A${arc} ${arc} 0 0 1 ${ax + arc * Math.cos(theta)} ${ay + arc * Math.sin(theta)}`} fill="none" stroke={p.ink} strokeWidth={1.5} />
        <Label x={149} y={72} text={`${PEDAL.below}°`} anchor="start" />
        <Circle cx={ax} cy={ay} r={25} fill="none" stroke="#7489A3" strokeWidth={7} />
        <Circle cx={ax} cy={ay} r={28} fill="none" stroke="#526785" strokeWidth={6} strokeDasharray="2.8 6" />
        <Path d={`M${ax - 23} ${ay}h46M${ax} ${ay - 23}v46`} stroke="#8FA2B9" strokeWidth={5} />
        <Line testID="crank-axis" x1={ax} x2={x} y1={ay} y2={y} stroke={c.side} strokeWidth={16} strokeLinecap="round" />
        <Line x1={ax + 1} x2={x + 1} y1={ay - 2} y2={y - 2} stroke={c.fill} strokeWidth={13} strokeLinecap="round" />
        <Line x1={ax + 10} x2={x - 3} y1={ay + 8} y2={y - 13} stroke={c.top} strokeWidth={3} strokeLinecap="round" />
        <Bearing x={ax} y={ay} r={11} />
        <Label x={ax - 36} y={ay + 4} text="Axle" anchor="end" />
        <Line x1={ax + dx} x2={x + dx} y1={ay + dy} y2={y + dy} stroke={p.muted} strokeWidth={1.2} />
        {[{ x: ax, y: ay }, { x, y }].map((point, i) => <Line key={i} x1={point.x + dx * 0.75} x2={point.x + dx * 1.25} y1={point.y + dy * 0.75} y2={point.y + dy * 1.25} stroke={p.muted} strokeWidth={1.2} />)}
        <Label x={104} y={102} text={metre(PEDAL.r)} anchor="end" />
        <G transform={`translate(${x} ${y})`}>
          <Path d="M-22 4V-4L-15 -9H25V-1L19 4Z" fill="#24364B" />
          <Path d="M-22 -4L-15 -9H25L19 -4Z" fill="#94A4B8" />
          <Path d="M-19 0H16" stroke="#F0B967" strokeWidth={3} strokeDasharray="4 2" />
        </G>
        <VerticalPush x={x} start={y} end={y + 39} name="pedal-force" />
        <Label x={x + 15} y={y + 30} text={newton(PEDAL.F)} anchor="start" />
      </Svg>
    </View>
  );
}

export function SteeringWheelSketch() {
  const { palette: p } = useTheme();
  const c = face('B');
  const centre = 150;
  const y = 69;
  const r = 51;
  const left = centre - r;
  const right = centre + r;
  const description = `Steering wheel. The wheel is ${metre(WHEEL.across)} across. There is a ${newton(WHEEL.F)} push up at the left rim, and a ${newton(WHEEL.F)} push down at the right rim.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={157} viewBox="0 0 300 158" {...decorativeSvg}>
      <G transform={`translate(${centre} ${y})`}>
        <Path d="M-49 -9Q0 3 49 -9V3L15 10L6 50H-6L-15 10L-49 3Z" fill="#60768E" />
        <Path d="M-48 -8H48L43 -3H-43Z" fill="#BDCCDD" />
        <Circle cy={3} r={r} fill="none" stroke={c.side} strokeWidth={15} />
        <Circle r={r} fill="none" stroke={c.edge} strokeWidth={13} />
        <Circle cy={-1} r={r} fill="none" stroke={c.fill} strokeWidth={10} />
        <Path d="M-47 -20A51 51 0 0 1 36 -37" stroke={c.top} strokeWidth={3} strokeLinecap="round" fill="none" />
        <Bearing x={0} y={0} r={16} />
        <Path d="M-2 -57H2V-46H-2Z" fill="#FFB561" />
      </G>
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
  paper: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 6, paddingVertical: 6 },
});
