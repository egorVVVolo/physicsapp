// Exam-reference sketches: only the measured speeds, directions and masses are drawn.
// A missing velocity has no arrow; motion inferred from momentum never appears here.
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { GLIDERS } from '@/content/collisions';
import { REBOUND } from '@/content/momentum';
import { Cart, EndStop, Label, Rail, face } from '@/figures/momentum/LabKit';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { decorativeSvg } from './decorative-svg';

const speed = (value: number) => `${fixed(Math.abs(value), 1)} m s⁻¹`;
const direction = (value: number) => value < 0 ? 'left' : 'right';

function Glider({ x, side }: { x: number; side: 'P' | 'Q' }) {
  const c = face(side === 'P' ? 'A' : 'B');
  return <G transform={`translate(${x} 39) scale(1.22 1.06)`}>
    <Rect x={-34} y={-13} width={68} height={8} rx={2} fill="#24324C" />
    <Path d="M-30 -18L-24 -22H29V-3L24 0H-30Z" fill={c.side} />
    <Path d="M-30 -18L-24 -22H29L24 -18Z" fill={c.top} />
    <Rect x={-30} y={-19} width={55} height={18} rx={3} fill={c.fill} />
    <Path d="M-29 -2H25" stroke={c.edge} strokeWidth={3} />
    <Label x={-2} y={-5} size={17} text={side} color="#172335" />
    {[-22, 17].map(cx => <Circle cx={cx} cy={-11} r={2} fill={c.side} key={cx} />)}
  </G>;
}

function Velocity({ x, value, scale }: { x: number; value: number; scale: number }) {
  const { palette: p } = useTheme();
  const signedLength = value * scale;
  const start = x - signedLength / 2;
  const end = x + signedLength / 2;
  const neck = end - Math.sign(value) * 5;
  return <Path d={`M${start} 11 H${end} M${neck} 4 L${end} 11 L${neck} 18`}
    testID={`velocity-${direction(value)}`} fill="none" stroke={p.ink} strokeWidth={3.1} strokeLinecap="round" strokeLinejoin="round" />;
}

function WallTrack({ value }: { value: number }) {
  return <Svg width="100%" height={62} viewBox="0 0 128 63" {...decorativeSvg}>
    <G transform="translate(0 27) scale(.57)">
      <Rail y={49} end={197} x={7} slim />
      <EndStop x={197} y={49} />
      <Cart rear={31} floor={49} scale={1.45} facing={1} text="" tone="A" buffer="spring" />
    </G>
    <Velocity x={55} value={value} scale={26} />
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
    <Rail y={41} end={254} slim />
    <Glider x={65} side="P" />
    <Glider x={195} side="Q" />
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
  value: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 22 },
  centered: { textAlign: 'center' },
});
