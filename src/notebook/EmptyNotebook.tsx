import { StyleSheet, Text, View } from 'react-native';
import { darkNeutral, illustration, lightNeutral } from '@/art/illustrations';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, reward } from '@/theme/tokens';
import { Art } from '@/ui/Art';

export function EmptyNotebook() {
  const { palette: p, dark } = useTheme();
  return (
    <View style={styles.empty}>
      <Art
        xml={illustration('notebookEmpty', { ...courseBlue, soft: dark ? p.selectBg : courseBlue.soft },
          reward, dark ? darkNeutral : lightNeutral)}
        width={248}
      />
      <Text style={[styles.text, { color: p.ink }]}>Finish a lesson to save its formula card here.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 },
  text: { fontFamily: font.display, fontSize: 23, lineHeight: 29, textAlign: 'center' },
});
