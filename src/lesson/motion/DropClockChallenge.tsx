import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { clockRig, dropClockWindow } from '@/physics/drop-clock-window';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter, type Verdict } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, power } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';
import { LightGateTrial } from './LightGateTrial';

const late = dropClockWindow(clockRig, clockRig.delay);
const fromRest = dropClockWindow(clockRig, 0);
const speed = late.initialSpeed.toFixed(1), elapsed = late.elapsed.toFixed(2);
const total = clockRig.height.toFixed(2), remaining = late.timedDistance.toFixed(2);
const correct = fromRest.fullHeightEstimate.toFixed(1), biased = late.fullHeightEstimate.toFixed(1);
const predictions = ['Lower', 'Unchanged', 'Higher'] as const;
const repairs = ['Start timing at release', 'Measure from the late start'] as const;
type Pick = typeof predictions[number] | typeof repairs[number];

function predictionVerdict(pick: Pick): Verdict {
  return {
    tone: pick === 'Higher' ? 'ok' : 'bad', title: pick === 'Higher' ? 'Correct' : 'Not quite',
    text: pick === 'Unchanged' ? 'Gravity is unchanged. The estimate rises: the late clock misses part of the fall.'
      : 'The estimate rises. The same height is divided by a smaller time squared.',
    why: `Timing from release gives ${correct} m/s². Using the full ${total} m with only the final ${elapsed} s gives ${biased} m/s². The clock changed, not the fall.`,
  };
}

function repairVerdict(pick: Pick): Verdict {
  const valid = pick === repairs[0];
  return { tone: valid ? 'ok' : 'bad', title: valid ? 'Correct' : 'Not quite',
    text: valid ? 'At release, the ball is at rest. The height and time now cover that whole fall.'
      : 'The shorter distance matches the late clock, but the ball is already moving at its start.',
    why: `At the late start the ball is moving down at ${speed} m/s. Over the next ${elapsed} s its displacement is u₀t + ½gt². Moving the ruler does not remove the u₀t term. Start both measurements at release to use h = ½gt².`,
  };
}

/** Same drop, same finish. The second meter excludes the part *before* the late start.
 * Show time on the prediction; show distance on the repair to separate the two assumptions. */
function IntervalTape({ distance }: { distance: boolean }) {
  const { palette: p, dark } = useTheme();
  const accent = (dark ? motionTrace.dark : motionTrace.light).blue.edge;
  const full = distance ? clockRig.height : late.fallTime;
  const partial = distance ? late.timedDistance : late.elapsed;
  const unit = distance ? 'm' : 's';
  const xStart = 20, xGate = 292, lateX = xGate - (xGate - xStart) * partial / full;
  const caption = distance ? 'Drop distance' : 'Elapsed time';
  const fullLabel = full.toFixed(2) + ' ' + unit, partLabel = partial.toFixed(2) + ' ' + unit;
  return <View style={[styles.tape, { backgroundColor: p.paper }]} accessible accessibilityRole="image"
    accessibilityLabel={`${caption}. Release to gate: ${fullLabel}. Late start to the same gate: ${partLabel}.`}>
    <Svg viewBox="0 0 312 122" width="100%" height="100%" aria-hidden>
      <Line x1={xGate} x2={xGate} y1={45} y2={62} stroke={p.muted} strokeWidth={1.2} strokeDasharray="3 4" />
      <Line x1={xGate} x2={xGate} y1={89} y2={96} stroke={p.muted} strokeWidth={1.2} strokeDasharray="3 4" />
      {[
        { label: 'Release to gate', at: xStart, y: 40, value: fullLabel, edge: p.ink },
        { label: 'Late start to gate', at: lateX, y: 99, value: partLabel, edge: accent },
      ].map(({ label, at, y, value, edge }) => <SvgRow key={label} label={label} at={at} y={y} value={value}
        edge={edge} ink={p.ink} paper={p.paper} muted={p.muted} start={xStart} gate={xGate} />)}
    </Svg>
  </View>;
}

