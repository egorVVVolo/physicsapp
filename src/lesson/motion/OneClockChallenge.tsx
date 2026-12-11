import { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { markerFlight as flight, markerFlightAt } from '@/physics/projectile-lesson';
import { checkMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt } from '../text';
import { ToolButton } from './Controls';
import { MeasurementChallenge } from './MeasurementChallenge';

type Pass = (typeof flight.passes)[number];

const left = 20, right = 290, baseline = 109;
const pictureX = (distance: number) => left + distance / (flight.ux * flight.landingTime) * (right - left);
const pictureY = (height: number) => baseline - height * 13.8;
const curve = Array.from({length: 33}, (_, i) => {
  const point = markerFlightAt(flight.landingTime * i / 32);
  return `${i ? 'L' : 'M'}${pictureX(point.x)} ${pictureY(point.height)}`;
}).join(' ');
const [rise] = flight.passes;
const fall = flight.descending;
const seconds = (pass: Pass) => pass.time.toFixed(2) + ' s';
const signedVelocity = (pass: Pass) => (pass.vy < 0 ? '−' : '+') + Math.abs(pass.vy);
function matchesDistance(entry: string, value: number) {
  const expected = {value, unit: 'm', tolerance: 0.001};
  return checkMeasurement(entry, expected) || checkMeasurement(entry + ' m', expected);
}
const work = [
  `At the marker, ${flight.height} = ${flight.uy}t − ${flight.gravity / 2}t².`,
  `Both t = ${seconds(rise)} and t = ${seconds(fall)} solve it.`,
  `Use vᵧ = ${flight.uy} − ${flight.gravity}t. The two vertical velocities are ${signedVelocity(rise)} m/s and ${signedVelocity(fall)} m/s. Take the one with negative vᵧ: ${seconds(fall)}.`,
].join('\n\n');

/** The original moving-camera task still ends or skips directly as before. */
export function OneClockChallenge({screen,onNext}:{screen:ChallengeScreen;onNext:()=>void}) {
  const [selected, select] = useState(false);
  return selected ? <MarkerChallenge onNext={onNext} /> :
    <MeasurementChallenge screen={screen} onNext={onNext} value={0} unit="m"
      inputLabel="Horizontal displacement relative to the carriage" placeholder="Enter the displacement"
      followUp={{label: 'Try two passes', onPress: () => select(true)}} />;
}

function MarkerChallenge({onNext}:{onNext:()=>void}) {
  const {palette:p} = useTheme();
  const [stage,setStage] = useState<'time'|'distance'>('time');
  const [pass,pick] = useState<Pass>();
  const [entry,edit] = useState('');
  const [checked,check] = useState<boolean|null>(null);
  const choosingTime = stage === 'time';
  const submit = () => {
    if (checked !== null) return;
    if (choosingTime && !pass || !choosingTime && !entry.trim()) return;
    Keyboard.dismiss();
    const right = choosingTime ? pass!.vy < 0 : matchesDistance(entry, fall.x);
    if (right) feedback.right(); else feedback.wrong();
    check(right);
  };
  const advance = () => {
    if (!checked) {
      check(null);
      if (choosingTime) pick(undefined);
      return;
    }
    if (!choosingTime) return onNext();
    check(null);
    setStage('distance');
  };
  const reason = choosingTime ? checked
    ? 'Negative vertical velocity means it is falling.' : 'It is still moving upward at that time.'
    : checked ? 'Use the same time for both directions.'
    : matchesDistance(entry, rise.x) ? 'That matches the first crossing. Use the descending time.'
    : 'Multiply the horizontal speed by the descending time.';
  return <Frame key={stage + ':' + checked} stillContent footer={<MainButton label={choosingTime ? 'Check time' : 'Check distance'}
      disabled={choosingTime ? !pass : !entry.trim()} onPress={submit} />}
    answerFooter={checked !== null && <VerdictFooter stage="settled" previewWhy={false}
      verdict={{tone: checked ? 'ok' : 'bad', title: checked ? 'Correct' : 'Not quite', text: reason, why: choosingTime ? work
        : `The descending pass is at ${seconds(fall)}. Horizontal velocity stays at ${flight.ux} m/s, so x = ${flight.ux} × ${fall.time.toFixed(2)} = ${fall.x.toFixed(1)} m.`}}
      button={{label: checked ? choosingTime ? 'Use the descending time' : 'Continue' : 'Try again', onPress: advance}} />}>
    {checked === null ? <View style={styles.reading}>
      <Prompt>{choosingTime ? 'When does it pass on the way down?' : 'How far horizontally?'}</Prompt>
      <Body>{choosingTime ? `Launch components: ${flight.ux} m/s right, ${flight.uy} m/s up. Take g = ${flight.gravity} m/s². Ignore drag.`
        : `Use ${seconds(fall)} for the descending pass. The horizontal speed is ${flight.ux} m/s.`}</Body>
    </View> : <Prompt>{choosingTime ? `At ${seconds(pass!)}` : 'The descending pass'}</Prompt>}
    <PassPlot highlight={choosingTime ? checked === null ? undefined : pass : fall} distance={!choosingTime} />
    {checked === null && (choosingTime ? <View style={styles.actions}>
      {flight.passes.map(option => <ToolButton key={option.time} label={seconds(option)} selected={option === pass}
        onPress={() => { feedback.pick(); pick(option); }} />)}
    </View> : <View style={[styles.input, {borderColor:p.lineStrong, backgroundColor:p.paper}]}>
      <TextInput value={entry} onChangeText={edit} inputMode="decimal" maxLength={14}
        accessibilityLabel="Distance on the descending pass" placeholder="Horizontal distance" placeholderTextColor={p.muted}
        style={[styles.field,{color:p.ink}]} />
      <Text style={[styles.unit,{color:p.muted}]}>m</Text>
    </View>)}
    {checked !== true && <View style={styles.actions}><ToolButton label="Skip second challenge" onPress={onNext} /></View>}
  </Frame>;
}

function PassPlot({highlight,distance}:{highlight?:Pass;distance:boolean}) {
  const {palette:p,dark}=useTheme();
  const trace = motionTrace[dark?'dark':'light'].blue.edge;
  const markerY = pictureY(flight.height);
  const markerX = highlight ? pictureX(highlight.x) : 0;
  const driftY = highlight ? -highlight.vy * 2.8 : 0;
  const description = `Two crossings at the same height, ${flight.height} metres above launch. The ball crosses the marker rising, then crosses it falling.` +
    (highlight ? ` At ${seconds(highlight)} its vertical velocity is ${signedVelocity(highlight)} metres per second.` : '') +
    (distance ? ' Measure horizontal distance from launch to the descending crossing.' : '');
  return <View style={[styles.plot,{backgroundColor:p.paper}]} accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg viewBox="0 0 310 144" width="100%" height="100%" aria-hidden>
      <Line x1={left} x2={right} y1={baseline} y2={baseline} stroke={p.muted} strokeWidth={1.5} />
      <Line x1={left} x2={right} y1={markerY} y2={markerY} stroke={p.lineStrong} strokeWidth={1.5} strokeDasharray="4 4" />
      <Path d={curve} stroke={trace} strokeWidth={3} fill="none" />
      <SvgText x={left} y={markerY - 8} fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>{flight.height} m</SvgText>
      {flight.passes.map(point => <Circle key={point.time} cx={pictureX(point.x)} cy={markerY} r={point===highlight?5.5:4}
        fill={point===highlight?trace:p.paper} stroke={trace} strokeWidth={2} />)}
      {highlight && !distance && <Path d={`M${markerX+8} ${markerY}v${driftY}m-4 ${driftY>0?-4:4}l4 ${driftY>0?4:-4}l4 ${driftY>0?-4:4}`}
        fill="none" stroke={p.ink} strokeWidth={1.9} strokeLinejoin="round" />}
      {distance && <Path d={`M${markerX} ${markerY+7}V${baseline+13}H${left}v-5`} fill="none" stroke={trace} strokeWidth={1.5} strokeDasharray="4 3" />}
      <SvgText x={left} y={138} fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>{distance ? 'Horizontal distance from launch' : 'Launch level'}</SvgText>
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  reading:{gap: 5}, actions:{flexDirection:'row',flexWrap:'wrap',gap:8},
  plot:{width:'100%',maxWidth:500,aspectRatio:310/144,alignSelf:'center',borderRadius:radius.m,overflow:'hidden'},
  input:{flexDirection:'row',alignItems:'center',borderWidth:1.5,borderRadius:radius.m,paddingRight:14},
  field:{flex:1,minWidth:0,minHeight:52,padding:12,fontFamily:font.body,fontSize:18},
  unit:{fontFamily:font.bodySemi,fontSize:18},
});
