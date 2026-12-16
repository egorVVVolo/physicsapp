// Small pieces shared by the tabs: the greeting and the quiet outline button.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { greeting } from '@/session/progress';
import type { Streak } from '@/session/streak';
import { MomentumChip } from '@/map/Momentum';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

export function Greeting({ now, streak, onMomentum, quiet }: {
  now: Date; streak: Streak; onMomentum: () => void; quiet?: boolean;
}) {
  const { palette: p } = useTheme();
  return (
    <View style={[styles.greetRow, quiet && styles.quiet]}>
      {!quiet && <Text style={[styles.greet, { color: p.muted }]}>
        {greeting(now.getHours())}
      </Text>}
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
  quiet: { justifyContent: 'flex-end' },
  greet: { flex: 1, fontFamily: font.bodySemi, fontSize: 20, lineHeight: 26 },
  outline: { minHeight: 48, borderWidth: 2, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  outlineText: { fontFamily: font.displaySemi, fontSize: 16 },
});
