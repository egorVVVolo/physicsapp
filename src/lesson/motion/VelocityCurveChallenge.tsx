import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { curveDisplacement, curveDuration, curveEstimates, curveVelocity, stripArea, stripEstimateReading, stripReading, type StripWidth } from '@/physics/velocity-curve';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { GraphReadingAttempt } from './GraphReadingAttempt';

type Props = { screen: ChallengeScreen; onNext: () => void };
type Phase = 'compare' | 'sign' | 'estimate' | 'predict' | 'result';

const predictions = { low: 'Too negative', high: 'Not negative enough', same: 'The errors cancel' } as const;
type Prediction = keyof typeof predictions;

const coarse = curveEstimates(2);
const fine = curveEstimates(1);
const times = [0, 1, 2, 3, 4];
const velocities = [-12, -8, -4, 0, 4];
const chartWidth = 320;
const chartHeight = 274;
const left = 43;
const right = 300;
const top = 36;
const bottom = 225;
const x = (time: number) => left + time / curveDuration * (right - left);
const y = (speed: number) => top + (4 - speed) / 16 * (bottom - top);

function signed(value: number) {
  return value.toString().replace('-', '−');
}

function curveSegment(from: number, to: number) {
  // The exact quadratic has slope −2t. This sets the midpoint control for its Bézier segment.
  const controlVelocity = curveVelocity(from) - from * (to - from);
  return `M${x(from)} ${y(curveVelocity(from))} Q${x((from + to) / 2)} ${y(controlVelocity)} ${x(to)} ${y(curveVelocity(to))}`;
}

const estimateCues = {
  correct: 'The area below zero is larger. The cart ends behind its start.',
  distance: 'That is distance, not displacement. Count the return as negative.',
  coarse: 'That matches the 2 s strips. Use the four 1 s strips.',
  sign: 'The larger area is below zero. Which way is the net displacement?',
  above: 'That matches the two strips above zero. Include the return journey too.',
  below: 'That matches the return journey. Include the two strips above zero too.',
  curve: 'Close to the true area. What do the four straight-edged strips give?',
  other: 'Average each pair of velocities. Multiply by 1 s and add.',
};

function StripWorking() {
  const { palette: p } = useTheme();
  return <View style={styles.result}>
    <Body>Each strip is 1 s wide. Average its two end velocities, then multiply by 1 s.</Body>
    <Body>{`First strip: the mean of ${curveVelocity(0)} and ${curveVelocity(1)} m/s is ${stripReading(0, 1).line} m/s.`}</Body>
    <Text style={[styles.sum, { color: p.ink }]}>{`${stripArea(0, 1)} m + ${stripArea(1, 1)} m = +${fine.above} m`}</Text>
    <Text style={[styles.sum, { color: p.ink }]}>{`${signed(stripArea(2, 1))} m − ${Math.abs(stripArea(3, 1))} m = ${signed(fine.below)} m`}</Text>
    <Text style={[styles.equation, { color: p.ink }]}>{`+${fine.above} m − ${Math.abs(fine.below)} m = ${signed(fine.net)} m`}</Text>
  </View>;
}

