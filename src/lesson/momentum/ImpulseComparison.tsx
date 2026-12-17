import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { TextScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { fixed, signed } from '@/physics/format';
import { comparisonPulses, pulseImpulse, type PushPulse } from '@/physics/impulse-pulses';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, OptionCard, OptionList, VerdictButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt } from '../text';
import { ReadingNav } from '../screens/ReadingNav';

const [shortPush, longPush] = comparisonPulses;
const impulse = signed(pulseImpulse(shortPush), 2);
const newtonSeconds = 'N\u00a0s';
const matches = pulseImpulse(shortPush) === pulseImpulse(longPush);
type Stage = 'predict' | 'evidence' | 'why' | 'system';

export function ImpulseComparison({ screen, onNext }: { screen: TextScreen; onNext: () => void }) {
  const [stage, show] = useState<Stage>('predict');
  const [same, pick] = useState<boolean>();
  const plotting = stage === 'predict' || stage === 'evidence';
  const assessed = stage === 'evidence' && same !== undefined;
  const verdict = !assessed ? undefined : same === matches ? 'correct' : 'incorrect';
  const button = stage === 'predict' ? 'Shade the areas' : stage === 'evidence' ? 'Why?'
    : stage === 'why' ? 'Choose the system' : 'Continue';
  const advance = () => {
    if (stage === 'predict') {
      if (same === undefined) return;
      if (same === matches) feedback.right(); else feedback.wrong();
      show('evidence');
    } else if (stage === 'evidence') show('why');
    else if (stage === 'why') show('system');
    else onNext();
  };
  return <Frame stillContent settleOnOpen scrollToTop={stage === 'system' ? 1 : 0} nextPartStatus={verdict}
    footer={<ReadingNav back={stage === 'system' ? () => show('why') : undefined}>
      {assessed ? <VerdictButton label={button} resultStatus={verdict} onPress={advance} /> :
        <MainButton label={button} onPress={advance} disabled={stage === 'predict' && same === undefined} />}
    </ReadingNav>}>
    {plotting ? <>
      <View key="plot" style={styles.group}>
        <Prompt compact>{assessed ? 'Same impulse.' : 'Two rightward pushes. Same change in momentum?'}</Prompt>
        <PulsePlots shaded={assessed} />
        {assessed && <Body accessibilityLiveRegion="polite">{keepUnits(`Each area: **${impulse} ${newtonSeconds}**.`)}</Body>}
      </View>
      {!assessed && <OptionList key="picks" grid>
        <View style={styles.choice}><OptionCard compact label="Same" state={same === true ? 'selected' : 'idle'}
          onPress={() => { feedback.pick(); pick(true); }} /></View>
        <View style={styles.choice}><OptionCard compact label="Different" state={same === false ? 'selected' : 'idle'}
          onPress={() => { feedback.pick(); pick(false); }} /></View>
      </OptionList>}
    </> : stage === 'why' ? <View key="why" style={styles.group}>
      <Prompt compact>Area = force × time.</Prompt>
      <Body style={styles.detail}>{keepUnits(`A: ${shortPush.force} N × ${fixed(shortPush.duration, 2)} s = **${impulse} ${newtonSeconds}**.`)}</Body>
      <Body style={styles.detail}>{keepUnits(`B: ${longPush.force} N × ${fixed(longPush.duration, 2)} s = **${impulse} ${newtonSeconds}**.`)}</Body>
      <Body style={styles.detail}>{screen.body[0]}</Body>
    </View> : <View key="system" style={styles.group}>
      <Prompt compact>What’s inside the system?</Prompt>
      {screen.body.slice(1).map(para => <Body key={para} style={styles.detail}>{para}</Body>)}
    </View>}
  </Frame>;
}

const axisX = 25, axisY = 99, chartWidth = 94, chartHeight = 65;
const x = (t: number) => axisX + chartWidth * t / longPush.duration;
const y = (f: number) => axisY - chartHeight * f / shortPush.force;

