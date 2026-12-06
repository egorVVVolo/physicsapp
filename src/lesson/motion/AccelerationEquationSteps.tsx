import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TextScreen } from '@/content/types';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

const steps = [
  { title: 'Trim the rectangle', formula: 'Δx = ut + ½at²', next: 'Try the other split' },
  { title: 'Use the trapezium', formula: 'Δx = ½(u + v)t', next: 'Remove time' },
  { title: 'Find a rule without time', formula: 'v² = u² + 2aΔx', next: 'Try it yourself' },
] as const;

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
        <Body style={styles.formula}>{step.formula}</Body>
        {last && <Body>{screen.body[3]}</Body>}
      </View>
      {index > 0 && <View style={styles.back}><ToolButton label="Previous step" onPress={() => setIndex(index - 1)} /></View>}
    </Frame>
  );
}

const styles = StyleSheet.create({
  copy: { gap: 12 },
  formula: { fontFamily: font.displaySemi, fontSize: 26, lineHeight: 35 },
  back: { alignItems: 'flex-start' },
});
