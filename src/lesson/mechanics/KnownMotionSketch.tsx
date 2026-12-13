// Exam-reference sketches: only the measured speeds, directions and masses are drawn.
// A missing velocity has no arrow; motion inferred from momentum never appears here.
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { GLIDERS } from '@/content/collisions';
import { REBOUND } from '@/content/momentum';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { decorativeSvg } from './decorative-svg';

const speed = (value: number) => `${fixed(Math.abs(value), 1)} m s⁻¹`;
const direction = (value: number) => value < 0 ? 'left' : 'right';

function Rail({ end, air }: { end: number; air?: boolean }) {
  const { palette: p } = useTheme();
  return <G>
    <Line x1={6} y1={41} x2={end} y2={41} stroke={p.muted} strokeWidth={1.4} />
    {air && [16, end - 10].map(x => <Path key={x} d={`M${x - 3} 46 H${x + 3} M${x} 41 V46`} stroke={p.muted} strokeWidth={1.2} />)}
  </G>;
}

function Cart({ x, air, tone, name }: { x: number; air?: boolean; tone: 'A' | 'B'; name?: 'P' | 'Q' }) {
  const { palette: p, soft } = useTheme();
  return <G transform={`translate(${x} 0)`}>
    <Rect x={-24} y={air ? 26 : 20} width={48} height={13} rx={air ? 3 : 4} fill={soft[tone].fill} stroke={soft[tone].edge} strokeWidth={1.6} />
    {air ? <Path d="M-21 39 L-16 29 H16 L21 39" fill="none" stroke={soft[tone].edge} strokeWidth={1.2} /> : [-14, 14].map(dx =>
      <Circle key={dx} cx={dx} cy={37} r={3.6} fill={soft.metal.fill} stroke={p.ink} strokeWidth={1.3} />)}
    {name && <Path d={name === 'P' ? 'M-2.5 36 V29 H0.5 A2 2 0 0 1 0.5 33 H-2.5' : 'M1 34 L3 36 M0 29 A3 3 0 1 0 0 35 A3 3 0 1 0 0 29 Z'} fill="none" stroke={p.ink} strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.25} />}
    {!air && <Path d="M24 28 h6 m0 -4 v8" stroke={p.ink} strokeWidth={1.4} strokeLinecap="round" />}
  </G>;
}

function Velocity({ x, value, scale }: { x: number; value: number; scale: number }) {
  const { palette: p } = useTheme();
  const signedLength = value * scale;
  const start = x - signedLength / 2;
  const end = x + signedLength / 2;
  const neck = end - Math.sign(value) * 5;
  return <Path d={`M${start} 11 H${end} M${neck} 6 L${end} 11 L${neck} 16`}
    testID={`velocity-${direction(value)}`} fill="none" stroke={p.ink} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />;
}

function WallTrack({ value }: { value: number }) {
  const { palette: p, soft } = useTheme();
  return <Svg width="100%" height={48} viewBox="0 0 128 49" {...decorativeSvg}>
    <Rail end={109} />
    <Rect x={109} y={5} width={13} height={36} rx={1} stroke={p.ink} strokeWidth={1.4} fill={soft.metal.fill} />
    <Path d="M110 13 L119 5 M110 23 L122 12 M110 33 L122 22 M112 40 L122 32" stroke={p.muted} strokeWidth={0.8} />
    <Cart x={60} tone="A" />
    <Velocity x={60} value={value} scale={26} />
  </Svg>;
}

function Caption({ text, secondary = false, centered = false }: { text: string; secondary?: boolean; centered?: boolean }) {
  const { palette: p } = useTheme();
  return <Text style={[secondary ? styles.caption : styles.value, centered && styles.centered, { color: secondary ? p.muted : p.ink }]}>{text}</Text>;
}

export function ReboundSketch() {
  const { palette: p } = useTheme();
  const mass = `${fixed(REBOUND.m * 1000, 0)} g`;
  const description = `Trolley rebound. ${mass} trolley. Before: ${speed(REBOUND.u)} to the right, towards the wall. After: ${speed(REBOUND.back)} to the left, away from the wall.`;
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.card, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <Caption text={`${mass} trolley`} centered />
    <View style={styles.row}>
      {[{ label: 'Before', v: REBOUND.u }, { label: 'After', v: -REBOUND.back }].map(({ label, v }, i) =>
        <View key={label} style={[styles.half, i > 0 && { borderLeftWidth: 1, borderLeftColor: p.paperLine }]}>
          <Caption text={label} secondary centered />
          <WallTrack value={v} />
          <Caption text={speed(v)} centered />
        </View>)}
    </View>
  </View>;
}

function GliderTrack({ pVelocity, qVelocity }: { pVelocity?: number; qVelocity: number }) {
  return <Svg width="100%" height={47} viewBox="0 0 260 48" {...decorativeSvg}>
    <Rail end={254} air />
    <Cart x={65} tone="A" air name="P" />
    <Cart x={195} tone="B" air name="Q" />
    {pVelocity !== undefined && <Velocity x={65} value={pVelocity} scale={13} />}
    <Velocity x={195} value={qVelocity} scale={13} />
  </Svg>;
}

export function GliderSketch() {
  const { palette: p } = useTheme();
  const firstMass = `${fixed(GLIDERS.m1, 1)} kg`;
  const secondMass = `${fixed(GLIDERS.m2, 1)} kg`;
  const description = `Gliders on one air track. Before: P, ${firstMass}, goes ${direction(GLIDERS.u1)} at ${speed(GLIDERS.u1)}; Q, ${secondMass}, goes ${direction(GLIDERS.u2)} at ${speed(GLIDERS.u2)}. After: P's velocity is not given; Q goes ${direction(GLIDERS.v2)} at ${speed(GLIDERS.v2)}.`;
  const seam: ViewStyle = { borderTopWidth: 1, borderTopColor: p.paperLine, paddingTop: 6 };
  return <View accessible accessibilityRole="image" accessibilityLabel={description} style={[styles.card, styles.gliders, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <View>
      <Caption text="Before" secondary />
      <GliderTrack pVelocity={GLIDERS.u1} qVelocity={GLIDERS.u2} />
      <View style={[styles.row, styles.gliderLabels]}>
        <View style={styles.half}><Caption text={`P · ${firstMass}`} centered /><Caption text={speed(GLIDERS.u1)} centered /></View>
        <View style={styles.half}><Caption text={`Q · ${secondMass}`} centered /><Caption text={speed(GLIDERS.u2)} centered /></View>
      </View>
    </View>
    <View style={seam}>
      <Caption text="After" secondary />
      <GliderTrack qVelocity={GLIDERS.v2} />
      <View style={[styles.row, styles.gliderLabels]}>
        <View style={styles.half}><Caption text="P · not given" secondary centered /></View>
        <View style={styles.half}><Caption text={`Q · ${speed(GLIDERS.v2)}`} centered /></View>
      </View>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 10, paddingVertical: 8, gap: 7 },
  gliders: { gap: 6 },
  gliderLabels: { width: '100%', maxWidth: 260, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  half: { flex: 1, minWidth: 0, paddingHorizontal: 2, alignItems: 'stretch' },
  caption: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 18 },
  value: { fontFamily: font.bodySemi, fontSize: 15, lineHeight: 19 },
  centered: { textAlign: 'center' },
});
