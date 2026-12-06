import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { brakingDistance } from '@/physics/kinematics';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Ratio = 1 | 2 | 4;
const ratios = [1, 2, 4] as const;
const acceleration = -2;
const study = (velocity: number) => ({ velocity, distance: brakingDistance(velocity, acceleration) });
const slow = study(4);
const fast = study(8);
const answer = fast.distance / slow.distance;
const xFor = (distance: number) => 63 + distance * 13.5;
const ticks = [0, 4, 8, 12, 16, 20];

export function BrakingComparison({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [picked, setPicked] = useState<Ratio>();
  const [missed, setMissed] = useState<Ratio[]>([]);
  const [result, setResult] = useState(false);
  const limitReached = missed.length === 2;
  const showHint = !result && picked !== undefined && missed.includes(picked);

  function check() {
    if (result) return onNext();
    if (limitReached) return setResult(true);
    if (picked === undefined || showHint) return;
    if (picked === answer) {
      feedback.right();
      setResult(true);
    } else {
      feedback.wrong();
      setMissed([...missed, picked]);
    }
  }

  return (
    <Frame footer={<MainButton label={result ? screen.action : limitReached ? 'Show the stops' : 'Check prediction'}
      disabled={!result && !limitReached && (picked === undefined || showHint)} onPress={check} />}>
      <View style={styles.flow}>
        <Title>{screen.title}</Title>
        <Body>{screen.body}</Body>
      </View>
      <View style={styles.flow}>
        <BrakingRail prediction={picked} result={result} />
        {!result && !limitReached && <View style={styles.choices}>
          {ratios.map(ratio => <ToolButton key={ratio} label={ratio === 1 ? 'Same distance' : ratio + '× as far'}
            selected={picked === ratio} disabled={missed.includes(ratio)}
            onPress={() => { feedback.pick(); setPicked(ratio); }} />)}
        </View>}
        {showHint && <Body accessibilityLiveRegion="polite">
          {limitReached ? 'Both finish at 0 m/s. Compare their starting speeds squared.'
            : picked === 1 ? 'Both slow at the same rate, but the faster tug keeps moving for longer.'
              : 'Doubling the speed doubles the stopping time too. What happens to the distance?'}
        </Body>}
        {result && <View style={styles.flow} accessibilityLiveRegion="polite">
          <Text style={[styles.key, { color: p.ink }]}>{fast.distance + ' m is ' + answer + ' × ' + slow.distance + ' m'}</Text>
          <Body>Both finish at zero velocity.</Body>
          <MathDisplay compact expression={[[variable('Δx'), '=', fraction([variable('u', undefined, '2')], ['−2', variable('a')])]]}
            spoken="Stopping distance equals initial speed squared divided by negative two times the signed acceleration."/>
          <Body>{`Here −2a = ${-2 * acceleration} m/s². Doubling u quadruples the stopping distance.`}</Body>
        </View>}
      </View>
    </Frame>
  );
}

function BrakingRail({ prediction, result }: { prediction?: Ratio; result: boolean }) {
  const { palette: p, dark } = useTheme();
  const start = xFor(0);
  const slowStop = xFor(slow.distance);
  const fastStop = result ? xFor(fast.distance) : prediction === undefined ? undefined : xFor(prediction * slow.distance);
  const blue = dark ? '#9ACEF5' : '#1E5B8A';
  const amber = dark ? '#F9BA8A' : '#8B4421';
  const label = 'Both tugs start braking at 0 metres. Tug A at ' + slow.velocity + ' metres per second stops after '
    + slow.distance + ' metres. Tug B starts at ' + fast.velocity + ' metres per second.'
    + (result ? ' Tug B stops after ' + fast.distance + ' metres.'
      : prediction !== undefined ? ' Predicted stop after ' + (slow.distance * prediction) + ' metres.' : '');

  return (
    <View style={[styles.rail, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width="100%" height="100%" viewBox="0 0 360 204" aria-hidden>
        <SvgText x={start} y={24} fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>Brake line</SvgText>
        <Line x1={start} x2={start} y1={32} y2={155} stroke={p.muted} strokeWidth={2} strokeDasharray="4 4" />
        {[{ name: 'A', y: 76, test: slow, end: slowStop, color: blue },
          { name: 'B', y: 135, test: fast, end: fastStop, color: amber }].map(lane => (
          <G key={lane.name}>
            <SvgText x={18} y={lane.y + 5} fill={p.ink} fontFamily={font.bodyBold} fontSize={19}>{lane.name}</SvgText>
            <Line x1={start} x2={xFor(20)} y1={lane.y} y2={lane.y} stroke={p.paperLine} strokeWidth={3} />
            <SvgText x={start + 13} y={lane.y - 17} fill={lane.color} fontFamily={font.bodyBold} fontSize={18}>
              {lane.test.velocity + ' m/s'}
            </SvgText>
            {lane.end !== undefined && <G>
              <Line x1={start} x2={lane.end} y1={lane.y} y2={lane.y} stroke={lane.color} strokeWidth={4}
                strokeLinecap="round" strokeDasharray={lane.name === 'B' && !result ? '5 5' : undefined} />
              {lane.name === 'A' || result ? <>
                <Line x1={lane.end} x2={lane.end} y1={lane.y + 1} y2={lane.y + 10} stroke={lane.color} strokeWidth={2} />
                <Rect x={lane.end - 3.5} y={lane.y - 3.5} width={7} height={7} rx={1} fill={lane.color} />
                <SvgText x={lane.end + 8} y={lane.y + 16} fill={lane.color} fontSize={17} fontFamily={font.bodySemi}>
                  {lane.test.distance + ' m'}
                </SvgText>
              </> : <Circle cx={lane.end} cy={lane.y} r={5} stroke={lane.color} strokeWidth={2} fill={p.paper} />}
            </G>}
            <Path d={'M' + (start - 11) + ' ' + (lane.y - 3) + 'h17l5 4v5h-22z'} fill={lane.color} />
            <Circle cx={start - 5} cy={lane.y + 7} r={3} fill={p.ink} />
            <Circle cx={start + 6} cy={lane.y + 7} r={3} fill={p.ink} />
          </G>
        ))}
        <Line x1={start} x2={xFor(20)} y1={178} y2={178} stroke={p.muted} strokeWidth={1} />
        {ticks.map(tick => <G key={tick}>
          <Line x1={xFor(tick)} x2={xFor(tick)} y1={175} y2={183} stroke={p.muted} strokeWidth={1} />
          <SvgText x={xFor(tick)} y={199} fill={p.ink} textAnchor="middle" fontSize={17} fontFamily={font.body}>
            {tick === 20 ? '20 m' : tick}
          </SvgText>
        </G>)}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  flow: { gap: 8 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rail: { width: '100%', aspectRatio: 360 / 204, borderRadius: radius.m, overflow: 'hidden' },
  key: { fontFamily: font.bodyBold, fontSize: 24, lineHeight: 31 },
});
