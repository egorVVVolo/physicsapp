// Compact reference sketches for two Skill checks. Only the positions, directions and given values are shown.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text } from 'react-native-svg';
import { ANGLE, ANSWERS as CRATE, n0, PULL } from '@/content/drawing-the-forces';
import { PAINTER } from '@/content/keeping-balance';
import { ForceArrow } from '@/figures/draw';
import { Note, Vector } from '@/figures/forces/Studio';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { decorativeSvg } from './decorative-svg';

function Label({ x, y, text, anchor = 'middle', note = false }: { x: number; y: number; text: string; anchor?: 'start' | 'middle' | 'end'; note?: boolean }) {
  const { palette: p } = useTheme();
  return <Text x={x} y={y} textAnchor={anchor} fontSize={note ? 14 : 16} fontFamily={note ? font.bodyMedium : font.bodySemi} fill={note ? p.muted : p.ink}>{text}</Text>;
}

export function PoleCheckSketch() {
  const { palette: p, soft, material: m } = useTheme();
  const x = 180, y = 58;
  const theta = ANGLE * Math.PI / 180;
  const at = (length: number) => [x + length * Math.cos(theta), y + length * Math.sin(theta)] as const;
  const tip = at(61);
  const arc = at(40);
  const description = `Forces on the sliding crate. It slides steadily across a level floor. The weight is ${n0(CRATE.weight)} down. The pole pushes ${n0(PULL)} at ${ANGLE} degrees below horizontal. Friction acts left; the normal reaction acts up and is unknown. The arrows are not to scale.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={139} viewBox="0 0 300 140" {...decorativeSvg}>
      <Rect x={6} y={105} width={110} height={8} rx={2} fill={m.metalSide} />
      <Path d="M6 105 H116" stroke={p.muted} strokeWidth={2} />
      <Path d="M7 46 L61 77" stroke={p.draw} strokeWidth={8} strokeLinecap="round" />
      <Path d="M7 44 L61 75" stroke={m.metal} strokeWidth={4} strokeLinecap="round" />
      <Path d="M38 61 l10 -7 h61 l-10 7Z" fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={1.6} />
      <Path d="M99 61 l10 -7 v43 l-10 7Z" fill={soft.A.edge} />
      <Rect x={38} y={61} width={61} height={43} rx={3} fill={soft.A.edge} />
      <Rect x={40} y={63} width={56} height={36} rx={2} fill={soft.A.fill} />
      <Path d="M49 103 V61 l10 -7 M84 103 V61 l10 -7" stroke={m.woodSide} strokeWidth={6} fill="none" />
      <Path d="M58 93 H76 M62 88 V74 l-4 4 M62 74 l4 4 M72 88 V74 l-4 4 M72 74 l4 4" stroke={soft.A.edge} strokeWidth={2} fill="none" />
      <Note primary x={51} y={29}>Push</Note>
      <Line x1={x} x2={x + 101} y1={y} y2={y} stroke={p.muted} strokeWidth={1.4} strokeDasharray="4 4" />
      <Path d={`M${x + 40} ${y} A40 40 0 0 1 ${arc[0]} ${arc[1]}`} fill="none" stroke={p.ink} strokeWidth={1.5} />
      <Vector x1={x} y1={y} x2={tip[0]} y2={tip[1]} color={p.force} />
      <Note primary x={x + 60} y={y - 6} anchor="start">{`${ANGLE}°`}</Note>
      <Note primary x={295} y={tip[1] + 17} anchor="end">{n0(PULL)}</Note>
      <Vector x1={x} y1={y} x2={x} y2={113} color={p.force} />
      <Note primary x={x} y={134}>{`W = ${n0(CRATE.weight)}`}</Note>
      <Vector x1={x} y1={y} x2={x} y2={14} color={p.force} dashed />
      <Note primary x={x + 15} y={24} anchor="start">N ?</Note>
      <Vector x1={x} y1={y} x2={121} y2={y} color={p.force} />
      <Note primary x={143} y={46}>F</Note>
      <Circle cx={x} cy={y} r={4} fill={p.draw} stroke={p.paper} strokeWidth={1.5} />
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
      {[left, right].map(x => <Path key={x} d={`M${x - 12} 92L${x - 4} 68H${x + 4}L${x + 12} 92M${x - 8} 84H${x + 8}`}
        fill="none" stroke="#7186A0" strokeWidth={5} strokeLinejoin="round" />)}
      {[left, right].map(x => <Rect key={x} x={x - 13} y={66} width={28} height={6} rx={1.5} fill="#3B506F" />)}
      <Path d="M37 54L42 50H266L261 54Z" fill="#E5D5F9" />
      <Rect x={left - 7} y={y - 7} width={right - left + 14} height={17} rx={2} fill={soft.A.fill} />
      <Path d="M38 66H260" stroke={soft.A.edge} strokeWidth={3} />
      <Path d="M261 54L266 50V64L261 68Z" fill="#675497" />
      <Path d={`M${person - 13} 43H${person + 13}M${person - 10} 46H${person + 10}`} stroke="#637997" strokeWidth={3} strokeLinecap="round" />
      <Path d={`M${person - 11} 41Q${person - 11} 28 ${person} 28T${person + 11} 41Z`} fill="#EDAC4D" />
      <Path d={`M${person} 26V56`} stroke={p.paper} opacity={.88} strokeWidth={5.5} />
      {[left, right].map(x => <ForceArrow key={x} x1={x} y1={y} x2={x} y2={28} color={p.force} width={2.5} />)}
      <ForceArrow x1={person} y1={28} x2={person} y2={y} color={p.force} width={2.5} />
      <ForceArrow x1={middle} y1={y} x2={middle} y2={94} color={p.force} width={2.5} />
      <Circle cx={left} cy={y} r={5} fill={p.ink} />
      <Label x={person} y={21} text="Painter" />
      <Label x={middle} y={115} text="Plank" />
      <Label x={left + 8} y={113} text="Left support" />
      <Label x={right - 10} y={113} text="Right support" />
    </Svg>
  </View>;
}

const styles = StyleSheet.create({ paper: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 6, paddingVertical: 6 } });
