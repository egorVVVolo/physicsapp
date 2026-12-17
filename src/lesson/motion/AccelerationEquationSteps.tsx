import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { keepUnits } from '@/content/units';
import { font, motionTrace, radius } from '@/theme/tokens';
import { accelerationSample, tugExample } from '@/physics/acceleration-lesson';
import { feedback } from '@/ui/feedback';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { Art } from '@/ui/Art';
import type { TextScreen } from '@/content/types';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable, type MathExpression } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';
import { AreaPlot } from './AccelerationLesson';

const u = tugExample.initialVelocity;
const v = accelerationSample(tugExample.duration).velocity;
const delta = v - u;
const options = [u - v, delta, u + v];
const signedSpeed = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + ' m/s';

/** Read both velocity arrows from the same origin. Only after a correct
 * prediction, join the two tips from initial to final to show the change. */
function VelocityChange({ solved }: { solved: boolean }) {
  const { palette: p, dark } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const zero = 86;
  const x = (n: number) => zero + n * 16;
  const row = (title: string, y: number, start: number, end: number) => {
    const sign = Math.sign(end - start);
    const ink = start === 0 ? blue.edge : teal.edge;
    return <>
      <SvgText x={9} y={y + 6} fontFamily={font.bodySemi} fontSize={17} fill={p.ink}>{title}</SvgText>
      <Path d={`M${x(start)} ${y}H${x(end)}m${-7 * sign} -6l${7 * sign} 6 ${-7 * sign} 6`}
        fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
      <SvgText x={301} y={y + 6} textAnchor="end" fontFamily={font.bodySemi} fontSize={17} fill={ink}>
        {signedSpeed(end - start)}
      </SvgText>
    </>;
  };
  return <View style={[styles.diagram, { backgroundColor: p.paper }, solved && styles.solved]} accessible accessibilityRole="image"
    accessibilityLabel={`Tug velocity. Start: +${u} m/s. End: +${v} m/s. Both point forwards.`
      + (solved ? ` Change from start to end: ${signedSpeed(delta)}, pointing backwards.` : '')}>
    <Svg viewBox={solved ? '0 0 312 114' : '0 0 312 78'} width="100%" height="100%" aria-hidden>
      <Line x1={zero} x2={zero} y1={10} y2={68} stroke={p.muted} strokeWidth={1.5} />
      {solved && [u, v].map((speed, i) => <Line key={speed} x1={x(speed)} x2={x(speed)} y1={21 + i * 36} y2={93}
        stroke={p.muted} strokeWidth={1.2} strokeDasharray="3 4" />)}
      {row('Start', 21, 0, u)}
      {row('End', 57, 0, v)}
      {solved && row('Change', 93, u, v)}
    </Svg>
  </View>;
}

const change = variable('Δx');
const squared = (base: string) => variable(base, undefined, '2');
const eliminate: MathExpression = [
  ['2', variable('a'), change, '='],
  ['(', variable('u'), '+', variable('v'), ')(', variable('v'), '−', variable('u'), ')'],
];
const scooter: MathExpression = [
  [change, '='],
  [fraction([squared('2'), '−', squared('6')], '−4'), '=', '8 m'],
];
const steps = [
  {
    title: 'Trim the rectangle', next: 'Try the other split',
    expression: [[change, '=', variable('ut')], ['+', fraction('1', '2'), variable('at', undefined, '2')]],
    spoken: 'Displacement equals initial velocity times time, plus one half times acceleration times time squared.',
  },
  {
    title: 'Use the trapezium', next: 'Remove time',
    expression: [[change, '=', fraction([variable('u'), ' + ', variable('v')], '2'), variable('t')]],
    spoken: 'Displacement equals initial velocity plus final velocity, all divided by two, then multiplied by time.',
  },
  {
    title: 'Without time', next: 'Try it yourself',
    expression: [[variable('v', undefined, '2'), '='], [variable('u', undefined, '2'), '+', '2', variable('aΔx')]],
    spoken: 'Final velocity squared equals initial velocity squared plus two times acceleration times displacement.',
  },
] as const satisfies readonly { title: string; next: string; expression: MathExpression; spoken: string }[];

