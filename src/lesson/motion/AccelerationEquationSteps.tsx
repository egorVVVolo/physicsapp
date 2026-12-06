import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TextScreen } from '@/content/types';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable, type MathExpression } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

const change = variable('Δx');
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
    title: 'Find a rule without time', next: 'Try it yourself',
    expression: [[variable('v', undefined, '2'), '='], [variable('u', undefined, '2'), '+', '2', variable('aΔx')]],
    spoken: 'Final velocity squared equals initial velocity squared plus two times acceleration times displacement.',
  },
] as const satisfies readonly { title: string; next: string; expression: MathExpression; spoken: string }[];

/** Three views of the same calculation, without collecting old paragraphs under the next one. */
export function AccelerationEquationSteps({ screen, onNext }: { screen: TextScreen; onNext: () => void }) {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  return (
    <Frame scrollToTop={index} footer={<MainButton label={step.next} onPress={() => last ? onNext() : setIndex(index + 1)} />}>
      <Title>{step.title}</Title>
      <View style={styles.copy} accessibilityLiveRegion="polite">
        <Body>{screen.body[index]}</Body>
        <MathDisplay expression={step.expression} spoken={step.spoken}/>
        {last && <Body>{screen.body[3]}</Body>}
      </View>
      {index > 0 && <View style={styles.back}><ToolButton label="Previous step" onPress={() => setIndex(index - 1)} /></View>}
    </Frame>
  );
}

const styles = StyleSheet.create({
  copy: { gap: 12 },
  back: { alignItems: 'flex-start' },
});
