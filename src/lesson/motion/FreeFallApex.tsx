import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { G, position, velocity } from '@/physics/kinematics';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

// The clock is centred on the apex, not release. A launch time here
// would give away the independent time-to-top question that follows.
const times = [-0.25, 0, 0.25] as const;
type Time = typeof times[number];
type Direction = 'Up' | 'Zero' | 'Down';
const throwUp = { s0: 0, u: 0, a: -G };
const top = position(0, throwUp);
const sampleSpeed = Math.abs(velocity(times[0], throwUp));
const instant = (t: Time) => t < 0 ? 'Before' : t > 0 ? 'After' : 'Top';

function signed(value: number) {
  return value === 0 ? '0' : (value < 0 ? '−' : '+') + Math.abs(value).toFixed(2);
}

export function FreeFallApex({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [picked, setPicked] = useState<Direction>();
  const [missed, setMissed] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [time, setTime] = useState<Time>(0);
  const [seenBefore, setSeenBefore] = useState(false);
  const [seenAfter, setSeenAfter] = useState(false);
  const complete = seenBefore && seenAfter;
  const speed = velocity(time, throwUp);

  function choose(direction: Direction) {
    setPicked(direction);
    setMissed(false);
    feedback.pick();
  }

  function check() {
    if (!picked) return;
    if (picked === 'Down') {
      setRevealed(true);
      feedback.right();
    } else {
      setPicked(undefined);
      setMissed(true);
      feedback.wrong();
    }
  }

  function show(next: Time) {
    setTime(next);
    if (next < 0) setSeenBefore(true);
    if (next > 0) setSeenAfter(true);
    feedback.pick();
  }

  const observation = time < 0
    ? 'Gravity opposes the upward motion. The ball slows.'
    : time > 0
      ? 'Both point down. The ball speeds up as it falls.'
      : 'Velocity reaches zero for an instant. Gravity still acts.';

  return <Frame footer={<MainButton label={revealed ? (complete ? 'Continue' : 'View before and after') : 'Check prediction'}
    resultStatus={revealed ? 'correct' : missed ? 'incorrect' : undefined}
    onPress={revealed ? onNext : check} disabled={revealed ? !complete : !picked} />}>
    {revealed ? <Title>Watch the signs</Title> : <View style={styles.stack}>
      <Title>{screen.title}</Title>
      <Body style={[styles.copy, { color: missed ? p.badText : p.muted }]} accessibilityLiveRegion="polite">
        {missed ? 'Which force is still acting on the ball at the top? Try the acceleration direction again.' : screen.body}
      </Body>
    </View>}
    <View style={styles.stack}>
      <ApexFigure time={time} revealed={revealed} />
      {revealed ? <View style={styles.buttons} accessibilityLabel="Choose a time">
        {times.map(t => <ToolButton key={t} label={instant(t)} selected={time === t} onPress={() => show(t)} />)}
      </View> : <View style={styles.buttons} accessibilityLabel="Direction of acceleration">
        {(['Up', 'Zero', 'Down'] as const).map(direction => <ToolButton key={direction} label={direction}
          selected={picked === direction} onPress={() => choose(direction)} />)}
      </View>}
    </View>
    {revealed && <View style={[styles.measurements, { borderColor: p.lineStrong }]} accessibilityLiveRegion="polite">
      <Readout value={signed(speed) + ' m/s'} label="Velocity" />
      <Readout value={signed(-G) + ' m/s²'} label="Acceleration" />
      <Body style={[styles.copy, styles.observation]}>{observation}</Body>
    </View>}
  </Frame>;
}

function Readout({ value, label }: { value: string; label: string }) {
  const { palette: p } = useTheme();
  return <View style={styles.readout}>
    <Text style={[styles.value, { color: p.ink }]}>{value}</Text>
    <Text style={[styles.label, { color: p.muted }]}>{label}</Text>
  </View>;
}

export function ApexFigure({ time, revealed, positive }: { time: Time; revealed: boolean; positive?: 'up' | 'down' }) {
  const { dark } = useTheme();
  const height = position(time, throwUp);
  const y = 52 + (top - height) * 112;
  const v = velocity(time, throwUp);
  const ink = dark ? '#D8E9FC' : '#1E3955';
  const surface = dark ? '#202C3D' : '#EDF2F8';
  const guide = dark ? '#718CA7' : '#627A91';
  const cool = dark ? '#A9DDFF' : '#235A99';
  const warm = dark ? '#FFBE91' : '#953C20';
  const axis = positive === 'down' ? 'Down is positive' : 'Up is positive';
  const acceleration = positive === 'down' ? 'a = +g' : positive === 'up' ? 'a = −g' : 'a';
  const relative = time === 0 ? 'Highest point' : Math.abs(time) + ' seconds ' + instant(time).toLowerCase() + ' the highest point';
  const describe = revealed
    ? (v === 0 ? 'Velocity is zero.' : v > 0 ? 'Velocity points up.' : 'Velocity points down.') + ' Acceleration points down.'
    : 'The ball is momentarily at rest at the top of its flight.';
  return <View style={styles.figure} accessible accessibilityRole="image"
    accessibilityLabel={relative + '. ' + axis + '. ' + describe + (positive ? ' ' + acceleration : '')}>
    <Svg width="100%" height="100%" viewBox="0 0 360 204" aria-hidden>
      <Rect width={360} height={204} fill={surface} />
      <Line x1={180} x2={180} y1={35} y2={170} stroke={guide} strokeWidth={1.5} strokeDasharray="4 5" />
      <Line x1={19} x2={341} y1={52} y2={52} stroke={guide} strokeWidth={1.25} strokeDasharray="6 5" />
      <SvgText x={21} y={32} fill={ink} fontFamily={font.bodyBold} fontSize={23}>{time === 0 ? 'Apex' : Math.abs(time) + ' s ' + instant(time).toLowerCase()}</SvgText>
      {!positive && <SvgText x={21} y={183} fill={ink} fontFamily={font.bodySemi} fontSize={17}>{axis}</SvgText>}
      {positive && <Path d={positive === 'up' ? 'M37 158V85m-8 12 8-12 8 12' : 'M37 85V158m-8-12 8 12 8-12'}
        fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"/>}
      {positive && <SvgText x={54} y={positive === 'up' ? 100 : 158} fill={ink} fontFamily={font.bodyBold} fontSize={26}>+</SvgText>}
      <Circle cx={180} cy={y} r={16} fill="#E5854B" stroke={warm} strokeWidth={2} />
      <Circle cx={176} cy={y - 5} r={3.5} fill="#FFD4B7" />
      {revealed && <>
        {v === 0 ? <SvgText x={140} y={y + 28} textAnchor="end" fill={cool} fontFamily={font.bodyBold} fontSize={25}>v = 0</SvgText>
          : <Vector x={142} y={y} delta={-52 * v / sampleSpeed} color={cool} label="v" side="left" />}
        <Vector x={220} y={y} delta={68} color={warm} label={acceleration} side="right" />
      </>}
    </Svg>
  </View>;
}

function Vector({ x, y, delta, color, label, side }: {
  x: number; y: number; delta: number; color: string; label: string; side: 'left' | 'right';
}) {
  const end = y + delta;
  const offset = delta > 0 ? -12 : 12;
  return <>
    <Path d={'M' + x + ' ' + y + 'V' + end + 'm-8 ' + offset + ' 8 ' + (-offset) + ' 8 ' + offset}
      fill="none" stroke={color} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" />
    <SvgText x={x + (side === 'left' ? -13 : 13)} y={(y + end) / 2 + 5} textAnchor={side === 'left' ? 'end' : 'start'}
      fill={color} fontFamily={font.bodyBold} fontSize={26}>{label}</SvgText>
  </>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  copy: { fontSize: 17, lineHeight: 24 },
  figure: { width: '100%', aspectRatio: 360 / 204, overflow: 'hidden', borderRadius: radius.m },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  measurements: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth },
  readout: { flexGrow: 1, flexBasis: 105 },
  value: { fontFamily: font.bodyBold, fontSize: 23, lineHeight: 28 },
  label: { fontFamily: font.bodyMedium, fontSize: 16 },
  observation: { width: '100%' },
});
