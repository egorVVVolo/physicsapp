import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { overtakeReading, overtakeSnapshot, overtakeWindow } from '@/physics/overtake-why';
import { trainPass } from '@/physics/relative-motion';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { Body } from '../text';

const width = 288, height = 104;
const left = 31, right = 256;
const xFor = (r: number) => left + (right - left) * (r - overtakeWindow.left) /
  (overtakeWindow.right - overtakeWindow.left);
const zero = xFor(0);
const level = overtakeSnapshot(trainPass.duration)!;
const ticks = [overtakeWindow.left, 0, trainPass.length, overtakeWindow.right];
type Snapshot = NonNullable<ReturnType<typeof overtakeSnapshot>>;

function PassingPlot({ scene }: { scene: Snapshot }) {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const { rear, front, position, elapsed } = scene;
  const rearX = xFor(rear), frontX = xFor(front);
  const distance = overtakeReading(Math.abs(rear), 2).replace('≈', 'about ');
  const measured = position === 'level' ? 'The rear is level with the cyclist at zero.'
    : `The rear is ${distance} metres ${position === 'ahead' ? 'ahead of' : 'behind'} the cyclist.`;
  const duration = overtakeReading(elapsed, 3).replace('≈', 'about ');
  return <View style={[styles.plot, { backgroundColor: p.paper }]} testID="overtake-why-plot"
    accessible accessibilityRole="image"
    accessibilityLabel={`Cyclist view, east positive. At ${duration} seconds. ${measured}`}>
    <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <SvgText x={9} y={17} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>Cyclist’s view · east →</SvgText>
      <Line x1={zero} x2={zero} y1={25} y2={76} stroke={p.muted} strokeWidth={1.2} strokeDasharray="3 4" />
      <Line x1={rearX} x2={rearX} y1={52} y2={77} stroke={blue.edge} strokeWidth={2} testID="overtake-why-rear" />
      <Rect x={rearX} y={30} width={frontX - rearX} height={22} rx={4}
        fill={blue.fill} stroke={blue.edge} strokeWidth={2} testID="overtake-why-train" />
      <Path d={`M${frontX - 18} 36h8l5 8h-13Z`} fill={blue.edge} />
      <Path d={`M${rearX + 8} 42h24m4 0h18`} stroke={blue.edge} strokeWidth={1.6} strokeLinecap="round" />
      <Line x1={12} x2={276} y1={77} y2={77} stroke={p.muted} strokeWidth={1.4} />
      {ticks.map(v => (
        <Line key={v} x1={xFor(v)} x2={xFor(v)} y1={74} y2={81} stroke={p.muted} strokeWidth={1} />
      ))}
      <Circle cx={rearX} cy={77} r={5} fill={blue.edge} />
      <Path d={`M${zero - 8} 67l7-9l8 9h-15m7-9h-6m13 9l-3-10h4`}
        fill="none" stroke={teal.edge} strokeWidth={1.6} strokeLinejoin="round" />
      <Circle cx={zero - 8} cy={67} r={4.5} fill={p.paper} stroke={teal.edge} strokeWidth={1.6} />
      <Circle cx={zero + 7} cy={67} r={4.5} fill={p.paper} stroke={teal.edge} strokeWidth={1.6} />
      <Circle cx={zero} cy={77} r={4.2} fill={p.paper} stroke={teal.edge} strokeWidth={2} testID="overtake-why-cyclist" />
      {ticks.map(v => (
        <SvgText key={v} x={xFor(v)} y={98} textAnchor="middle"
          fill={p.ink} fontFamily={font.bodyMedium} fontSize={15}>{overtakeReading(v, 0, true) + ' m'}</SvgText>
      ))}
    </Svg>
  </View>;
}

export function OvertakeWhy({ submittedSeconds }: { submittedSeconds?: number }) {
  const { palette: p } = useTheme();
  const [submitted, setSubmitted] = useState(true);
  const attempt = submittedSeconds === undefined ? undefined : overtakeSnapshot(submittedSeconds);
  const scene = (submitted && attempt) || level;
  const reading = `${overtakeReading(scene.elapsed, 3)} s · Rear ${overtakeReading(scene.rear, 2, true)} m`;
  const reason = `The rear starts ${trainPass.length} m back and gains ${trainPass.gain} m each second.`;
  return <View testID="overtake-why" style={styles.group}>
    <PassingPlot scene={scene} />
    {attempt && <View style={styles.controls}>
      {[true, false].map(choice => {
        const selected = choice === submitted;
        return <Pressable key={String(choice)} accessibilityRole="button" aria-pressed={selected}
          accessibilityLabel={choice ? 'Your time' : 'Rear level'} accessibilityState={{ selected }}
          style={({ pressed }) => [styles.control, { backgroundColor: selected ? p.ink : p.page,
            borderColor: selected ? p.ink : p.lineStrong, opacity: pressed ? .75 : 1 }]}
          onPress={() => setSubmitted(choice)}>
          <Text style={[styles.controlLabel, { color: selected ? p.page : p.ink }]}>{choice ? 'Your time' : 'Level'}</Text>
        </Pressable>;
      })}
    </View>}
    <Text testID="overtake-why-reading" accessibilityLiveRegion="polite"
      style={[styles.reading, { color: p.ink }]}>{reading}</Text>
    <Body>{reason}</Body>
  </View>;
}

const styles = StyleSheet.create({
  plot: { width: '100%', maxWidth: 384, alignSelf: 'center', borderRadius: radius.m },
  group: { gap: 8 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  control: { minHeight: 44, paddingHorizontal: 13, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderRadius: radius.m },
  controlLabel: { fontFamily: font.bodyMedium, fontSize: 15 },
  reading: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 25 },
});
