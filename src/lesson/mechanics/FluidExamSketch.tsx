// Exam-reference diagrams show the apparatus and givens, never derived speeds, forces or volume fractions.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text } from 'react-native-svg';
import { EXAM } from '@/content/viscous-drag';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { decorativeSvg } from './decorative-svg';

function Label({ x, y, children, note = false, anchor = 'start' }: { x: number; y: number; children: string; note?: boolean; anchor?: 'start' | 'middle' | 'end' }) {
  const { palette: p } = useTheme();
  return <Text x={x} y={y} fontFamily={note ? font.bodyMedium : font.bodySemi} fontSize={note ? 14 : 16} textAnchor={anchor} fill={note ? p.muted : p.ink}>{children}</Text>;
}

export function FallingBallSketch() {
  const { palette: p, soft } = useTheme();
  const separation = `${fixed(EXAM.gap * 100, 1)} cm`;
  const duration = `${fixed(EXAM.time, 2)} s`;
  const radiusText = `${fixed(EXAM.r * 1000, 1)} mm radius`;
  const description = `Falling-ball apparatus. Release the steel ball, ${radiusText}, at the glycerol surface. Two timing marks well below the surface are ${separation} apart. The measured time between the marks is ${duration}.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={159} viewBox="0 0 300 161" {...decorativeSvg}>
      <Path d="M91 46 H143 V144 C143 150 140 151 135 151 H99 C94 151 91 149 91 144 Z" fill={soft.B.fill} fillOpacity={0.65} />
      <Path d="M91 20 V143 Q91 153 101 153 H133 Q143 153 143 143 V20" fill="none" stroke={p.muted} strokeWidth={2} strokeLinecap="round" />
      <Path d="M84 153 H150 M89 47 Q94 43 101 46 T115 46 T129 46 T143 46" fill="none" stroke={p.muted} strokeWidth={1.4} />
      <Circle cx={117} cy={40} r={5.5} fill={soft.metal.fill} stroke={p.ink} strokeWidth={1.7} />
      <Path d="M108 38 H77 L73 34" fill="none" stroke={p.muted} strokeWidth={1.3} />
      <Label x={68} y={33} anchor="end">Release</Label>
      <Label x={156} y={45}>{radiusText}</Label>
      <Line x1={91} x2={143} y1={88} y2={88} stroke={soft.A.edge} strokeWidth={2.6} testID="upper-timing-mark" />
      <Line x1={91} x2={143} y1={131} y2={131} stroke={soft.A.edge} strokeWidth={2.6} testID="lower-timing-mark" />
      <Label x={82} y={92} note anchor="end">Upper mark</Label>
      <Label x={82} y={135} note anchor="end">Lower mark</Label>
      <Path d="M151 88 H165 M160 88 V131 M151 131 H165" fill="none" stroke={p.ink} strokeWidth={1.25} />
      <Label x={175} y={104}>{separation}</Label>
      <Label x={175} y={129}>{duration}</Label>
    </Svg>
  </View>;
}

export function FloatingIceSketch() {
  const { palette: p, soft } = useTheme();
  return <View accessible accessibilityRole="image" accessibilityLabel="Floating ice block. The shaded part of the block represents the volume of seawater displaced. The sketch is not to scale." style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={139} viewBox="0 0 300 140" {...decorativeSvg}>
      <Path d="M16 55 H284 V119 H16 Z" fill={soft.B.fill} fillOpacity={0.62} />
      <Path d="M101 35 L117 23 H197 V97 L181 109 H101 Z" fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={1.9} strokeLinejoin="round" />
      <Path d="M101 55 H181 L197 43 V97 L181 109 H101 Z" fill={soft.B.fill} fillOpacity={0.48} />
      <Path d="M101 35 H181 L197 23 M181 35 V109" fill="none" stroke={soft.A.edge} strokeWidth={1.35} />
      <Path d="M16 55 H181 L197 43 M197 55 H284" fill="none" stroke={soft.B.edge} strokeWidth={2} />
      <Path d="M23 65 H48 M35 111 H59 M218 80 H247 M240 110 H267" fill="none" stroke={soft.B.edge} strokeWidth={1.1} strokeLinecap="round" opacity={0.7} />
      <Path d="M90 85 H110 L123 93 H133" fill="none" stroke={p.muted} strokeWidth={1.3} />
      <Circle cx={133} cy={93} r={2} fill={p.ink} />
      <Label x={84} y={83} note anchor="end">Displaced</Label>
      <Label x={84} y={101} note anchor="end">volume</Label>
      <Label x={132} y={50} anchor="middle">Ice</Label>
      <Label x={241} y={101} anchor="middle">Sea water</Label>
      <Label x={150} y={134} note anchor="middle">Not to scale</Label>
    </Svg>
  </View>;
}

const styles = StyleSheet.create({ paper: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 6, paddingVertical: 6 } });
