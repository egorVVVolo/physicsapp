import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { LessonArtwork } from '@/ui/LessonArtwork';

/** A direct link needs the same context as selecting a set inside Practice.
 * The first question's illustration gives context without showing a solution. */
export function ReviewLead({ lessonId, title, detail }: { lessonId?: string; title: string; detail: string }) {
  const { palette: p } = useTheme();
  return (
    <View style={styles.root}>
      <LessonArtwork lessonId={lessonId} minHeight={76} />
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text>
        <Text style={[styles.detail, { color: p.muted }]}>{detail}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexGrow: 1, gap: 20, paddingBottom: 10 },
  copy: { gap: 8 },
  title: { fontFamily: font.display, fontSize: 26, lineHeight: 32, textAlign: 'center' },
  detail: { fontFamily: font.body, fontSize: 17, lineHeight: 24, textAlign: 'center' },
});