function PulsePlots({ shaded }: { shaded: boolean }) {
  const { palette: p, dark } = useTheme();
  const colors = motionTrace[dark ? 'dark' : 'light'];
  const { width } = useWindowDimensions();
  const height = width <= 370 ? 133 : width <= 600 ? 155 : 205;
  const description = 'Right is positive. ' + comparisonPulses.map(v => (
    `Push ${v.label}: net force ${v.force} newtons for ${fixed(v.duration, 2)} seconds`
  )).join('. ') + (shaded ? `. Both shaded areas are plus ${fixed(pulseImpulse(shortPush), 2)} newton seconds.` : '.');
  return <View style={[styles.paper, { backgroundColor: p.paper }]} accessibilityRole="image" accessible accessibilityLabel={description}>
    <Svg width="100%" height={height} viewBox="0 0 276 133" aria-hidden>
      {comparisonPulses.map((pulse, i) => <PulsePlot key={pulse.label} pulse={pulse} shaded={shaded}
        offset={2 + i * 136} trace={i === 0 ? colors.blue : colors.teal} />)}
    </Svg>
  </View>;
}

function PulsePlot({ pulse, shaded, offset, trace }: {
  pulse: PushPulse; shaded: boolean; offset: number; trace: { edge: string; fill: string };
}) {
  const { palette: p } = useTheme();
  const end = x(pulse.duration), high = y(pulse.force);
  const midX = x(shortPush.duration), midY = y(longPush.force);
  return <G x={offset}>
    <SvgText x={axisX} y={17} fill={p.label} fontFamily={font.bodySemi} fontSize={12}>F (N)</SvgText>
    <SvgText x={x(longPush.duration)} y={17} textAnchor="end" fill={p.ink} fontFamily={font.displaySemi} fontSize={16}>{pulse.label}</SvgText>
    <Path d={`M${axisX} ${midY}H${x(longPush.duration)} M${axisX} ${y(shortPush.force)}H${x(longPush.duration)}
      M${midX} ${axisY}V${y(shortPush.force)} M${x(longPush.duration)} ${axisY}V${y(shortPush.force)}`}
      stroke={p.paperLine} strokeWidth={1} strokeDasharray="2 3" fill="none" />
    {shaded && <Rect x={axisX} y={high} width={end - axisX} height={axisY - high}
      fill={trace.fill} />}
    {shaded && (pulse.label === 'A'
      ? <Line x1={axisX} x2={end} y1={midY} y2={midY} stroke={trace.edge} strokeWidth={1} strokeDasharray="3 3" />
      : <Line x1={midX} x2={midX} y1={high} y2={axisY} stroke={trace.edge} strokeWidth={1} strokeDasharray="3 3" />)}
    <Path d={`M${axisX} 28V${axisY}H${x(longPush.duration) + 6}`} fill="none" stroke={p.label} strokeWidth={1.3} />
    <Path d={`M${axisX} ${axisY}V${high}H${end}V${axisY}`}
      fill="none" stroke={trace.edge} strokeWidth={2.5} strokeLinejoin="round" />
    {[0, longPush.force, shortPush.force].map(v => <SvgText key={v} x={axisX - 6} y={y(v) + 4}
      textAnchor="end" fill={v === pulse.force ? trace.edge : p.label} fontFamily={v === pulse.force ? font.monoBold : font.mono} fontSize={v === pulse.force ? 14 : 12}>{v}</SvgText>)}
    {[shortPush.duration, longPush.duration].map(v => <SvgText key={v} x={x(v)} y={116}
      textAnchor="middle" fill={v === pulse.duration ? trace.edge : p.label} fontFamily={v === pulse.duration ? font.monoBold : font.mono} fontSize={v === pulse.duration ? 14 : 12}>{fixed(v, 2)}</SvgText>)}
    <SvgText x={x(longPush.duration)} y={130} textAnchor="end" fill={p.label} fontFamily={font.bodySemi} fontSize={12}>t (s)</SvgText>
  </G>;
}

const styles = StyleSheet.create({
  group: { gap: 7 },
  paper: { borderRadius: 14, paddingHorizontal: 3, paddingVertical: 5, justifyContent: 'center' },
  choice: { flexBasis: '47%', flexGrow: 1 },
  detail: { fontSize: 18, lineHeight: 25 },
});
