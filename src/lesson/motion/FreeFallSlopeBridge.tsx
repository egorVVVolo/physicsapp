import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { TextScreen } from '@/content/types';
import { gFromGradient } from '@/physics/kinematics';
import { gradient } from '@/physics/motion-lab';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Title } from '../text';

const practiceLine = {
  a: { x: 118, y: 126, label: 'A', timeSquared: .10, height: .50 },
  b: { x: 256, y: 51, label: 'B', timeSquared: .30, height: 1.50 },
} as const;
const { a, b } = practiceLine;
const rise = (b.height - a.height).toFixed(2);
const run = (b.timeSquared - a.timeSquared).toFixed(2);
const slope = gradient(a.timeSquared, a.height, b.timeSquared, b.height);
const gravity = gFromGradient(slope);

type Stage = 0 | 1 | 2;
const nextLabel = ['Read the graph', 'Find g', 'Continue'] as const;

/** Switch axis, read a slope, then turn the slope into g without replacing the graph. */
export function FreeFallSlopeBridge({ screen, onNext }: { screen: TextScreen; onNext: () => void }) {
  const [stage, setStage] = useState<Stage>(0);
  return (
    <Frame scrollToTop={stage} footer={<MainButton label={nextLabel[stage]} onPress={() => {
      if (stage === 2) onNext();
      else setStage(stage === 0 ? 1 : 2);
    }} />}>
      <Title>{stage === 0 ? 'Which way is positive?' : 'From graph to g'}</Title>
      {stage !== 0 && <PracticeGraph />}
      <View style={styles.step} accessibilityLiveRegion="polite">
        <Body>{screen.body[stage]}</Body>
        {stage === 1 && <MathDisplay
          expression={[[fraction(`${rise} m`, `${run} s²`), `= ${slope.toFixed(1)} m/s²`]]}
          spoken={`Gradient equals ${rise} metres divided by ${run} seconds squared, equals ${slope.toFixed(1)} metres per second squared.`}/>}
        {stage === 2 && <MathDisplay
          expression={[[variable('g'), `= 2 × ${slope.toFixed(1)} m/s²`], [`= ${gravity.toFixed(0)} m/s²`]]}
          spoken={`g equals two times ${slope.toFixed(1)} metres per second squared, equals ${gravity.toFixed(0)} metres per second squared.`}/>}
      </View>
    </Frame>
  );
}

function PracticeGraph() {
  const { dark, palette: p } = useTheme();
  const trace = (dark ? motionTrace.dark : motionTrace.light).blue.edge;
  return (
    <View style={[styles.graph, { backgroundColor: p.paper }]} accessible accessibilityRole="image"
      accessibilityLabel={`Practice graph of drop height in metres against time squared in seconds squared. Point A is ${a.timeSquared.toFixed(2)} seconds squared, ${a.height.toFixed(2)} metres. Point B is ${b.timeSquared.toFixed(2)} seconds squared, ${b.height.toFixed(2)} metres. The rise is ${rise} metre and the run is ${run} seconds squared.`}>
      <Svg width="100%" height="100%" viewBox="0 0 340 215" aria-hidden>
        <Path d="M49 32V164H307" fill="none" stroke={p.ink} strokeWidth={1.6} />
        <Path d={`M49 164L284 36`} fill="none" stroke={trace} strokeWidth={3} />
        <Path d={`M${a.x} ${a.y}H${b.x}V${b.y}`} fill="none" stroke={p.ink} strokeWidth={1.7} strokeDasharray="5 4" />
        <Path d={`M${b.x - 12} ${a.y}v-12h12`} fill="none" stroke={p.ink} strokeWidth={1.3} />
        <Line x1={a.x} y1={a.y} x2={a.x} y2={164} stroke={p.lineStrong} strokeWidth={1} strokeDasharray="3 4" />
        <Line x1={b.x} y1={a.y + 2} x2={b.x} y2={164} stroke={p.lineStrong} strokeWidth={1} strokeDasharray="3 4" />
        <Line x1={49} y1={a.y} x2={a.x} y2={a.y} stroke={p.lineStrong} strokeWidth={1} strokeDasharray="3 4" />
        <Line x1={49} y1={b.y} x2={b.x} y2={b.y} stroke={p.lineStrong} strokeWidth={1} strokeDasharray="3 4" />
        {[a, b].map(({ x, y, label }) => <Circle key={label} cx={x} cy={y} r={5} fill={p.paper} stroke={trace} strokeWidth={2.5} />)}
        <SvgText x={49} y={23} fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>Drop height (m)</SvgText>
        <SvgText x={306} y={23} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={15}>Practice line</SvgText>
        <SvgText x={306} y={205} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>Time squared (s²)</SvgText>
        <SvgText x={39} y={168} textAnchor="end" fill={p.ink} fontFamily={font.body} fontSize={15}>0</SvgText>
        <SvgText x={39} y={a.y + 4} textAnchor="end" fill={p.ink} fontFamily={font.body} fontSize={15}>{a.height.toFixed(2)}</SvgText>
        <SvgText x={39} y={b.y + 4} textAnchor="end" fill={p.ink} fontFamily={font.body} fontSize={15}>{b.height.toFixed(2)}</SvgText>
        <SvgText x={a.x} y={185} textAnchor="middle" fill={p.ink} fontFamily={font.body} fontSize={15}>{a.timeSquared.toFixed(2)}</SvgText>
        <SvgText x={b.x} y={185} textAnchor="middle" fill={p.ink} fontFamily={font.body} fontSize={15}>{b.timeSquared.toFixed(2)}</SvgText>
        <SvgText x={a.x - 13} y={a.y - 6} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>A</SvgText>
        <SvgText x={b.x + 8} y={b.y - 2} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>B</SvgText>
        <SvgText x={188} y={146} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>{run + ' s²'}</SvgText>
        <SvgText x={265} y={92} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>{rise + ' m'}</SvgText>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  step: { gap: 8 },
  graph: { width: '100%', aspectRatio: 340 / 215, borderRadius: radius.m, overflow: 'hidden' },
});
