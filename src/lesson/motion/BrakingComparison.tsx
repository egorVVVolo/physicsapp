import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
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
const study = (velocity: number, a = acceleration) => ({ velocity, distance: brakingDistance(velocity, a) });
const slow = study(4);
const fast = study(8);
const harder = study(fast.velocity, 2 * acceleration);
const answer = fast.distance / slow.distance;
const xFor = (distance: number) => 63 + distance * 13.5;
const ticks = [0, 4, 8, 12, 16, 20];

export function BrakingComparison({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const [picked, setPicked] = useState<Ratio>();
  const [missed, setMissed] = useState<Ratio[]>([]);
  const [result, setResult] = useState(false);
  const [stronger, setStronger] = useState(false);
  const trial = stronger ? harder : fast;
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
      resultStatus={result ? limitReached ? 'shown' : 'correct' : showHint ? 'incorrect' : undefined}
      disabled={!result && !limitReached && (picked === undefined || showHint)} onPress={check} />}>
      {result ? (
        <Title>{trial.distance + ' m is ' + trial.distance / slow.distance + ' × ' + slow.distance + ' m'}</Title>
      ) : (
        <View style={styles.flow}>
          <Title>{screen.title}</Title>
          <Body style={styles.cue}>{screen.body}</Body>
        </View>
      )}
      <BrakingRail prediction={picked} result={result} trial={trial} />
      {!result && !limitReached && <View style={styles.choices}>
        {ratios.map(ratio => <ToolButton key={ratio} label={ratio === 1 ? 'Same' : ratio + '× as far'}
          selected={picked === ratio} disabled={missed.includes(ratio)}
          onPress={() => { feedback.pick(); setPicked(ratio); }} />)}
      </View>}
      {showHint && <Body style={styles.cue} accessibilityLiveRegion="polite">
        {limitReached ? 'Both stop at zero speed. Compare the squares of their starting speeds.'
          : picked === 1 ? 'B moves faster and brakes for longer.'
            : 'B takes twice as long too. Try again.'}
      </Body>}
      {result && <View style={styles.flow} accessibilityLiveRegion="polite">
        <Body style={styles.cue}>{keepUnits(stronger
          ? 'B still starts at 8 m/s. Braking at 4 m/s² halves its stopping distance.'
          : 'Both stop. At the same braking rate, twice the speed gives four times the distance.')}</Body>
        <MathDisplay compact expression={[[variable('Δx'), '=', fraction([variable('u', undefined, '2')], ['−2', variable('a')])]]}
          spoken="Stopping distance equals initial speed squared divided by negative two times the signed acceleration." />
        <ToolButton label={stronger ? 'Reset brakes' : 'Double B’s braking'}
          onPress={() => { feedback.pick(); setStronger(!stronger); }} />
      </View>}
    </Frame>
  );
}

function BrakingRail({ prediction, result, trial }: { prediction?: Ratio; result: boolean; trial: typeof fast }) {
  const { palette: p, dark } = useTheme();
  const start = xFor(0);
  const slowStop = xFor(slow.distance);
  const fastStop = result ? xFor(trial.distance) : prediction === undefined ? undefined : xFor(prediction * slow.distance);
  const blue = dark ? '#9ACEF5' : '#1E5B8A';
  const amber = dark ? '#F9BA8A' : '#8B4421';
  const label = 'Both tugs start braking at 0 metres. Tug A at ' + slow.velocity + ' metres per second stops after '
    + slow.distance + ' metres. Tug B starts at ' + trial.velocity + ' metres per second.'
    + (result ? ' Tug B stops after ' + trial.distance + ' metres.'
      : prediction !== undefined ? ' Predicted stop after ' + (slow.distance * prediction) + ' metres.' : '');

  return (
    <View style={[styles.rail, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={label}>
      <Svg width="100%" height="100%" viewBox="0 0 360 204" aria-hidden>
        <SvgText x={start} y={24} fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>Brake line</SvgText>
        <Line x1={start} x2={start} y1={32} y2={155} stroke={p.muted} strokeWidth={2} strokeDasharray="4 4" />
        {[{ name: 'A', y: 76, test: slow, end: slowStop, color: blue },
          { name: 'B', y: 135, test: trial, end: fastStop, color: amber }].map(lane => (
          <G key={lane.name}>
            <SvgText x={18} y={lane.y + 5} fill={p.ink} fontFamily={font.bodyBold} fontSize={19}>{lane.name}</SvgText>
            <Line x1={start} x2={xFor(20)} y1={lane.y} y2={lane.y} stroke={p.paperLine} strokeWidth={3} />
            {lane.name === 'B' && result && trial.distance < fast.distance && <>
              <Path d={`M${xFor(trial.distance)} 135H${xFor(fast.distance)}`} stroke={amber} strokeWidth={2}
                strokeDasharray="4 5" fill="none" />
              <Circle cx={xFor(fast.distance)} cy={135} r={5} stroke={amber} strokeWidth={2} fill={p.paper} />
            </>}
            <SvgText x={start + 13} y={lane.y - 17} fill={lane.color} fontFamily={font.bodyBold} fontSize={24}>
              {lane.test.velocity + ' m/s'}
            </SvgText>
            {lane.end !== undefined && <G>
              <Line x1={start} x2={lane.end} y1={lane.y} y2={lane.y} stroke={lane.color} strokeWidth={5}
                strokeLinecap="round" strokeDasharray={lane.name === 'B' && !result ? '5 5' : undefined} />
              {lane.name === 'A' || result ? <>
                <Line x1={lane.end} x2={lane.end} y1={lane.y + 1} y2={lane.y + 10} stroke={lane.color} strokeWidth={2} />
                <Rect x={lane.end - 3.5} y={lane.y - 3.5} width={7} height={7} rx={1} fill={lane.color} />
                <SvgText x={lane.end + 9} y={lane.y + 20} fill={lane.color} fontSize={23} fontFamily={font.bodyBold}>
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
  cue: { fontSize: 17, lineHeight: 22 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  rail: { width: '100%', aspectRatio: 360 / 204, borderRadius: radius.m, overflow: 'hidden' },
});
