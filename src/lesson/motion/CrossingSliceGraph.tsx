import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { carriers, endTime, railReading, type Carrier, type GraphPoint } from '@/physics/position-meeting';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

export const signed = (value: number) => value > 0 ? '+' + value : value < 0 ? '−' + Math.abs(value) : '0';
export const carrierColours = (dark: boolean) => dark ? { A: '#9AD5F8', B: '#FFBC82' } : { A: '#17698F', B: '#955116' };
const names = ['A', 'B'] as const;
const tX = (t: number) => 43 + t / endTime * 256;
const sY = (x: number) => 108 - (x + 6) / 12 * 82;
const railX = (x: number) => 43 + (x + 6) / 12 * 256;
const ticks = [0, 2, 4, endTime];
const positions = [-6, 0, 6];

/** One inspected instant. Graph slice, rail, labels and spoken numbers all
 * come from this same time; there is no animation publishing a future result. */
export function CrossingSliceGraph({ time, mark, compact = false, graphOnly = false }: {
  time: number; mark: GraphPoint; compact?: boolean; graphOnly?: boolean;
}) {
  const { palette: p, dark } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const [readingHeight, setReadingHeight] = useState(0);
  // Same chart coordinates on every canvas. For enlarged text, move the
  // mark label onto the diagram and let the decoration yield before type.
  const dense = width <= 370 && height < 690 && Math.max(fontScale, readingHeight / 22) > 1.25;
  const tight = compact || (width <= 520 && height < 680);
  const c = carrierColours(dark);
  const reading = railReading(time);
  const last = railReading(endTime);
  const markLine = 'Your mark: ' + mark.time + ' s, ' + signed(mark.position) + ' m';
  const instant = time + ' s';
  const spoken = 'At ' + instant + ': A at ' + signed(reading.A) + ' m; B at ' + signed(reading.B) + ' m.';
  const graphDesc = 'Position against time for both carts. A is the solid rising line; B is the dashed falling line. ' + spoken + ' ' + markLine + '.';
  return <View style={s.snapshot} testID="meeting-linked-evidence">
    <View style={[s.plate, { backgroundColor: p.paper, borderColor: p.line }]}
      testID="meeting-evidence-graph" accessible accessibilityRole="image" accessibilityLabel={graphDesc}>
      <Svg width="100%" height={dense ? 112 : tight ? 132 : 174} viewBox="0 0 328 146" aria-hidden>
        {positions.map(x => <G key={x}>
          <Line x1={43} x2={299} y1={sY(x)} y2={sY(x)} stroke={x === 0 ? p.muted : p.lineStrong} />
          <SvgText x={37} y={sY(x) + 4} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={13}>{signed(x)}</SvgText>
        </G>)}
        {ticks.map(t => <G key={t}>
          <Line x1={tX(t)} x2={tX(t)} y1={26} y2={108} stroke={p.lineStrong} />
          <SvgText x={tX(t)} y={125} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={13}>{t}</SvgText>
        </G>)}
        <SvgText x={12} y={17} fill={p.muted} fontFamily={font.bodySemi} fontSize={14}>Position (m)</SvgText>
        {dense && <SvgText testID="meeting-mark-readout" x={317} y={17} textAnchor="end"
          fill={p.ink} fontFamily={font.bodySemi} fontSize={18}>{markLine}</SvgText>}
        <SvgText x={207} y={143} fill={p.muted} textAnchor="end" fontFamily={font.bodySemi} fontSize={14}>Time (s)</SvgText>
        <Line testID="meeting-clock-line" x1={tX(time)} x2={tX(time)} y1={20} y2={113}
          stroke={p.forceText} strokeWidth={2} strokeDasharray="3 3" />
        {names.map(name => <Line key={name} testID={'meeting-trace-' + name}
          x1={43} x2={299} y1={sY(carriers[name].s0)} y2={sY(last[name])} stroke={c[name]}
          strokeWidth={2.6} strokeDasharray={name === 'B' ? '6 4' : undefined} />)}
        {names.map(name => <Circle key={name} testID={'meeting-graph-cart-' + name}
          cx={tX(time)} cy={sY(reading[name])} r={name === 'A' ? 5 : 3.2}
          fill={name === 'A' ? p.page : c.B} stroke={c[name]} strokeWidth={2} />)}
        <Circle testID="meeting-evidence-mark" cx={tX(mark.time)} cy={sY(mark.position)} r={9} fill="none" stroke={p.ink} strokeWidth={2.25} />
      </Svg>
    </View>

    {!graphOnly && <View style={[s.plate, { backgroundColor: p.paper, borderColor: p.line }]}
      testID="meeting-evidence-rail" accessible accessibilityRole="image"
      accessibilityLabel={'Two lanes on the same position ruler. ' + spoken + ' The dashed ruler mark is at ' + signed(mark.position) + ' m.'}>
      <Svg width="100%" height={dense ? 55 : tight ? 64 : 82} viewBox="0 0 328 82" aria-hidden>
        <Line x1={railX(0)} x2={railX(0)} y1={8} y2={60} stroke={p.lineStrong} strokeWidth={1} />
        <Line testID="meeting-rail-mark" x1={railX(mark.position)} x2={railX(mark.position)} y1={5} y2={65}
          stroke={p.muted} strokeWidth={1.4} strokeDasharray="3 3" />
        {names.map((name, i) => {
          const y = 22 + i * 31;
          return <G key={name}>
            <SvgText x={18} y={y + 3} fill={c[name]} fontFamily={font.bodyBold} fontSize={16}>{name}</SvgText>
            <Line x1={43} x2={299} y1={y + 8} y2={y + 8} stroke={p.lineStrong} strokeWidth={3} strokeLinecap="round" />
            <RailCart name={name} x={railX(reading[name])} y={y} colour={c[name]} window={p.paper} />
          </G>;
        })}
        <SvgText x={43} y={79} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={13}>−6 m</SvgText>
        <SvgText x={299} y={79} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={13}>+6 m</SvgText>
      </Svg>
    </View>}
    <View style={s.words}>
      <View testID="meeting-clock-reading" style={s.readings} accessibilityLiveRegion="polite">
        <Text testID="meeting-time-readout" onLayout={e => setReadingHeight(e.nativeEvent.layout.height)}
          style={[s.value, { color: p.ink }]}>{instant}</Text>
        {names.map(name => <Text key={name} testID={'meeting-position-' + name}
          style={[s.value, { color: c[name] }]}>{name + ' ' + signed(reading[name]) + ' m'}</Text>)}
      </View>
      {!dense && <Text testID="meeting-mark-readout" style={[s.mark, { color: p.muted }]}>{markLine}</Text>}
    </View>
  </View>;
}

function RailCart({ name, x, y, colour, window }: { name: Carrier; x: number; y: number; colour: string; window: string }) {
  return <G testID={'meeting-rail-cart-' + name} transform={'translate(' + x + ' ' + y + ')'}>
    <G transform={name === 'B' ? 'scale(-1 1)' : undefined}>
      <Path d="M-13 5v-6l4-5H5l8 5v6z" fill={colour} />
      <Path d="M-7 -4H5l4 4H-7z" fill={window} />
      <Circle cx={-7} cy={6} r={2.6} fill={colour} />
      <Circle cx={7} cy={6} r={2.6} fill={colour} />
    </G>
  </G>;
}

const s = StyleSheet.create({
  snapshot: { width: '100%', maxWidth: 470, alignSelf: 'center', gap: 5 },
  plate: { borderWidth: 1, borderRadius: 13, overflow: 'hidden' },
  words: { gap: 1 },
  readings: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: 14, rowGap: 1 },
  value: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  mark: { fontFamily: font.body, fontSize: 16, lineHeight: 21, textAlign: 'center' },
});
