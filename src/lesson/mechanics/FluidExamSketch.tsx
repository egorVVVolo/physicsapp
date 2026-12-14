// Exam-reference diagrams show the apparatus and givens, never derived speeds, forces or volume fractions.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text } from 'react-native-svg';
import { Bead, Glass, Meniscus, Water } from '@/figures/FluidMaterials';
import { EXAM } from '@/content/viscous-drag';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, radius } from '@/theme/tokens';
import { decorativeSvg } from './decorative-svg';

function Label({ x, y, children, note = false, anchor = 'start' }: { x: number; y: number; children: string; note?: boolean; anchor?: 'start' | 'middle' | 'end' }) {
  const { palette: p } = useTheme();
  return <Text x={x} y={y} fontFamily={note ? font.bodyMedium : font.bodySemi} fontSize={note ? 16 : 21} textAnchor={anchor} fill={note ? p.muted : p.ink}>{children}</Text>;
}

export function FallingBallSketch() {
  const { palette: p, material: m } = useTheme();
  const tube = { x: 80, w: 83, surface: 22, bottom: 149, top: 13 };
  const separation = `${fixed(EXAM.gap * 100, 1)} cm`;
  const duration = `${fixed(EXAM.time, 2)} s`;
  const radiusText = `${fixed(EXAM.r * 1000, 1)} mm`;
  const description = `Falling-ball apparatus. Release the steel ball, radius ${radiusText}, just below the glycerol surface. Two timing marks well below the surface are ${separation} apart. The measured time between the marks is ${duration}.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={159} viewBox="0 0 300 161" {...decorativeSvg}>
      <Water {...tube} />
      <Meniscus {...tube} />
      <Glass {...tube} />
      <Rect x={74} y={153} width={95} height={5} rx={2} fill={m.metalSide} stroke={p.draw} />
      <Bead x={121.5} y={41} r={12} />
      <Path d="M108 41 H76 L73 37" fill="none" stroke={p.muted} strokeWidth={1.4} />
      <Label x={68} y={38} note anchor="end">Release</Label>
      <Label x={194} y={19} note>Radius</Label>
      <Label x={194} y={49}>{radiusText}</Label>
      {[88, 131].map((y, i) => <G key={y}>
        <Line x1={80} x2={163} y1={y} y2={y} stroke={p.draw} strokeWidth={1.2}
          strokeDasharray="3 3" testID={i ? 'lower-timing-mark' : 'upper-timing-mark'} />
        <Path d={`M76 ${y} h25 M142 ${y} h25`} stroke={p.draw} strokeWidth={5} />
        <Label x={71} y={y + 5} note anchor="end">{i ? 'Stop' : 'Start'}</Label>
      </G>)}
      <Path d="M174 88 H186 M180 88 V131 M174 131 H186" fill="none" stroke={p.ink} strokeWidth={1.5} />
      <Label x={194} y={103}>{separation}</Label>
      <Label x={183} y={129}>{duration}</Label>
    </Svg>
  </View>;
}

export function FloatingIceSketch() {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  const tank = { x: 8, w: 284, bottom: 114, surface: 44 };
  return <View accessible accessibilityRole="image" accessibilityLabel="Floating ice block. The shaded part of the block represents the volume of seawater displaced. The sketch is not to scale." style={[styles.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Svg width="100%" height={139} viewBox="0 0 300 140" {...decorativeSvg}>
      <Water {...tank} />
      <Path d="M102 20 L119 9 H189 V94 L172 105 H102Z" fill={p.page} stroke={p.draw} strokeWidth={1.8} strokeLinejoin="round" />
      <Path d="M102 20 H172 L189 9 V94 L172 105 V20 M103 44 H172 V105 H103Z" fill={m.waterLine} />
      <Path d="M102 20 H172 L189 9 M172 20 V105" fill="none" stroke={p.draw} strokeWidth={1.4} />
      <Path d="M104 46 H132 L104 79 M162 47 H171 V61 L143 103 H123Z" fill={p.page} opacity={0.45} />
      <Meniscus {...tank} />
      <Path d="M93 75 H112 L127 87 H143" fill="none" stroke={p.draw} strokeWidth={1.5} />
      <Circle cx={143} cy={87} r={2.8} fill={p.draw} />
      <Label x={90} y={70} note anchor="end">Displaced</Label>
      <Label x={90} y={94} note anchor="end">volume</Label>
      <Label x={137} y={38} anchor="middle">Ice</Label>
      <Label x={238} y={88} anchor="middle">Sea water</Label>
      <Path d="M212 65 H243 M224 69 H252 M246 98 H271" stroke={c.text} opacity={0.55} strokeLinecap="round" strokeWidth={1.7} />
      <Label x={150} y={134} note anchor="middle">Not to scale</Label>
    </Svg>
  </View>;
}

const styles = StyleSheet.create({ paper: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 6, paddingVertical: 6 } });
