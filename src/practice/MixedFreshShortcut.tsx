import type { ComponentRef, RefObject } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { uiIcon } from '@/art/uiIcons';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';

type Props = {
  compact: boolean;
  wide?: boolean;
  onPress: () => void;
  buttonRef?: RefObject<ComponentRef<typeof Pressable> | null>;
};

/** A secondary route, not a second primary or preview for the open mix. */
export function MixedFreshShortcut({ compact, wide = false, onPress, buttonRef }: Props) {
  const { palette: p } = useTheme();
  return (
    <Pressable ref={buttonRef} testID="fresh-practice-after-mix" accessibilityRole="button"
      accessibilityLabel="New questions" onPress={onPress}
      accessibilityHint="Choose a new question set"
      style={({ pressed }) => [styles.base, compact ? styles.paired : [styles.row, { borderTopColor: p.line }],
        pressed && styles.tapped]}>
      <View style={styles.copy}>
        <Text style={[styles.label, wide && styles.wideLabel, { color: p.ink }]}>New questions</Text>
      </View>
      {!compact && <Art xml={uiIcon('forward')} width={18} color={p.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 50, minWidth: 0, justifyContent: 'center' },
  paired: { flex: 1, paddingVertical: 5 },
  row: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  copy: { minWidth: 0, flexShrink: 1, flexGrow: 1, justifyContent: 'center' },
  label: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  wideLabel: { fontSize: 20, lineHeight: 26 },
  tapped: { opacity: 0.62 },
});
