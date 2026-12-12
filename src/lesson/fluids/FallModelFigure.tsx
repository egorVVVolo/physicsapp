import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { sig } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, stroke } from '@/theme/tokens';
import { dragLengths, type FallModelProps } from './fall-geometry';

export type { FallModelProps } from './fall-geometry';

const intervals = ['AB', 'BC', 'CD'];

/** The dimension spans the whole bead. Its thumbnail is not a scale comparison between trials. */
function Diameter() {
  const { palette: p, material: m } = useTheme();
  return <Svg width={50} height={42} viewBox="0 0 50 42">
    <Circle cx={25} cy={15} r={13} fill={m.ball} stroke={p.draw} strokeWidth={stroke.body} />
    <Path d="M14 18Q25 27 36 11A11.7 11.7 0 0 1 14 18Z" fill={m.plasticSide} />
    <Path d="M12 15V40M38 15V40M12 35H38" stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
    <Path d="M12 35L18 32V38ZM38 35L32 32V38Z" fill={p.draw} />
  </Svg>;
}

function DragBar({ value, share, stacked, model }: { value: number; share: number; stacked: boolean; model?: boolean }) {
  const { palette: p } = useTheme();
  const end = share * 256;
  const label = model ? (stacked ? 'Stokes' : 'Stokes estimate') : (stacked ? 'Needed' : 'Drag needed');
  return <View style={[s.bar, { marginTop: stacked ? 4 : 6 }]}>
    <View style={s.row}>
      <Text style={[s.label, s.name, { color: p.ink }]}>{label}</Text>
      <Text style={[s.number, { color: p.ink }]}>{!stacked && '≈'}{sig(value)} mN</Text>
    </View>
    <Svg width="100%" height={9} viewBox="0 0 256 9" preserveAspectRatio="none">
      <Rect width={256} height={9} fill={p.drawFill} />
      <Rect width={end} height={9} fill={p.force} />
      {model && <Line x1={0} x2={end} y1={4.5} y2={4.5} stroke={p.paper} strokeWidth={stroke.force} strokeDasharray="2 5" />}
    </Svg>
  </View>;
}

export function FallModelFigure(props: FallModelProps) {
  const { palette: p } = useTheme();
  const [width, setWidth] = useState(288);
  const [line, setLine] = useState(20);
  const { diameterMm, gapCm, times } = props;
  if (!Array.isArray(times) || times.length !== 3 || ![diameterMm, gapCm, ...times].every(n => Number.isFinite(n) && n > 0)) return null;
  // When both unit-bearing columns no longer fit around the 50 pt caliper,
  // stack the two dimensions. Keep all three timed gaps on the same row.
  const stacked = width < 50 + 20 + 7.6 * line;
  const cell = stacked ? s.row : s.column;
  const bars = dragLengths(props);
  const summary = 'Diameter ' + sig(diameterMm) + ' millimetres. Each gap is ' + sig(gapCm) + ' centimetres. ' +
    times.map((t, i) => intervals[i][0] + ' to ' + intervals[i][1] + ', ' + sig(t) + ' seconds.').join(' ') +
    (bars && props.stage === 'revealed'
      ? ' Drag needed, about ' + sig(props.requiredMilliN) + ' millinewtons. Stokes estimate, about ' +
        sig(props.predictedMilliN) + ' millinewtons on the same scale.' : '');
  return <View accessible accessibilityRole="image" accessibilityLabel={summary} aria-label={summary}
    onLayout={e => setWidth(e.nativeEvent.layout.width)}
    style={[s.sheet, { backgroundColor: p.paper, paddingHorizontal: stacked ? 6 : 10 }]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={!stacked && s.row}>
        <View style={cell}>
          <Text style={[s.label, { color: p.muted }]} onLayout={e => setLine(e.nativeEvent.layout.height)}>Diameter</Text>
          <Text style={[s.number, { color: p.ink }]}>{sig(diameterMm)} mm</Text>
        </View>
        {!stacked && <Diameter />}
        <View style={cell}>
          <Text style={[s.label, { color: p.muted }]}>Each gap</Text>
          <Text style={[s.number, { color: p.ink }]}>{sig(gapCm)} cm</Text>
        </View>
      </View>
      <View style={[s.row, s.times, { borderColor: p.paperLine, marginHorizontal: stacked ? -6 : 0 }]}>
        {times.map((t, i) => <View key={i} style={[s.column, stacked && i !== 0 &&
          { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: p.paperLine }]}>
          <Text style={[s.label, { color: p.muted }]}>{intervals[i]} (s)</Text>
          <Text style={[s.number, { color: p.ink }]}>{sig(t)}</Text>
        </View>)}
      </View>
      {bars && props.stage === 'revealed' && <>
        <DragBar stacked={stacked} value={props.requiredMilliN} share={bars.required} />
        <DragBar stacked={stacked} value={props.predictedMilliN} share={bars.predicted} model />
      </>}
    </View>
  </View>;
}

const s = StyleSheet.create({
  sheet: { width: '100%', maxWidth: 430, alignSelf: 'center', borderRadius: radius.m, paddingVertical: 8 },
  column: { flex: 1, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  times: { paddingTop: 4, marginTop: 5, borderTopWidth: StyleSheet.hairlineWidth },
  number: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22, fontVariant: ['tabular-nums'] },
  label: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  name: { flexShrink: 1, marginRight: 6 },
  bar: { gap: 2 },
});
