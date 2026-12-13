import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Direction, TransferAnswer, TransferInput, TransferSolution, TransportBody } from '@/physics/contact-pair';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';

type Props = { input: TransferInput } & (
  | { mode: 'question' }
  | { mode: 'attempt'; answer: TransferAnswer }
  | { mode: 'solution'; solution: TransferSolution }
);

type Arrow = { by?: TransportBody; on: TransportBody; direction: Direction };

function caption({ by, on }: Arrow) {
  return by ? `${by[0].toUpperCase()}${by.slice(1)} on ${on}` : `On ${on}`;
}

// A submitted partner on the load is a useful mistake. Repeat the load, not the support.
function arrowsFor(props: Props): Arrow[] {
  if (props.mode === 'question') return [];
  if (props.mode === 'solution') {
    const { force, partner } = props.solution;
    return [force, partner].filter(f => f.n !== 0).map(({ by, on, n }) => ({ by, on, direction: n < 0 ? 'west' : 'east' }));
  }
  const { direction, partnerOn, partnerDirection } = props.answer;
  const arrows: Arrow[] = [];
  if (direction) arrows.push({ on: props.input.body, direction });
  if (partnerOn && partnerDirection) arrows.push({ on: partnerOn, direction: partnerDirection });
  return arrows;
}

// All four silhouettes use the same local origin: the point of contact.
function Cutout({ body }: { body: TransportBody }) {
  const { palette: p, material: m, soft, stroke } = useTheme();
  const outline = { stroke: p.draw, strokeWidth: stroke.body, strokeLinejoin: 'round' } as const;
  switch (body) {
    case 'parcel': return <>
      <Path d="M-35 0V-40L-27-48H41V-8L33 0Z" fill={m.woodSide} {...outline}/>
      <Path d="M-35-40L-27-48H41L33-40Z" fill={m.plastic} {...outline}/>
      <Rect x={-35} y={-40} width={68} height={40} fill={m.wood} {...outline}/>
      <Path d="M-6-40L2-48H14L6-40V-27L3-29L0-27L-3-29L-6-27Z" fill={m.ball} stroke={m.hairB} strokeWidth={stroke.hair}/>
      <Rect x={-28} y={-24} width={18} height={15} rx={1.5} fill={m.ball}/>
      <Path d="M-25-20h11M-25-17h7M-25-13h4M-19-13h5" stroke={m.rubber} strokeWidth={stroke.thin}/>
      <Path d="M-5-1v-8H5v8" fill={m.ball}/>
    </>;
    case 'suitcase': return <>
      <Path d="M-13-37v-10q0-4 4-4H9q4 0 4 4v10" fill="none" stroke={p.draw} strokeWidth={4}/>
      <Rect x={-35} y={-40} width={70} height={40} rx={8} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={2}/>
      <Path d="M-23-33v25M-12-33v25M0-33v17M12-33v25M23-33v25" stroke={soft.A.edge} strokeWidth={3} strokeLinecap="round"/>
      <Path d="M15-38l9-2 4 6 3 12-10 3-4-12Z" fill={m.ball} stroke={m.rubber} strokeWidth={stroke.thin}/>
      <Circle cx={21} cy={-35} r={1.8} fill={m.rubber}/>
      <Path d="M-5-1v-8H5v8" fill={m.ball}/>
    </>;
    case 'tray': return <>
      <Path d="M-57 0H57L52 11H-52Z" fill={m.metalSide} {...outline}/>
      <Path d="M-55 1H55L53 5H-53Z" fill={m.metal}/>
      <Path d="M-5 1H5V10H-5Z" fill={m.ball}/>
    </>;
    case 'floor': return <>
      <Rect x={-57} y={0} width={114} height={12} rx={1} fill={m.floor} {...outline}/>
      <Path d="M-50 11l9-10m4 10 9-10m4 10 9-10m23 10 9-10m4 10 9-10m4 10 9-10m4 10 9-10" stroke={p.muted} strokeWidth={stroke.thin}/>
      <Path d="M-5 1H5V11H-5Z" fill={m.ball}/>
    </>;
  }
}

// The zero line belongs to the velocity plot, not to the moving support.
function Trace({ v0, v1 }: Pick<TransferInput, 'v0' | 'v1'>) {
  const { palette: p, stroke } = useTheme();
  const high = Math.max(0, v0, v1), low = Math.min(0, v0, v1);
  const y = (v: number) => 8 + (high - v) * 32 / (high - low || 1);
  return <Svg width="100%" height={48} style={StyleSheet.absoluteFill}>
    <SvgText x="9%" y={y(0) + 5} textAnchor="middle" fill={p.muted} fontFamily={font.bodyMedium} fontSize={15}>0</SvgText>
    <Line x1="16%" x2="92%" y1={y(0)} y2={y(0)} stroke={p.muted} strokeWidth={stroke.thin}/>
    <Line x1="25%" x2="25%" y1={y(v0)} y2={y(0)} stroke={p.muted} strokeWidth={stroke.thin} strokeDasharray="3 3"/>
    <Line x1="75%" x2="75%" y1={y(v1)} y2={y(0)} stroke={p.muted} strokeWidth={stroke.thin} strokeDasharray="3 3"/>
    <Line x1="25%" x2="75%" y1={y(v0)} y2={y(v1)} stroke={p.draw} strokeWidth={stroke.force}/>
    <Circle cx="25%" cy={y(v0)} r={4} fill={p.draw}/>
    <Circle cx="75%" cy={y(v1)} r={4} fill={p.draw}/>
  </Svg>;
}