export function VelocityCurveChallenge({ screen, onNext }: Props) {
  const { palette: p } = useTheme();
  const [phase, setPhase] = useState<Phase>('compare');
  const [width, setWidth] = useState<StripWidth>(2);
  const [showHint, setShowHint] = useState(false);
  const [missed, setMissed] = useState(false);

  const [prediction, setPrediction] = useState<Prediction | null>(null);

  function selectWidth(value: StripWidth) {
    setWidth(value);
    setMissed(false);
  }

  function checkEstimate() {
    if (width === 2) {
      setMissed(true);
      return;
    }
    setMissed(false);
    setShowHint(false);
    setPhase('sign');
  }

  function selectSign(subtract: boolean) {
    setMissed(!subtract);
    if (subtract) setPhase('estimate');
  }

  if (phase === 'compare') return <Frame key="width" footer={<MainButton label="Check estimate" resultStatus={missed ? 'incorrect' : undefined} onPress={checkEstimate} />}>
    <Body style={styles.question} accessibilityRole="header" accessibilityLiveRegion="polite">
      {missed ? 'Which width leaves less space between the edge and curve?' : showHint ? screen.hint : screen.prompt}
    </Body>
    <CurvePlot width={width} highlightNegative={false} highlightGaps inspect={false} />
    <View style={styles.controls}>
      <View style={styles.actions}>
        <ToolButton label="2 s strips" selected={width === 2} onPress={() => selectWidth(2)} />
        <ToolButton label="1 s strips" selected={width === 1} onPress={() => selectWidth(1)} />
      </View>
      <View style={styles.actions}>
        <ToolButton label={showHint ? 'Question' : 'One hint'} onPress={() => { setShowHint(!showHint); setMissed(false); }} />
        <ToolButton label="Skip challenge" onPress={onNext} />
      </View>
    </View>
  </Frame>;

  if (phase === 'sign') return <Frame key="sign" footer={<View style={styles.actions}>
    <ToolButton label="Add its size" onPress={() => selectSign(false)} />
    <ToolButton label="Subtract its size" onPress={() => selectSign(true)} />
  </View>}>
    <Prompt>{missed ? 'The cart is moving backwards. How does that change its position?'
      : 'How does the area below zero count towards displacement?'}</Prompt>
    <CurvePlot width={1} highlightNegative highlightGaps={false} inspect={false} />
    <View style={styles.actions}><ToolButton label="Skip challenge" onPress={onNext} /></View>
  </Frame>;

  if (phase === 'estimate') return <GraphReadingAttempt
    prompt="Estimate displacement using four 1 s trapezia."
    methodHint="Use the mean of each pair of end velocities × 1 s. Keep the signs."
    inputLabel="Estimated displacement in metres" unit="m"
    checkLabel="Check displacement" nextLabel="Read the gaps" onNext={() => setPhase('predict')} skipChallenge={onNext}
    inspect={stripEstimateReading} cues={estimateCues}
    plot={reading => <CurvePlot width={1} highlightNegative={reading === 'distance' || reading === 'above'}
      highlightGaps={false} inspect={false} labelSamples />}
    working={<StripWorking />} />;

  const predict = phase === 'predict';
  const complete = phase === 'result';
  const shownWidth = predict ? 2 : width;
  const correctPrediction: Prediction = coarse.net < curveDisplacement ? 'low' : coarse.net > curveDisplacement ? 'high' : 'same';

  function checkPrediction() {
    if (!prediction) return;
    if (prediction === correctPrediction) { setMissed(false); setPhase('result'); }
    else setMissed(true);
  }

  return (
    <Frame key={phase} footer={<MainButton label={predict ? 'Check prediction' : 'Continue'}
      resultStatus={complete ? 'correct' : missed ? 'incorrect' : undefined} disabled={predict && !prediction} onPress={predict ? checkPrediction : onNext} />}>
      <View style={styles.heading}>
        <Title>{complete ? 'Both gaps count' : 'Read the gaps'}</Title>
        <Body>{complete ? screen.solution
          : `The 2 s strips give ${signed(coarse.net)} m. How does that compare with the true signed displacement?`}</Body>
      </View>
      <CurvePlot width={shownWidth} highlightNegative={false} highlightGaps={predict} inspect={predict && missed} />
      {predict && <View style={styles.actions}>
        {(Object.keys(predictions) as Prediction[]).map(id => <ToolButton key={id}
          label={predictions[id]} selected={prediction === id} onPress={() => { setPrediction(id); setMissed(false); }} />)}
      </View>}
      {missed && (
        <Body style={{ color: p.ink }} accessibilityLiveRegion="polite">
          {prediction === 'same' ? 'Compare the gaps at 1 s and 3 s. Is either dashed edge above the curve?'
            : 'At 3 s, compare the dashed edge with the curve. Which gives the more negative velocity?'}
        </Body>
      )}
      {complete && <View style={styles.result} accessibilityLiveRegion="polite">
        <Text style={[styles.equation, { color: p.ink }]}>{`+${fine.above} m − ${Math.abs(fine.below)} m = ${signed(fine.net)} m`}</Text>
        <Body>{`The 1 s estimate is closer: ${signed(fine.net)} m instead of ${signed(coarse.net)} m. The displacement under the curve is about ${signed(Number(curveDisplacement.toFixed(2)))} m.`}</Body>
      </View>}
      {predict && <View style={styles.actions}><ToolButton label="Skip challenge" onPress={onNext} /></View>}
    </Frame>
  );
}

