// Hidden page: the 3D drawing of every lesson, at the size of the "Worth a look" card and larger, in the current theme.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { lessonArt } from '@/art/lessons';
import { course } from '@/content/course';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';

export default function ArtGallery() {
  const { palette: p, dark } = useTheme();
  return (
    <ScrollView style={{ backgroundColor: p.page }} contentContainerStyle={styles.content}>
      {course.levels
        .flatMap((l) => l.lessons)
        .map((r) => {
          const art = lessonArt(r.id, dark);
          return (
            <View key={r.id} style={styles.cell}>
              <View style={styles.box}>{art && <Art xml={art.xml} width={Math.round(Math.min(160, (130 * art.width) / art.height))} />}</View>
              <Text style={[styles.name, { color: p.ink }]}>{r.title}</Text>
            </View>
          );
        })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { flexDirection: 'row', flexWrap: 'wrap', padding: 8 },
  cell: { width: '50%', alignItems: 'center', paddingVertical: 8 },
  box: { height: 134, justifyContent: 'center', alignItems: 'center' },
  name: { fontFamily: font.bodyMedium, fontSize: 12, textAlign: 'center' },
});
