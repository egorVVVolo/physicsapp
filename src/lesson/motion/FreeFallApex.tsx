import { useEffect, useId, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Line, Path, RadialGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { G } from '@/physics/kinematics';
import { apexSample, approachTime, sampleTimes as times } from '@/physics/apex-sample';
import { useFrame } from '@/figures/anim';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { keepUnits } from '@/content/units';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

// The clock is centred on the apex, not release. A launch time here
// would give away the independent time-to-top question that follows.

type Time = typeof times[number];
type Direction = 'Up' | 'Zero' | 'Down';
const sampleSpeed = apexSample(times[0]).velocity;
const ballY = (t: number) => 52 - apexSample(t).height * 172;

function useFilmTime(target: Time) {
  const reduced = useReducedMotionPref();
  const [seconds, setSeconds] = useState<number>(target);
  useEffect(() => {
    if (reduced) setSeconds(target);
  }, [target, reduced]);
  useFrame(!reduced && seconds !== target, dt => setSeconds(t => approachTime(t, target, dt)), target);
  // Sample the position, readings and vectors at the same displayed
  // hundredth. Avoid a frame marked “0.00 s before” with a non-zero v.
  return reduced ? target : Math.round(seconds * 100) / 100;
}

const instant = (t: Time) => t < 0 ? 'Before' : t > 0 ? 'After' : 'Top';

function signed(value: number) {
  return value === 0 ? '0' : (value < 0 ? '−' : '+') + Math.abs(value).toFixed(2);
}

export function FreeFallApex({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const { width, height } = useWindowDimensions();
  const compact = width <= 370 && height <= 620;
  const [picked, setPicked] = useState<Direction>();
  const [missed, setMissed] = useState<Direction>();
  const [revealed, setRevealed] = useState(false);
  const [time, setTime] = useState<Time>(0);
  const [seenBefore, setSeenBefore] = useState(false);
  const [seenAfter, setSeenAfter] = useState(false);
  const complete = seenBefore && seenAfter;
  const seconds = useFilmTime(time);
  const speed = apexSample(seconds).velocity;

  function choose(direction: Direction) {
    setPicked(direction);
    setMissed(undefined);
    feedback.pick();
  }

  function check() {
    if (!picked) return;
    if (picked === 'Down') {
      setRevealed(true);
      feedback.right();
    } else {
      setPicked(undefined);
      setMissed(picked);
      feedback.wrong();
    }
  }

  function show(next: Time) {
    setTime(next);
    if (next < 0) setSeenBefore(true);
    if (next > 0) setSeenAfter(true);
    feedback.pick();
  }

  const observation = seconds < 0
    ? 'Gravity opposes the upward motion. The ball slows.'
    : seconds > 0
      ? 'Velocity and acceleration both point down. The ball speeds up.'
      : 'Velocity reaches zero for an instant. Gravity still acts.';

  const shortObservation = seconds < 0 ? 'Slowing as it rises.' : seconds > 0 ? 'Falling faster.' : 'Gravity still acts.';
  const choice = (label: string, selected: boolean, onPress: () => void) => compact
    ? <FreeFallChoice key={label} label={label} selected={selected} onPress={onPress} />
    : <ToolButton key={label} label={label} selected={selected} onPress={onPress} />;
  const cue = missed === 'Zero'
    ? compact ? 'Velocity is zero. Which force is still acting?' : 'The velocity is zero. Which force is still acting at the top?'
    : compact ? 'Would an upward force slow the rising ball?' : 'An upward acceleration would speed up the rising ball. Which force is still acting?';
  const setup = revealed ? (compact ? null : <Title>Watch the signs</Title>) : <View style={styles.stack}>
    <Title>{screen.title}</Title>
    <Body style={[styles.copy, { minHeight: compact ? 48 : 72, color: missed ? p.badText : p.ink }]} accessibilityLiveRegion="polite">
      {missed ? cue : compact ? 'Which way does it accelerate? Ignore drag.' : screen.body}
    </Body>
  </View>;
  const evidence = <View style={styles.stack}>
    <ApexFigure time={time} seconds={seconds} revealed={revealed} />
    <View style={styles.buttons} accessibilityLabel={revealed ? 'Choose a time' : 'Direction of acceleration'}>
      {revealed ? times.map(t => choice(instant(t), time === t, () => show(t)))
        : (['Up', 'Zero', 'Down'] as const).map(direction => choice(direction, picked === direction, () => choose(direction)))}
    </View>
  </View>;
  const result = revealed && <View style={[compact ? styles.compactMeasurements : styles.measurements, { borderColor: p.lineStrong }]}
    accessibilityLiveRegion={seconds === time ? "polite" : "none"} testID="free-fall-signed-readings">
    {compact ? <>
      <Readout value={signed(speed) + ' m/s'} label="Velocity" symbol="v" />
      <Readout value={signed(-G) + ' m/s²'} label="Acceleration" symbol="a" />
    </> : <>
      <Readout value={signed(speed) + ' m/s'} label="Velocity" />
      <Readout value={signed(-G) + ' m/s²'} label="Acceleration" />
    </>}
    <Body style={[styles.copy, styles.observation]}>{compact ? shortObservation : observation}</Body>
  </View>;
  return <Frame settleOnOpen={compact} footer={<MainButton label={revealed ? (complete ? 'Continue' : 'View before and after') : 'Check prediction'}
    resultStatus={revealed ? 'correct' : missed ? 'incorrect' : undefined}
    onPress={revealed ? onNext : check} disabled={revealed ? !complete : !picked} />}>
    {compact ? <View style={styles.compactStack}>{setup}{evidence}{result}</View> : <>{setup}{evidence}{result}</>}
  </Frame>;
}

function Readout({ value, label, symbol }: { value: string; label: string; symbol?: 'v' | 'a' }) {
  const { palette: p } = useTheme();
  if (symbol) return <Text accessibilityLabel={`${label}: ${value}`} style={[styles.signedReading, { color: p.ink }]}>
    {keepUnits(symbol + ' = ' + value)}
  </Text>;
  return <View style={styles.readout}>
    <Text style={[styles.value, { color: p.ink }]}>{value}</Text>
    <Text style={[styles.label, { color: p.muted }]}>{label}</Text>
  </View>;
}

export function FreeFallChoice({ label, short = label, selected, disabled, onPress }: {
  label: string; short?: string; selected?: boolean; disabled?: boolean; onPress: () => void;
}) {
  const { palette: p } = useTheme();
  return <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected, disabled }}
    aria-pressed={selected} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.compactChoice, { backgroundColor: selected ? p.ink : pressed ? p.selectBg : p.page,
      borderColor: selected ? p.ink : p.lineStrong, opacity: disabled ? .5 : 1 }]}>
    <Text style={[styles.choiceText, { color: selected ? p.page : p.ink }]}>{short}</Text>
  </Pressable>;
}