/** Three views of the same calculation, without collecting old paragraphs under the next one. */
export function AccelerationEquationSteps({ screen, onNext }: { screen: TextScreen; onNext: () => void }) {
  const [index, setIndex] = useState(0);
  const [usedChange, setUsedChange] = useState(false);
  const [pick, choose] = useState<number>();
  const [checked, setChecked] = useState(false);
  const { palette: p } = useTheme();
  const step = steps[index];
  const last = index === steps.length - 1;
  const predicting = last && !usedChange;
  const right = checked && pick === delta;
  function advance() {
    if (!last) return setIndex(index + 1);
    if (!predicting) return onNext();
    if (right) return setUsedChange(true);
    if (pick === undefined || checked) return;
    if (pick === delta) feedback.right(); else feedback.wrong();
    setChecked(true);
  }
  return (
    <Frame scrollToTop={predicting ? -1 : index} footer={<View style={styles.actions}>
      {index > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Previous step"
        onPress={() => setIndex(index - 1)} style={({ pressed }) => [styles.back, { borderColor: p.lineStrong, opacity: pressed ? .65 : 1 }]}>
        <Art xml={uiIcon('back')} width={22} color={p.ink} />
      </Pressable>}
      <View style={styles.next}><MainButton onPress={advance}
        resultStatus={predicting && checked ? right ? 'correct' : 'incorrect' : undefined}
        label={predicting ? (right ? 'Use the change' : 'Check change') : step.next}
        disabled={predicting && (pick === undefined || (checked && !right))} /></View>
    </View>}>
      {predicting ? <>
        <View style={styles.copy}>
          <Title>Find the change</Title>
          <VelocityChange solved={right} />
        </View>
        <View style={styles.copy}>
          {right ? <MathDisplay expression={[[variable('at'), '=', variable('v'), '−', variable('u')]]}
            spoken="Acceleration times time equals final velocity minus initial velocity." /> : <>
            <Body>For this tug, what signed value replaces a × t?</Body>
            <MathDisplay expression={[[variable('v'), '=', variable('u'), '+', variable('at')]]}
              spoken="Final velocity equals initial velocity plus acceleration times time." />
          </>}
        </View>
        <View style={styles.options}>
          {options.map(value => <ToolButton key={value} label={signedSpeed(value)} selected={pick === value} disabled={right && pick !== value}
            onPress={() => { if (!right && value !== pick) { feedback.pick(); choose(value); setChecked(false); } }} />)}
        </View>
        {checked && <Body accessibilityLiveRegion="polite" style={{ color: right ? p.ink : p.badText }}>
          {right ? keepUnits(`Correct. ${v} − ${u} = ${signedSpeed(delta)}. The tug slows but still moves forwards.`)
            : pick === u + v ? 'That’s the sum. A change is the final reading minus the first.'
            : 'The tug is slowing. What sign should its change have?'}
        </Body>}
      </> : <>
        <Title>{step.title}</Title>
        {!last && <AreaPlot stage={index === 0 ? 'subtract' : 'split'} />}
        <View style={styles.copy} accessibilityLiveRegion="polite">
          {last ? <>
            <Body>Multiply the trapezium formula by 2a. Use at = v − u.</Body>
            <MathDisplay expression={eliminate} spoken="Twice acceleration times displacement equals initial plus final velocity, multiplied by final minus initial velocity." />
            <MathDisplay expression={step.expression} spoken={step.spoken} />
            <Body>To find Δx, a must not be zero.</Body>
          </> : <>
            <Body style={styles.splitCopy}>{screen.body[index]}</Body>
            <MathDisplay expression={step.expression} spoken={step.spoken} />
          </>}
        </View>
        {last && <View style={[styles.example, { borderTopColor: p.line }]}>
          <Body>{keepUnits('Scooter: +6 m/s to +2 m/s at −2 m/s².')}</Body>
          <MathDisplay expression={scooter} spoken="Displacement is two squared minus six squared, divided by minus four: eight metres forwards." />
        </View>}
      </>}
    </Frame>
  );
}

const styles = StyleSheet.create({
  copy: { gap: 7 },
  splitCopy: { fontSize: 17, lineHeight: 24 },
  diagram: { width: '100%', aspectRatio: 312 / 78, borderRadius: radius.m, maxHeight: 140 },
  solved: { aspectRatio: 312 / 114, maxHeight: 205 },
  example: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 7 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  next: { flex: 1 },
  back: { width: 48, minHeight: 48, borderWidth: 1, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
