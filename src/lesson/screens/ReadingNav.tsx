// A previous explanation is available without leaving the lesson or repeating a graded attempt.
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

export function useReadingPages() {
  const { width, height, fontScale } = useWindowDimensions();
  return width <= 600 || height <= 520 || fontScale >= 1.4;
}

export function ReadingNav({ back, children }: { back?: () => void; children: ReactNode }) {
  const { palette: p } = useTheme();
  return (
    <View style={styles.row}>
      {back && <Pressable accessibilityRole="button" accessibilityLabel="Reread the previous step" onPress={back}
        style={({ pressed }) => [styles.back, { borderColor: p.line, backgroundColor: pressed ? p.paper : p.page }]}>
        <Text style={[styles.label, { color: p.ink }]}>Reread</Text>
      </Pressable>}
      <View style={styles.primary}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  primary: { flex: 1, minWidth: 0 },
  back: { minHeight: 48, minWidth: 64, paddingHorizontal: 10, borderWidth: 1, borderRadius: 28,
    justifyContent: 'center', alignItems: 'center' },
  label: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
});