function SvgRow({ label, at, y, value, edge, ink, paper, muted, start, gate }: {
  label: string; at: number; y: number; value: string; edge: string; ink: string; paper: string; muted: string; start: number; gate: number;
}) {
  return <>
    <SvgText x={start} y={y - 15} fill={ink} fontFamily={font.bodySemi} fontSize={17}>{label}</SvgText>
    <SvgText x={gate} y={y - 15} fill={edge} textAnchor="end" fontFamily={font.bodyBold} fontSize={18}>{value}</SvgText>
    {at > start && <Line x1={start} x2={at} y1={y} y2={y} stroke={muted} strokeWidth={2} strokeDasharray="2 5" />}
    <Line x1={at} x2={gate} y1={y} y2={y} stroke={edge} strokeWidth={4} strokeLinecap="round" />
    <Circle cx={at} cy={y} r={4.5} fill={paper} stroke={edge} strokeWidth={2} />
    <Circle cx={gate} cy={y} r={4.5} fill={edge} />
  </>;
}

export function DropClockChallenge({ screen, onNext }: { screen: ChallengeScreen; onNext: () => void }) {
  const [phase, setPhase] = useState<'predict' | 'repair'>('predict');
  const [pick, choose] = useState<Pick>();
  const [checked, setChecked] = useState(false);
  const [hint, showHint] = useState(false);
  const [gate, showGate] = useState(false);
  if (gate) return <LightGateTrial onNext={onNext} />;
  const predict = phase === 'predict';
  const verdict = !pick ? undefined : predict ? predictionVerdict(pick) : repairVerdict(pick);
  const validFix = !predict && pick === repairs[0];
  const distance = predict ? total : validFix ? total : remaining;
  const duration = validFix ? fromRest.elapsed.toFixed(2) : elapsed;
  const estimate = predict ? biased : validFix ? correct : late.timedHeightEstimate.toFixed(1);
  function check() {
    if (!verdict) return;
    if (verdict.tone === 'ok') feedback.right(); else feedback.wrong();
    setChecked(true);
  }
  function next() {
    if (!predict && pick === repairs[0]) return onNext();
    setChecked(false); choose(undefined); setPhase('repair');
  }
  return <Frame key={phase + ':' + checked} footer={<MainButton label={predict ? 'Check prediction' : 'Check fix'} disabled={!pick} onPress={check} />}
    answerFooter={checked && verdict ? <VerdictFooter verdict={verdict} stage="settled"
      button={{ label: predict ? 'Test a fix' : validFix ? 'Continue' : 'Try another fix', onPress: next }} /> : null}>
    <View style={styles.heading}>
      <Title>{checked ? (predict ? 'The late reading' : validFix ? 'Start from rest' : 'Already moving') : predict ? 'A late start' : 'Repair the measurement'}</Title>
      {!checked && <Body>{predict
        ? `A ball drops ${total} m from rest. Both timers stop at the same gate, but one starts ${clockRig.delay.toFixed(2)} s late.`
        : 'You want to keep using 2h/t². Which single change makes that estimate valid?'}</Body>}
      {checked && <Body>{predict ? 'Estimated g using the late time and the full height:' : validFix ? 'Estimated g when timing starts at release:' : 'Estimated g if only the ruler moves:'}</Body>}
    </View>
    {checked && <MathDisplay expression={[[fraction(`2 × ${distance} m`, [power(`(${duration} s)`, '2')]), `= ${estimate} m/s²`]]}
      spoken={`Two times ${distance} metres divided by ${duration} seconds squared is ${estimate} metres per second squared.`} />}
    {checked && validFix
      ? <ToolButton label="Try a light gate" onPress={() => { feedback.pick(); showGate(true); }} />
      : <IntervalTape distance={!predict} />}
    {!checked && <>
      {predict && <Body>{screen.prompt}</Body>}
      <View style={styles.options}>{(predict ? predictions : repairs).map(option =>
        <ToolButton key={option} label={option} selected={option === pick} onPress={() => { feedback.pick(); choose(option); }} />)}</View>
      {predict && hint && <Body accessibilityLiveRegion="polite">{screen.hint}</Body>}
      <View style={styles.options}>{predict && !hint && <ToolButton label="One hint" onPress={() => showHint(true)} />}
        <ToolButton label="Skip challenge" onPress={onNext} /></View>
    </>}
  </Frame>;
}

const styles = StyleSheet.create({
  heading: { gap: 7 }, tape: { width: '100%', aspectRatio: 312 / 122, maxHeight: 167, borderRadius: radius.m },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