function CurvePlot({ width, highlightNegative, highlightGaps, inspect, labelSamples = false }: {
  width: StripWidth; highlightNegative: boolean; highlightGaps: boolean; inspect: boolean; labelSamples?: boolean;
}) {
  const { palette: p, dark } = useTheme();
  const blue = dark ? motionTrace.dark.blue : motionTrace.light.blue;
  const copper = dark ? { edge: '#FFC2A5', fill: '#643B34' } : { edge: '#8E3F24', fill: '#F6D6C6' };
  const starts = Array.from({ length: curveDuration / width }, (_, index) => index * width);
  const samples = [...starts, curveDuration];
  const readings = starts.map(from => stripReading(from, width));
  const description = `Velocity against time. The curve crosses zero at 2 seconds. With ${width} second strips, `
    + (labelSamples ? samples.map(t => `at ${t} s the velocity is ${curveVelocity(t)} m/s`)
      : readings.map(p => `at ${p.time} s the dashed edge reads ${p.line} m/s and the curve reads ${p.curve} m/s`)).join('; ') + '.';

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={description}
      style={[styles.plot, { backgroundColor: p.paper }]}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${chartWidth} ${chartHeight}`} aria-hidden>
        <SvgText x={left} y={20} fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>Velocity / m/s</SvgText>
        {velocities.map(velocity => (
          <G key={velocity}>
            <Line x1={left} x2={right} y1={y(velocity)} y2={y(velocity)} stroke={p.paperLine} />
            <SvgText x={left - 8} y={y(velocity) + 5} fill={p.ink} textAnchor="end" fontFamily={font.body} fontSize={14}>{signed(velocity)}</SvgText>
          </G>
        ))}
        {times.map(time => (
          <G key={time}>
            <Line x1={x(time)} x2={x(time)} y1={top} y2={bottom} stroke={p.paperLine} />
            <SvgText x={x(time)} y={bottom + 20} fill={p.ink} textAnchor="middle" fontFamily={font.body} fontSize={14}>{time}</SvgText>
          </G>
        ))}
        {starts.map(from => {
          const to = from + width;
          const first = `${x(from)} ${y(curveVelocity(from))}`;
          const last = `${x(to)} ${y(curveVelocity(to))}`;
          const negative = from >= 2;
          const colour = negative ? copper : blue;
          const opacity = highlightNegative && !negative ? 0.3 : 1;
          return (
            <G key={from}>
              <Path d={`M${first} L${last} V${y(0)} H${x(from)} Z`} fill={colour.fill} opacity={opacity} />
              {highlightGaps && <Path d={curveSegment(from, to) + ' Z'} fill={p.muted} opacity={0.29} />}
              <Line x1={x(from)} x2={x(from)} y1={y(0)} y2={y(curveVelocity(from))} stroke={colour.edge} strokeWidth={0.8} opacity={0.42 * opacity} />
              <Path d={`M${first} L${last}`} fill="none" stroke={colour.edge} strokeWidth={1.8}
                strokeDasharray="4 4" strokeLinecap="round" opacity={opacity} />
            </G>
          );
        })}
        <Line x1={right} x2={right} y1={y(0)} y2={bottom} stroke={copper.edge} strokeWidth={1} opacity={0.45} />
        <Path d={`M${left} ${top}V${bottom}H${right}`} fill="none" stroke={p.muted} strokeWidth={1.1} />
        <Line x1={left} x2={right} y1={y(0)} y2={y(0)} stroke={p.ink} strokeWidth={1.6} />
        <Path d={curveSegment(0, curveDuration)} fill="none" stroke={p.ink} strokeWidth={2.8} strokeLinecap="round" />
        {inspect && readings.map(({ time, line, curve }) => <G key={time}>
          <Line x1={x(time)} x2={x(time)} y1={y(curve)} y2={y(line)} stroke={p.ink} strokeWidth={2} />
          <Circle cx={x(time)} cy={y(curve)} r={3.5} fill={p.ink} />
          <Circle cx={x(time)} cy={y(line)} r={3.5} fill={p.paper} stroke={p.ink} strokeWidth={1.5} />
        </G>)}
        {samples.map(time => (
          <Circle key={time} cx={x(time)} cy={y(curveVelocity(time))} r={3.5} fill={p.ink} stroke={p.paper} strokeWidth={1.2} />
        ))}
        {labelSamples && samples.filter(t => !velocities.includes(curveVelocity(t))).map(t => {
          const velocity = curveVelocity(t);
          const side = Math.sign(velocity);
          return <G key={t}>
            <Line x1={x(t) + side * 5} x2={x(t) + side * 15} y1={y(velocity) - side * 2} y2={y(velocity) - side * 10}
              stroke={p.muted} strokeWidth={1.4} />
            <SvgText x={x(t) + side * 18} y={y(velocity) + 6 - side * 11} textAnchor={side > 0 ? 'start' : 'end'}
              fill={p.ink} fontFamily={font.bodyBold} fontSize={18}>{velocity > 0 ? '+' + velocity : signed(velocity)}</SvgText>
          </G>;
        })}
        <SvgText x={x(0.55)} y={y(1.13) + 5} fill={highlightNegative ? p.muted : blue.edge} fontFamily={font.bodyBold} fontSize={19} textAnchor="middle">+</SvgText>
        <SvgText x={x(3.43)} y={y(-3.3) + 5} fill={copper.edge} fontFamily={font.bodyBold} fontSize={20} textAnchor="middle">−</SvgText>
        <SvgText x={right} y={chartHeight - 8} fill={p.ink} textAnchor="end" fontFamily={font.bodySemi} fontSize={16}>Time / s</SvgText>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  plot: { width: '100%', aspectRatio: chartWidth / chartHeight, maxHeight: 395, borderRadius: 16 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  controls: { gap: 8 },
  question: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 22 },
  result: { gap: 6 },
  sum: { fontFamily: font.bodySemi, fontSize: 20, lineHeight: 28 },
  equation: { fontFamily: font.bodyBold, fontSize: 24, lineHeight: 33 },
});
