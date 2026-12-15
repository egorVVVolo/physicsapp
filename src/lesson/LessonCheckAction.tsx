import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { uiIcon } from '@/art/uiIcons';
import type { QuickCheck } from '@/me/quickChecks';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { immediatePress } from '@/ui/motion';
import { recordPrimaryPress } from '@/ui/verdict-activation';

/** A voluntary practice on this result, never a new mark or a replay. */
export function LessonCheckAction({ check, onPress }: { check: QuickCheck; onPress: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable {...immediatePress} testID="lesson-check-action" accessibilityRole="button"
    accessibilityLabel={check.action} accessibilityHint="One question. Ungraded." onPress={event => {
      recordPrimaryPress(event.nativeEvent, Platform.OS === 'web');
      onPress();
    }}
    style={({ pressed }) => [styles.action, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
    <View style={styles.words}>
      <Text style={[styles.label, { color: p.ink }]}>{check.action}</Text>
      <Text style={[styles.note, { color: p.muted }]}>1 question · Ungraded</Text>
    </View>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Art xml={uiIcon('forward')} width={19} color={p.forceText} />
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  action: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: radius.m, paddingHorizontal: 12, paddingVertical: 6 },
  words: { flex: 1, minWidth: 0 },
  label: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 21 },
  note: { fontFamily: font.body, fontSize: 15, lineHeight: 19 },
});
