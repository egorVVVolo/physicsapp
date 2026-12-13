// Compact reference sketches for two Skill checks. Only the positions, directions and given values are shown.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text } from 'react-native-svg';
import { ANGLE, ANSWERS as CRATE, n0, PULL } from '@/content/drawing-the-forces';
import { PAINTER } from '@/content/keeping-balance';
import { ForceArrow } from '@/figures/draw';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { decorativeSvg } from './decorative-svg';

function Label({ x, y, text, anchor = 'middle', note = false }: { x: number; y: number; text: string; anchor?: 'start' | 'middle' | 'end'; note?: boolean }) {
  const { palette: p } = useTheme();
  return <Text x={x} y={y} textAnchor={anchor} fontSize={note ? 14 : 16} fontFamily={note ? font.bodyMedium : font.bodySemi} fill={note ? p.muted : p.ink}>{text}</Text>;
}

export function PoleCheckSketch() {
  const { palette: p, soft } = useTheme();
  const x = 137;
  const y = 62;
  const theta = ANGLE * Math.PI / 180;
  const at = (length: number) => [x + length * Math.cos(theta), y + length * Math.sin(theta)] as const;
  const tip = at(88);
  const arc = at(54);
  const description = `Forces on the sliding crate. It slides steadily across a level floor. The weight is ${n0(CRATE.weight)} down. The pole pushes ${n0(PULL)} at ${ANGLE} degrees below horizontal. Friction acts left; the normal reaction acts up and is unknown. The arrows are not to scale.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={139} viewBox="0 0 300 140" {...decorativeSvg}>
      <Rect x={x - 11} y={y - 11} width={22} height={22} rx={4} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={1.5} />
      <Line x1={x} x2={x + 112} y1={y} y2={y} stroke={p.muted} strokeWidth={1.1} strokeDasharray="4 5" />
      <Label x={x + 112} y={y - 8} text="Horizontal" anchor="end" note />
      <Path d={`M${x + 54} ${y} A54 54 0 0 1 ${arc[0]} ${arc[1]}`} fill="none" stroke={p.ink} strokeWidth={1.2} />
      <ForceArrow x1={x} y1={y} x2={tip[0]} y2={tip[1]} color={p.force} width={2.5} />
      <Label x={x + 60} y={y + 22} text={`${ANGLE}°`} anchor="start" />
      <Label x={tip[0] + 8} y={tip[1] + 13} text={n0(PULL)} anchor="start" />
      <ForceArrow x1={x} y1={y} x2={x} y2={119} color={p.force} width={2.5} />
      <Label x={x - 8} y={112} text={`${n0(CRATE.weight)} weight`} anchor="end" />
      <ForceArrow x1={x} y1={y} x2={x} y2={20} color={p.force} width={2.5} dashed />
      <Label x={x + 12} y={27} text="Normal ?" anchor="start" />
      <ForceArrow x1={x} y1={y} x2={56} y2={y} color={p.force} width={2.5} />
      <Label x={83} y={y - 9} text="Friction" note />
      <Circle cx={x} cy={y} r={2.2} fill={p.ink} />
    </Svg>
  </View>;
}

export function TrestleCheckSketch() {
  const { palette: p, soft } = useTheme();
  const left = 44;
  const right = 254;
  const at = (distance: number) => left + (right - left) * distance / PAINTER.L;
  const person = at(PAINTER.at);
  const middle = at(PAINTER.L / 2);
  const y = 61;
  const description = `Forces on the plank. The left trestle is the reference point. Both trestles push up at the ends. The painter's weight acts down ${PAINTER.at.toFixed(1)} metres from the left trestle and the plank's weight acts down at its middle. The arrows show positions and directions, not force magnitudes.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={130} viewBox="0 0 300 132" {...decorativeSvg}>
      {[left, right].map(x => <Path key={x} d={`M${x - 13} 93 L${x} 65 L${x + 13} 93 Z M${x - 8} 85 H${x + 8}`} fill={soft.metal.fill} stroke={p.draw} strokeWidth={1.45} strokeLinejoin="round" />)}
      <Rect x={left - 7} y={y - 4} width={right - left + 14} height={8} rx={3} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={1.6} />
      {[left, right].map(x => <ForceArrow key={x} x1={x} y1={y} x2={x} y2={28} color={p.force} width={2.5} />)}
      <ForceArrow x1={person} y1={28} x2={person} y2={y} color={p.force} width={2.5} />
      <ForceArrow x1={middle} y1={y} x2={middle} y2={94} color={p.force} width={2.5} />
      <Circle cx={left} cy={y} r={3.5} fill={p.ink} />
      <Label x={person} y={21} text="Painter" />
      <Label x={middle} y={115} text="Plank" />
      <Label x={left} y={113} text="Left trestle" note />
      <Label x={right} y={113} text="Right trestle" note />
    </Svg>
  </View>;
}

const styles = StyleSheet.create({ paper: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 6, paddingVertical: 6 } });
