import { StyleSheet, Text, View } from 'react-native';
import { keepUnits } from '@/content/units';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import type { EnergyGoal, EnergyGoalEvidence } from './goal';
import { energyGoalCopy, energyGoalEvidenceCopy } from './goal-status-copy';

export function EnergyGoalStatus({ goal, timing = false }: { goal: EnergyGoal; timing?: boolean }) {
  const { palette: p } = useTheme();
  const copy = energyGoalCopy(goal, timing);
  return (
    <View testID="energy-goal-status" style={s.status}>
      <Text testID="energy-goal-message" accessibilityLabel={copy.spoken} accessibilityLiveRegion="polite"
        style={[s.text, { color: copy.ready ? p.okText : p.ink }]}>
        {keepUnits(copy.visible)}
      </Text>
    </View>
  );
}

export function EnergyGoalReading({ evidence }: { evidence: EnergyGoalEvidence }) {
  const { palette: p } = useTheme();
  const copy = energyGoalEvidenceCopy(evidence);
  return <Text testID="energy-goal-givens" accessibilityLabel={copy.spoken} style={[s.text, { color: p.muted }]}>
    {keepUnits(copy.visible)}
  </Text>;
}

const s = StyleSheet.create({
  // One stable line directly under the touch target. Do not truncate if a
  // learner uses still larger type, and do not animate the live text.
  status: { minHeight: 24, paddingHorizontal: 10, justifyContent: 'center' },
  text: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 24, fontVariant: ['tabular-nums'] },
});