function ForceDiagram(arrow: Arrow) {
  const { palette: p, stroke } = useTheme();
  const { on, direction } = arrow;
  const east = direction === 'east';
  return <View style={{ flex: 1 }}>
    <Text style={[s.label, { color: p.ink }]}>{caption(arrow)}</Text>
    <View style={[s.vector, { flexDirection: east ? 'row' : 'row-reverse' }]}>
      <Svg viewBox="0 0 86 36" width={76} height={36}>
        <G transform={`translate(${east ? 30 : 56} 28)`}>
          <G scale={0.48}><Cutout body={on}/></G>
          <G transform={east ? undefined : 'scale(-1 1)'}>
            <Circle r={3.5} fill={p.force}/>
            <Line x1={0} x2={46} y1={0} y2={0} stroke={p.force} strokeWidth={stroke.force}/>
            <Path d="M54 0L43 -5V5Z" fill={p.force}/>
          </G>
        </G>
      </Svg>
      <Text style={[s.label, { color: p.forceText }]}>{direction}</Text>
    </View>
  </View>;
}

function reading(value: number, decimals: number) {
  const fixed = value.toFixed(decimals);
  return Math.abs(Number(fixed) - value) < 1e-9 ? fixed : String(value);
}

export function ParcelContactFigure(props: Props) {
  const { palette: p } = useTheme();
  const { input } = props;
  const { mass, body, support, t0, t1, v0, v1 } = input;
  const signed = (v: number) => (v < 0 ? '−' : v > 0 ? '+' : '') + reading(Math.abs(v), body === 'parcel' ? 2 : 1);
  const time = (t: number) => t === 0 ? '0' : reading(t, 1);
  const arrows = arrowsFor(props);
  const title = props.mode === 'attempt' ? 'Your diagram' : 'Horizontal friction';
  const magnitude = props.mode === 'solution' ? reading(Math.abs(props.solution.force.n), 1) : null;
  const spoken = (v: number) => signed(v).replace('−', 'minus ').replace('+', 'plus ');
  const summary = `A ${reading(mass, 1)} kilogram ${body} rides on the ${support} without slipping. East is positive. `
    + `Velocity changes uniformly from ${spoken(v0)} metres per second at ${time(t0)} seconds to ${spoken(v1)} metres per second at ${time(t1)} seconds.`
    + (arrows.length ? ` ${title}: ${arrows.map(a => `${caption(a)}, ${a.direction}`).join('; ')}.` : '')
    + (magnitude ? ` ${magnitude} newtons each.` : '');
  return <View accessible accessibilityRole="image" accessibilityLabel={summary} aria-label={summary}
    style={[s.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={s.row}>
        <Text style={[s.label, { width: '46%', color: p.ink }]}>{`${reading(mass, 1)} kg ${body}`}</Text>
        <Text style={[s.label, { flex: 1, color: p.ink }]}>Velocity (m/s)</Text>
      </View>
      <View style={s.row}>
        <View style={{ flex: 1 }}>
          <Svg width="100%" height={70} viewBox="0 0 120 70">
            <G transform="translate(60 54)">
              <Cutout body={body}/>
              <Cutout body={support}/>
            </G>
          </Svg>
          <Text style={[s.tick, { color: p.muted }]}>East (+)</Text>
        </View>
        <View style={s.plot}>
          <View style={s.row}>
            {[v0, v1].map((v, i) => <Text key={i} style={[s.value, { color: p.ink }]}>{signed(v)}</Text>)}
          </View>
          <View style={{ height: 48 }}><Trace v0={v0} v1={v1}/></View>
          <View style={s.row}>
            {[t0, t1].map((t, i) => <Text key={i} style={[s.tick, { width: '50%', color: p.muted }]}>{time(t)} s</Text>)}
          </View>
        </View>
      </View>
      {arrows.length > 0 && <View style={[s.diagram, { borderColor: p.paperLine }]}>
        <Text style={[s.label, { color: p.ink, marginBottom: 3 }]}>
          {magnitude ? `Friction: ${magnitude} N each` : title}
        </Text>
        <View style={s.pair}>
          <ForceDiagram {...arrows[0]}/>
          {arrows[1] && <>
            <View style={{ width: 1, alignSelf: 'stretch', backgroundColor: p.paperLine }}/>
            <ForceDiagram {...arrows[1]}/>
          </>}
        </View>
      </View>}
    </View>
  </View>;
}

const s = StyleSheet.create({
  paper: { width: '100%', maxWidth: 430, alignSelf: 'center', borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 8, paddingVertical: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  pair: { flexDirection: 'row', alignItems: 'flex-end' },
  vector: { alignItems: 'flex-end', justifyContent: 'center', flexWrap: 'wrap' },
  // The graph borrows space from the illustration as the two signed readings grow.
  plot: { minWidth: '58%', maxWidth: '72%' },
  label: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, textAlign: 'center' },
  tick: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  value: { flexGrow: 1, paddingHorizontal: 2, fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22, textAlign: 'center' },
  diagram: { borderTopWidth: 1, marginTop: 4, paddingTop: 3 },
});
