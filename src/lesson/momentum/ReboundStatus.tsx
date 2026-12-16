import { StyleSheet, Text, View } from 'react-native';
import { keepUnits } from '@/content/units';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

type Seen = Readonly<{ stop: boolean; rebound: boolean }>;

// Announce an observation only when the learner selects an endpoint, not on
// every slider tick. The drawing is still free to follow every reading.
export function ReboundStatus({ seen }: { seen: Seen }) {
  const { palette: p } = useTheme();
  const complete = seen.stop && seen.rebound;
  const [visible, spoken] = complete
    ? ['Both readings seen.', 'Stop and full rebound observed. Go to question is available.']
    : seen.stop
      ? ['Try 1.5 m/s.', 'Stop observed. Select 1.5 metres per second for a full rebound.']
      : seen.rebound
        ? ['Try 0 m/s.', 'Full rebound observed. Select zero metres per second for a stop.']
        : ['Try 0 and 1.5 m/s.', 'On Bounce speed, select zero metres per second and 1.5 metres per second in either order.'];
  return (
    <View style={styles.status} testID="rebound-observation-status">
      <Text role="status" accessibilityLabel={spoken} accessibilityLiveRegion="polite" aria-atomic
        style={[styles.text, { color: complete ? p.okText : p.ink }]}>
        {keepUnits(visible)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  status: { minHeight: 24, paddingHorizontal: 10, justifyContent: 'center' },
  text: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 24, fontVariant: ['tabular-nums'] },
});
