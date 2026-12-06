import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { TextScreen } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';

const practiceLine = {
  a: { x: 118, y: 126, label: 'A' },
  b: { x: 256, y: 51, label: 'B' },
} as const;

/** A worked, labelled slope triangle, before the learner has to measure on a fresh line. */
export function FreeFallSlopeBridge({ screen, onNext }: { screen: TextScreen; onNext: () => void }) {
  const [graph, setGraph] = useState(false);
  return (
    <Frame scrollToTop={Number(graph)} footer={<MainButton label={graph ? 'Continue' : 'Read the graph'} onPress={graph ? onNext : () => setGraph(true)} />}>
      <Title>{graph ? 'From gradient to gravity' : 'Which way is positive?'}</Title>
      {graph ? <PracticeGraph /> : null}
      <Body>{screen.body[graph ? 1 : 0]}</Body>
    </Frame>
  );
}

function PracticeGraph() {
  const { dark, palette: p } = useTheme();
  const trace = (dark ? motionTrace.dark : motionTrace.light).blue.edge;
  const { a, b } = practiceLine;
  return (
    <View style={[styles.graph, { backgroundColor: p.paper }]} accessible accessibilityRole="image"
      accessibilityLabel="Practice graph of drop height in metres against time squared in seconds squared. Point A is 0.10 seconds squared, 0.50 metres. Point B is 0.30 seconds squared, 1.50 metres. The rise is 1.00 metre and the run is 0.20 seconds squared.">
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
        <SvgText x={39} y={a.y + 4} textAnchor="end" fill={p.ink} fontFamily={font.body} fontSize={15}>0.50</SvgText>
        <SvgText x={39} y={b.y + 4} textAnchor="end" fill={p.ink} fontFamily={font.body} fontSize={15}>1.50</SvgText>
        <SvgText x={a.x} y={185} textAnchor="middle" fill={p.ink} fontFamily={font.body} fontSize={15}>0.10</SvgText>
        <SvgText x={b.x} y={185} textAnchor="middle" fill={p.ink} fontFamily={font.body} fontSize={15}>0.30</SvgText>
        <SvgText x={a.x - 13} y={a.y - 6} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>A</SvgText>
        <SvgText x={b.x + 8} y={b.y - 2} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>B</SvgText>
        <SvgText x={188} y={146} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>0.20 s²</SvgText>
        <SvgText x={265} y={92} fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>1.00 m</SvgText>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  graph: { width: '100%', aspectRatio: 340 / 215, borderRadius: radius.m, overflow: 'hidden' },
});
