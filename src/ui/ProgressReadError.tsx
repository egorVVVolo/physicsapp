import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, touch } from '@/theme/tokens';
import { MainButton } from './parts';

/** Leave saved work untouched. A lesson can also return to its original entry point. */
type Recovery = { onRetry: () => void; onBack?: () => void };
export function ProgressReadError(props: Recovery) {
  return <ProgressIssue {...props} mode="read" />;
}

export function FinishStatus({ phase, ...props }: Recovery & { phase: 'saving' | 'failed' }) {
  return <ProgressIssue {...props} mode={phase} />;
}

function ProgressIssue({ onRetry, onBack, mode }: Recovery & { mode: 'read' | 'failed' | 'saving' }) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScrollView bounces={false} alwaysBounceVertical={false} style={{ backgroundColor: p.page }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.column}>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[styles.issue, { color: p.ink }]}>
          {mode === 'read' ? "Couldn't load progress" : mode === 'failed' ? "Couldn't save all progress" : 'Saving progress…'}
        </Text>
        {mode === 'failed' && <Text style={[styles.detail, { color: p.muted }]}>
          Your answers are still here. Try again before leaving this screen.
        </Text>}
        {mode !== 'saving' && <MainButton label="Try again" tone="level" color={courseBlue} onPress={onRetry} />}
        {mode !== 'saving' && onBack && (
          <Pressable accessibilityRole="button" onPress={onBack} style={({ pressed }) => [styles.back, { opacity: pressed ? 0.6 : 1 }]}>
            <Text style={[styles.label, { color: p.ink }]}>{mode === 'failed' ? 'Leave without retrying' : 'Back'}</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 20 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 12 },
  issue: { fontFamily: font.display, fontSize: 28, lineHeight: 34, textAlign: 'center', marginBottom: 12 },
  detail: { fontFamily: font.body, fontSize: 17, lineHeight: 24, textAlign: 'center', marginBottom: 8 },
  back: { minHeight: touch, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 24 },
});
