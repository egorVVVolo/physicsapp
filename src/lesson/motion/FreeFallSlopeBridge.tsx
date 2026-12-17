import { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { TextScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { advanceBridge, bridgeStart, graphOverlay, heightZeroOffset, pickMethod, plotX, plotY,
  practicePoints, practiceSlope, readHeight, type AnalysisMethod, type Bridge } from '@/physics/free-fall-slope-bridge';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { ApexFigure, FreeFallChoice } from './FreeFallApex';

const origin = { x: plotX(0), y: plotY(0) };
const rise = practiceSlope.rise.toFixed(2);
const run = practiceSlope.run.toFixed(2);
const slope = practiceSlope.value.toFixed(1);
const gravity = practiceSlope.gravity.toFixed(0);
const offset = heightZeroOffset.toFixed(2);

const buttonLabel = { axis: 'Read the graph', choose: 'Check method', gradient: 'Find g', gravity: 'Continue' } as const;
const methodLabels = [['origin', 'Origin and A'], ['pair', 'A and B']] as const;

/** A first calculation that distinguishes the gradient from a single height/time² ratio. */
export function FreeFallSlopeBridge({ screen, onNext }: { screen: TextScreen; onNext: () => void }) {
  const { width, height } = useWindowDimensions();
  const compact = width <= 370 && height <= 620;
  const [state, setState] = useState<Bridge>(bridgeStart);
  const [positive, setPositive] = useState<'up' | 'down'>('up');
  const [flipped, setFlipped] = useState(false);
  const [zeroed, setZeroed] = useState(false);
  const { stage, selected, triedOrigin } = state;
  const physicalProgress = stage === 'axis' ? 0 : stage === 'choose' ? 1 : stage === 'gradient' ? 2 : 3;

  function select(method: AnalysisMethod) {
    feedback.pick();
    setState(current => pickMethod(current, method));
  }

  function advance() {
    if (stage === 'gravity') return onNext();
    if (stage === 'choose') {
      if (!selected) return;
      if (selected === 'origin') feedback.wrong();
      else feedback.right();
    }
    setState(current => advanceBridge(current));
  }

  const content = <>
    {stage === 'axis' && <>
      <Title>Flip the axis</Title>
      <View style={styles.step}>
        <ApexFigure time={0} revealed positive={positive} />
        <View style={styles.methods}>
          {(['up', 'down'] as const).map(axis => {
            const label = axis === 'up' ? 'Up positive' : 'Down positive';
            const onPress = () => { feedback.pick(); setPositive(axis); if (axis === 'down') setFlipped(true); };
            return compact ? <FreeFallChoice key={axis} label={label} short={axis === 'up' ? 'Up is +' : 'Down is +'}
              selected={positive === axis} onPress={onPress} />
              : <ToolButton key={axis} label={label} selected={positive === axis} toggle onPress={onPress} />;
          })}
        </View>
      </View>
      <Body style={styles.cue} accessibilityLiveRegion="polite">
        {compact ? (positive === 'up' ? 'Gravity down: a = −g.' : 'Still down: a = +g.')
          : positive === 'up' ? screen.body[0] : 'Gravity still points down. Only its sign flips: a = +g. The drop rig uses this axis.'}
      </Body>
    </>}
    {stage === 'choose' && <>
      <Prompt>{compact ? 'Choose two points' : 'Which two points give the gradient?'}</Prompt>
      <View style={styles.step}>
        <PracticeGraph overlay={graphOverlay(state)} />
        <Body style={styles.cue} accessibilityLiveRegion="polite">{keepUnits(compact
          ? triedOrigin ? 'Dotted line misses the fit.' : `Gauge at release: ${offset} m.`
          : `Down is positive. Gauge at release: ${offset} m.`)}</Body>
        <View style={styles.methods}>
          {methodLabels.map(([method, label]) => {
            const disabled = method === 'origin' && triedOrigin;
            return compact ? <FreeFallChoice key={method} label={label} short={method === 'origin' ? 'Origin, A' : label}
              selected={selected === method} disabled={disabled} onPress={() => select(method)} />
              : <ToolButton key={method} label={label} selected={selected === method} disabled={disabled} onPress={() => select(method)} />;
          })}
        </View>
        {!compact && triedOrigin && <Body style={styles.cue} accessibilityLiveRegion="polite">
          The dotted line starts off the fit. Use two points on the fitted line.
        </Body>}
      </View>
    </>}
    {stage === 'gradient' && <>
      <Prompt live={compact ? 'polite' : undefined}>{compact ? (zeroed ? `Same ${rise} m rise.` : 'Same slope?') : 'Does the zero matter?'}</Prompt>
      <PracticeGraph overlay={graphOverlay(state)} zeroed={zeroed} />
      <View style={styles.step} accessibilityLiveRegion="polite">
        {!compact && <Body style={styles.cue}>{zeroed
          ? `Both readings fell by ${offset} m. The rise is still ${rise} m.`
          : 'Divide rise by run. Will the slope change if the gauge starts at zero?'}</Body>}
        <MathDisplay expression={[[fraction(`${rise} m`, `${run} s²`), `= ${slope} m/s²`]]}
          spoken={`Gradient equals ${rise} metres divided by ${run} seconds squared, equals ${slope} metres per second squared.`} />
        <ToolButton label={zeroed ? 'Restore offset' : 'Re-zero gauge'} onPress={() => {
          feedback.pick();
          setZeroed(!zeroed);
        }} />
      </View>
    </>}
    {stage === 'gravity' && <>
      <Title>Double the gradient</Title>
      <Body>From rest, the ball drops h = ½gt². The height offset does not change the gradient: it is still g/2.</Body>
      <MathDisplay expression={[[variable('g'), `= 2 × ${slope} m/s²`], [`= ${gravity} m/s²`]]}
        spoken={`g equals two times ${slope} metres per second squared, equals ${gravity} metres per second squared.`} />
    </>}
  </>;
  return <Frame settleOnOpen={compact} scrollToTop={physicalProgress} footer={<MainButton label={buttonLabel[stage]}
    resultStatus={stage === 'gradient' ? 'correct' : stage === 'choose' && triedOrigin && !selected ? 'incorrect' : undefined}
    disabled={(stage === 'axis' && !flipped) || (stage === 'choose' && !selected)} onPress={advance} />}>
    {compact ? <View style={styles.step}>{content}</View> : content}
  </Frame>;
}

function PracticeGraph({ overlay, zeroed = false }: { overlay: ReturnType<typeof graphOverlay>; zeroed?: boolean }) {
  // A new zero translates every reading, not the time axis or the slope triangle.
  const shift = zeroed ? heightZeroOffset : 0;
  const points = practicePoints.map(point => {
    const height = point.height - shift;
    return { ...point, height, x: plotX(point.timeSquared), y: plotY(height) };
  });
  const [a, b] = points;
  const gauge = { x: origin.x, y: plotY(heightZeroOffset - shift) };
  const end = { x: plotX(.34), y: plotY(readHeight(.34) - shift) };
  const { dark, palette: p } = useTheme();
  const trace = (dark ? motionTrace.dark : motionTrace.light).blue.edge;
  const description = `Fitted height reading against time squared, with down positive. At zero, the height gauge reads ${(heightZeroOffset - shift).toFixed(2)} metres. Point A is ${a.timeSquared.toFixed(2)} seconds squared, ${a.height.toFixed(2)} metres. Point B is ${b.timeSquared.toFixed(2)} seconds squared, ${b.height.toFixed(2)} metres.`
    + (overlay === 'origin' ? ' The dotted line connects the origin to A, not the height offset to A.'
    : overlay === 'pair' ? ` A and B form a slope triangle. Its rise is ${rise} metre and its run is ${run} seconds squared.` : '');

  return (
    <View testID="cp1-practice-plot" style={[styles.graph, { backgroundColor: p.paper }]} accessible
      accessibilityRole="image" accessibilityLabel={description}>
      <Svg width="100%" height="100%" viewBox="0 0 340 215" aria-hidden>
        <Path d={`M${origin.x} 31V${origin.y}H307`} fill="none" stroke={p.ink} strokeWidth={1.6} />
        {points.map(point => <Path key={point.label} d={`M${origin.x} ${point.y}H${point.x}V${origin.y}`}
          fill="none" stroke={p.lineStrong} strokeWidth={1} strokeDasharray="3 4" />)}
        {overlay === 'origin' && <Line testID="cp1-origin-guide" x1={origin.x} y1={origin.y} x2={a.x} y2={a.y}
          stroke={p.badText} strokeWidth={2} strokeDasharray="4 3" />}
        {zeroed && <Line x1={origin.x} y1={plotY(heightZeroOffset)} x2={end.x} y2={plotY(readHeight(.34))}
          stroke={p.muted} strokeWidth={1.6} strokeDasharray="4 5" />}
        <Line x1={gauge.x} y1={gauge.y} x2={end.x} y2={end.y} stroke={trace} strokeWidth={3} />
        <Circle cx={gauge.x} cy={gauge.y} r={3.5} fill={p.paper} stroke={trace} strokeWidth={1.8} />
        {overlay === 'origin' && <Circle cx={origin.x} cy={origin.y} r={3.5} fill={p.paper} stroke={p.badText} strokeWidth={1.8} />}
        {overlay === 'pair' && <>
          <Path testID="cp1-pair-guide" d={`M${a.x} ${a.y}H${b.x}V${b.y}`}
            fill="none" stroke={p.ink} strokeWidth={1.9} strokeDasharray="5 4" />
          <Path d={`M${b.x - 12} ${a.y}v-12h12`} fill="none" stroke={p.ink} strokeWidth={1.3} />
          <SvgText x={(a.x + b.x)/2} y={a.y + 21} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>{run + ' s²'}</SvgText>
          <SvgText x={b.x + 8} y={(a.y + b.y)/2 + 5} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>{rise + ' m'}</SvgText>
        </>}
        {points.map(point => <Circle key={point.label} cx={point.x} cy={point.y} r={5} fill={p.paper} stroke={trace} strokeWidth={2.5} />)}
        <SvgText x={origin.x} y={23} fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>Height reading (m)</SvgText>
        <SvgText x={306} y={23} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={15}>Fitted line</SvgText>
        <SvgText x={306} y={205} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>Time squared (s²)</SvgText>
        <SvgText x={39} y={origin.y + 4} textAnchor="end" fill={p.ink} fontFamily={font.body} fontSize={15}>0</SvgText>
        {points.map(point => <SvgText key={point.label} x={39} y={point.y + 4} textAnchor="end" fill={p.ink} fontFamily={font.body} fontSize={15}>{point.height.toFixed(2)}</SvgText>)}
        {points.map(point => <SvgText key={point.label} x={point.x} y={185} textAnchor="middle" fill={p.ink} fontFamily={font.body} fontSize={15}>{point.timeSquared.toFixed(2)}</SvgText>)}
        <SvgText x={a.x - 13} y={a.y - 7} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>A</SvgText>
        <SvgText x={b.x + 9} y={b.y - 2} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>B</SvgText>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  step: { gap: 8 },
  cue: { fontSize: 16, lineHeight: 23 },
  methods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  graph: { width: '100%', maxWidth: 550, alignSelf: 'center', aspectRatio: 340 / 215, borderRadius: radius.m, overflow: 'hidden' },
});
