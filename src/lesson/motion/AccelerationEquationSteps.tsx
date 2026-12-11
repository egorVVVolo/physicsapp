import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { Art } from '@/ui/Art';
import type { TextScreen } from '@/content/types';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable, type MathExpression } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Title } from '../text';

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
  const { palette: p } = useTheme();
  const step = steps[index];
  const last = index === steps.length - 1;
  return (
    <Frame scrollToTop={index} footer={<View style={styles.actions}>
      {index > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Previous step"
        onPress={() => setIndex(index - 1)} style={({ pressed }) => [styles.back, { borderColor: p.lineStrong, opacity: pressed ? .65 : 1 }]}>
        <Art xml={uiIcon('back')} width={22} color={p.ink} />
      </Pressable>}
      <View style={styles.next}><MainButton label={step.next} onPress={() => last ? onNext() : setIndex(index + 1)} /></View>
    </View>}>
      <Title>{step.title}</Title>
      <View style={styles.copy} accessibilityLiveRegion="polite">
        {last ? <>
          <Body>Multiply by 2a. Substitute v − u for at.</Body>
          <MathDisplay expression={eliminate} spoken="Twice acceleration times displacement equals initial plus final velocity, multiplied by final minus initial velocity." />
          <MathDisplay expression={step.expression} spoken={step.spoken} />
          <Body>To find Δx, a must not be zero.</Body>
        </> : <>
          <Body>{screen.body[index]}</Body>
          <MathDisplay expression={step.expression} spoken={step.spoken} />
        </>}
      </View>
      {last && <View style={[styles.example, { borderTopColor: p.line }]}>
        <Body>Scooter: +6 to +2 m/s, a = −2 m/s².</Body>
        <MathDisplay expression={scooter} spoken="Displacement is two squared minus six squared, divided by minus four: eight metres forwards." />
      </View>}
    </Frame>
  );

}

const styles = StyleSheet.create({
  copy: { gap: 7 },
  example: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, gap: 7 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  next: { flex: 1 },
  back: { width: 48, minHeight: 48, borderWidth: 1, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