export function ApexFigure({ time, seconds = time, revealed, positive }: { time: Time; seconds?: number; revealed: boolean; positive?: 'up' | 'down' }) {
  const { dark } = useTheme();
  const id = 'apex' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const y = ballY(seconds);
  const v = apexSample(seconds).velocity;
  const selected = apexSample(time).velocity;
  const ink = dark ? '#D8E9FC' : '#1E3955';
  const surface = dark ? '#202C3D' : '#EDF2F8';
  const guide = dark ? '#718CA7' : '#627A91';
  const cool = dark ? '#A9DDFF' : '#235A99';
  const warm = dark ? '#FFBE91' : '#953C20';
  const axis = positive === 'down' ? 'Down is positive' : 'Up is positive';
  const acceleration = positive === 'down' ? 'a = +g' : positive === 'up' ? 'a = −g' : 'a';
  const relative = time === 0 ? 'Highest point' : Math.abs(time) + ' seconds ' + instant(time).toLowerCase() + ' the highest point';
  const describe = revealed
    ? (selected === 0 ? 'Velocity is zero.' : selected > 0 ? 'Velocity points up.' : 'Velocity points down.') + ' Acceleration points down.'
    : 'The ball is momentarily at rest at the top of its flight.';
  return <View style={styles.figure} accessible accessibilityRole="image"
    accessibilityLabel={relative + '. ' + axis + '. ' + describe + (positive ? ' ' + acceleration : '')}>
    <Svg width="100%" height="100%" viewBox="0 0 360 204" aria-hidden>
      <Defs>
        <LinearGradient id={id} x1="0%" x2="0%" y1="0%" y2="100%">
          <Stop offset="0" stopColor={dark ? '#17243D' : '#D5E9FB'} />
          <Stop offset=".74" stopColor={surface} />
          <Stop offset="1" stopColor={dark ? '#493F55' : '#FDE9D7'} />
        </LinearGradient>
        <RadialGradient id={id + 'ball'} cx="32%" cy="24%" r="80%">
          <Stop offset="0" stopColor="#FFDB98" />
          <Stop offset=".55" stopColor="#FF9546" />
          <Stop offset="1" stopColor="#B6421D" />
        </RadialGradient>
      </Defs>
      <Rect width={360} height={204} fill={'url(#' + id + ')'} />
      <Path d="M0 166Q40 154 76 173T165 173T251 166T360 153V204H0Z" fill={cool} opacity={.06} />
      <Path d="M0 194Q76 172 149 194T275 188T360 178V204H0Z" fill={cool} opacity={.09} />
      <Line x1={180} x2={180} y1={52} y2={182} stroke={guide} strokeWidth={1.5} strokeDasharray="4 5" />
      <Line x1={19} x2={341} y1={52} y2={52} stroke={guide} strokeWidth={1.25} strokeDasharray="6 5" />
      <SvgText x={21} y={32} fill={ink} fontFamily={font.bodyBold} fontSize={23}>{seconds === 0 ? 'Apex' : Math.abs(seconds).toFixed(2) + ' s ' + (seconds < 0 ? 'before' : 'after')}</SvgText>
      {!positive && <SvgText x={21} y={183} fill={ink} fontFamily={font.bodySemi} fontSize={17}>{axis}</SvgText>}
      {positive && <Path d={positive === 'up' ? 'M37 158V85m-8 12 8-12 8 12' : 'M37 85V158m-8-12 8 12 8-12'}
        fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"/>}
      {positive && <SvgText x={54} y={positive === 'up' ? 100 : 158} fill={ink} fontFamily={font.bodyBold} fontSize={26}>+</SvgText>}
      {revealed && [0, .05, .1, .15, .2, .25].map(t =>
        <Circle key={t} cx={180} cy={ballY(t)} r={3} fill={warm} opacity={.5} />)}
      {revealed && seconds !== 0 && <Circle cx={180} cy={52} r={18} fill="none" stroke={guide} strokeWidth={1.8} strokeDasharray="4 4" />}
      <Circle cx={180} cy={y} r={18} fill={'url(#' + id + 'ball)'} stroke={warm} strokeWidth={1.6} />
      <Ellipse cx={174} cy={y - 8} rx={4.5} ry={3} fill="#FFF2DC" opacity={.85} />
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
  const offset = -Math.sign(delta) * Math.min(12, Math.abs(delta) * .55);
  const head = Math.abs(offset) * 2 / 3;
  return <>
    <Path d={'M' + x + ' ' + y + 'V' + end + 'm-' + head + ' ' + offset + ' ' + head + ' ' + (-offset) + ' ' + head + ' ' + offset}
      fill="none" stroke={color} strokeWidth={4.6} strokeLinecap="round" strokeLinejoin="round" />
    <SvgText x={x + (side === 'left' ? -13 : 13)} y={(y + end) / 2 + 5} textAnchor={side === 'left' ? 'end' : 'start'}
      fill={color} fontFamily={font.bodyBold} fontSize={26}>{label}</SvgText>
  </>;
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  compactStack: { gap: 8 },
  compactMeasurements: { gap: 0 },
  signedReading: { fontFamily: font.bodySemi, fontSize: 20, lineHeight: 25, fontVariant: ['tabular-nums'] },
  compactChoice: { flex: 1, minWidth: 44, minHeight: 44, paddingHorizontal: 3, paddingVertical: 3,
    alignItems: 'center', justifyContent: 'center', borderRadius: radius.m, borderWidth: 1 },
  choiceText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  copy: { fontSize: 17, lineHeight: 24 },
  figure: { width: '100%', aspectRatio: 360 / 204, overflow: 'hidden', borderRadius: radius.m },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  measurements: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 9, borderTopWidth: StyleSheet.hairlineWidth },
  readout: { flexGrow: 1, flexBasis: 105 },
  value: { fontFamily: font.bodyBold, fontSize: 23, lineHeight: 28 },
  label: { fontFamily: font.bodyMedium, fontSize: 16 },
  observation: { width: '100%' },
});
