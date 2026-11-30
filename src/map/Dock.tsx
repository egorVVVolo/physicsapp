// The bar at the bottom of the map: the lesson in focus and its one button. A locked lesson says what opens it.
import { StyleSheet, Text, View } from 'react-native';
import type { LevelColor } from '@/theme/tokens';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';

/** The bar's height: the map's focus line is measured against the room above it, so it never changes. */
export const DOCK_H = 132;

type Props = { title: string; label: string; locked: boolean; color: LevelColor; onPress: () => void };

export function Dock({ title, label, locked, color, onPress }: Props) {
  const { palette: p } = useTheme();
  return (
    <View style={[styles.dock, { backgroundColor: p.page, borderTopColor: p.line }]}>
      <View style={styles.column}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
          {title}
        </Text>
        {locked ? (
          <View accessible accessibilityRole="button" accessibilityState={{ disabled: true }} style={[styles.locked, { backgroundColor: p.disabled }]}>
            <Text style={[styles.lockedText, { color: p.onDisabled }]} numberOfLines={2} maxFontSizeMultiplier={1.2}>
              {label}
            </Text>
          </View>
        ) : (
          <MainButton label={label} onPress={onPress} tone="level" color={color} shape="soft" />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, height: DOCK_H, borderTopWidth: 2, paddingHorizontal: 18, paddingTop: 14 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 12 },
  title: { fontFamily: font.display, fontSize: 21, lineHeight: 26, textAlign: 'center' },
  // as tall as the main button with its lip, so the bar does not jump
  locked: { minHeight: 58, borderRadius: 16, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  lockedText: { fontFamily: font.displaySemi, fontSize: 15, lineHeight: 19, textAlign: 'center' },
});
