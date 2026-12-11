// Small pieces shared by the tabs: the greeting and the quiet outline button.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { greeting } from '@/session/progress';
import type { Streak } from '@/session/streak';
import { MomentumChip } from '@/map/Momentum';
import { useTheme } from '@/theme/ThemeContext';
import { useLeafSize } from '@/ui/Folio';
import { font } from '@/theme/tokens';

export function Greeting({ now, streak, onMomentum }: { now: Date; streak: Streak; onMomentum: () => void }) {
  const { palette: p } = useTheme();
  const { short } = useLeafSize();
  return (
    <View style={styles.greetRow}>
      <Text accessibilityRole="header" style={[styles.greet, short && styles.shortGreet, { color: p.ink }]}>
        {greeting(now.getHours())}
      </Text>
      <MomentumChip streak={streak} now={now} onPress={onMomentum} />
    </View>
  );
}

/** A quiet button: an ink outline, no fill. For the second action on a screen (the main one is MainButton). */
export function OutlineButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { palette: p } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.outline, { borderColor: p.ink, opacity: pressed ? 0.7 : 1 }]}>
      <Text style={[styles.outlineText, { color: p.ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  greetRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  greet: { flex: 1, fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  shortGreet: { fontSize: 30, lineHeight: 36 },
  outline: { minHeight: 48, borderWidth: 2, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  outlineText: { fontFamily: font.displaySemi, fontSize: 16 },
});
