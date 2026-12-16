import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { uiIcon } from '@/art/uiIcons';
import type { QuickCheck } from '@/me/quickChecks';
import { useTheme } from '@/theme/ThemeContext';
import { readingType } from '@/theme/reading';
import { useDesktopAnswer } from '@/ui/desktop-answer';
import { font, radius, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { immediatePress } from '@/ui/motion';
import { recordPrimaryPress } from '@/ui/verdict-activation';

/** A voluntary practice on this result, never a new mark or a replay. */
export function LessonCheckAction({ check, onPress, testID = 'lesson-check-action', note = 'Practice question · No marks', embedded = false }: {
  check: Pick<QuickCheck, 'action'>; onPress: () => void; testID?: string; note?: string; embedded?: boolean;
}) {
  const { palette: p } = useTheme();
  const type = useDesktopAnswer() ? readingType.wide : readingType.compact;
  return <Pressable {...immediatePress} testID={testID} accessibilityRole="button"
    accessibilityLabel={check.action} accessibilityHint="Practice question. No marks." onPress={event => {
      recordPrimaryPress(event.nativeEvent, Platform.OS === 'web');
      onPress();
    }}
    style={({ pressed }) => [styles.action, embedded && styles.embedded, { borderColor: p.line, backgroundColor: pressed ? p.selectBg : p.paper }]}>
    <View style={styles.words}>
      <Text style={[styles.label, type.action, { color: embedded ? p.forceText : p.ink }]}>{check.action}</Text>
      <Text style={[styles.note, type.context, { color: p.muted }]}>{note}</Text>
    </View>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Art xml={uiIcon('forward')} width={19} color={p.forceText} />
    </View>
  </Pressable>;
}

const styles = StyleSheet.create({
  action: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 8,
    borderRadius: radius.m, paddingHorizontal: 12, paddingVertical: 6 },
  embedded: { borderRadius: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 0, marginTop: 4 },
  words: { flex: 1, minWidth: 0 },
  label: { fontFamily: font.bodySemi },
  note: { fontFamily: font.body },
});
