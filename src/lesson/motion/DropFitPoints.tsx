import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { dropFitPoints, dropFitReadings } from '@/content/motion/modelling-evidence';
import { gradient } from '@/physics/motion-lab';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { ToolButton } from './Controls';

// Keep the full 262 × 141 graph. Move the height label beside the top
// tick and reclaim the outside padding so the tabs fit above the verdict.
const width = 340, height = 206;
const [A, B] = dropFitPoints;
const fitSlope = gradient(A.timeSquared, A.height, B.timeSquared, B.height);
const at = (t2: number) => A.height + fitSlope * (t2 - A.timeSquared);
const numberPair = (point: { timeSquared: number; height: number; }) => `(${point.timeSquared.toFixed(2)}, ${point.height.toFixed(3)})`;
const spokenPair = (point: { timeSquared: number; height: number; }) => `${point.timeSquared.toFixed(2)} seconds squared, ${point.height.toFixed(3)} metres`;
const firstDrop = dropFitReadings[0], lastDrop = dropFitReadings[dropFitReadings.length - 1];

// Same axes and marks in both views: inspecting one series changes labels,
// not data, grading or the answer. Never draw the misleading raw chord.
export function DropFitPoints() {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const [view, setView] = useState<'fit' | 'raw'>('fit');
  const fit = view === 'fit';
  const X = (x: number) => 47 + 1310 * x, Y = (y: number) => 165 - 141 * y;
  const ticksX = [.05, .10, .15, .20], ticksY = [.2, .4, .6, .8, 1];
  const description = 'Drop height in metres against time squared in seconds squared. Crosses are individual drops. Squares A and B are points on the fitted line. ' +
    (fit ? dropFitPoints.map(pt => `Point ${pt.id}: ${spokenPair(pt)}.`).join(' ')
      : dropFitReadings.map((pt, i) => `Drop ${i + 1}: ${spokenPair(pt)}.`).join(' '));
  return <View style={styles.fitPanel}>
    <View style={[styles.paper, { backgroundColor: p.paper, borderColor: p.line, aspectRatio: width / height }]} accessible accessibilityRole="image" accessibilityLabel={description}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden>
        <SvgText x={49} y={23} fill={p.ink} fontFamily={font.bodyBold} fontSize={22}>Drop height (m)</SvgText>
        {ticksY.map(h => <Line key={h} x1={X(0)} y1={Y(h)} x2={X(.2)} y2={Y(h)} stroke={p.line} strokeWidth={1} />)}
        <Path d={`M${X(0)},${Y(1.02)}V${Y(0)}H${X(.205)}`} fill="none" stroke={p.draw} strokeWidth={1.7} />
        <SvgText x={X(0) - 7} y={Y(0) + 4} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={15}>0</SvgText>
        {ticksY.map(h => <SvgText key={h} x={X(0) - 7} y={Y(h) + 4} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={15}>{h.toFixed(1)}</SvgText>)}
        {ticksX.map(t => <SvgText key={t} x={X(t)} y={Y(0) + 17} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={15}>{t.toFixed(2)}</SvgText>)}
        <SvgText x={328} y={200} textAnchor="end" fill={p.ink} fontFamily={font.bodyBold} fontSize={22}>Time squared (s²)</SvgText>
        <Path d={`M${X(0)},${Y(at(0))}L${X(.196)},${Y(at(.196))}`} stroke={fit ? blue.edge : p.lineStrong} strokeWidth={fit ? 3.7 : 1.6} strokeLinecap="round" />
        {dropFitReadings.map(pt => {
          const x = X(pt.timeSquared), y = Y(pt.height);
          return <Path key={x} d={`M${x - 4} ${y - 4}l8 8m-8 0 8-8`} fill="none" stroke={fit ? p.muted : teal.edge} strokeWidth={fit ? 1.8 : 2.6} strokeLinecap="round" />;
        })}
        {dropFitPoints.map(pt => <Rect key={pt.id} x={X(pt.timeSquared) - 4} y={Y(pt.height) - 4} width={8} height={8}
          fill={p.paper} stroke={fit ? blue.edge : p.lineStrong} strokeWidth={fit ? 2.3 : 1.5} />)}
        <SvgText x={fit ? X(A.timeSquared) + 9 : X(firstDrop.timeSquared) + 11} y={fit ? Y(A.height) + 17 : Y(firstDrop.height) + 10}
          fill={p.ink} fontFamily={font.bodyBold} fontSize={22}>{fit ? 'A ' + numberPair(A) : 'Drop 1 ' + numberPair(firstDrop)}</SvgText>
        {/* Move only the raw label and point back to its cross. Leave the data geometry alone. */}
        {!fit && <Line x1={X(lastDrop.timeSquared) - 28} x2={X(lastDrop.timeSquared) - 7}
          y1={Y(lastDrop.height)} y2={Y(lastDrop.height)} stroke={teal.edge} strokeWidth={1.3} strokeDasharray="2 3" />}
        <SvgText x={fit ? X(B.timeSquared) - 7 : X(lastDrop.timeSquared) - 35} y={fit ? Y(B.height) - 12 : Y(lastDrop.height) + 11}
          textAnchor="end" fill={p.ink} fontFamily={font.bodyBold} fontSize={22}>{fit ? 'B ' + numberPair(B) : 'Drop 5 ' + numberPair(lastDrop)}</SvgText>
      </Svg>
    </View>
    <View style={styles.fitControls}>
      <ToolButton label="Fitted line" selected={fit} toggle onPress={() => setView('fit')} />
      <ToolButton label="Recorded drops" selected={!fit} toggle onPress={() => setView('raw')} />
    </View>
  </View>;
}
const styles = StyleSheet.create({
  fitPanel: { gap: 4 },
  fitControls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  paper: { width: '100%', maxWidth: 460, alignSelf: 'center', borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
});
