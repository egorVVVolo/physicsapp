// The course in one picture: six columns, one per level, with one line of words under them. The whole picture is one
// button to the specification; a tap near a column opens it at that level.
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { router } from 'expo-router';
import { levelColumns } from '@/art/progress3d';
import { course } from '@/content/course';
import { CONTENT_MAX } from '@/lesson/Frame';
import { courseCaption } from '@/session/me';
import { levelCounts } from '@/session/progress';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';

const HEIGHT = 176;

export function LevelColumns({ finished, examDays }: { finished: Set<string>; examDays: number | null }) {
  const { palette: p, dark } = useTheme();
  const room = Math.min(useWindowDimensions().width - 40, CONTENT_MAX);
  const t = dark ? darkSolidTones : solidTones;
  const counts = levelCounts(finished);
  const art = levelColumns(
    counts.map((c) => ({ total: c.total, done: c.done, ...t.levels[c.levelId] })),
    t.slab,
  );
  const width = Math.min(room, Math.round((HEIGHT * art.width) / art.height));
  const caption = courseCaption(counts, examDays);

  const open = (e: GestureResponderEvent) => {
    // where inside the picture: locationX on a phone, offsetX in the browser (whose press is a mouse click)
    const at = e.nativeEvent as { locationX?: number; offsetX?: number };
    const x = (at.locationX ?? at.offsetX ?? NaN) / width;
    // a screen reader's tap has no place: open the list from the top
    if (!Number.isFinite(x)) return router.push('/specification');
    const nearest = art.centres.reduce((best, c, i) => (Math.abs(c - x) < Math.abs(art.centres[best] - x) ? i : best), 0);
    router.push({ pathname: '/specification', params: { level: course.levels[nearest].id } });
  };

  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Lessons done by level: ${counts.map((c) => `${c.title} ${c.done} of ${c.total}`).join(', ')}. Opens the specification.`}
        onPress={open}
        style={({ pressed }) => ({ alignSelf: 'center', width, opacity: pressed ? 0.8 : 1 })}
      >
        <View style={{ pointerEvents: 'none' }}>
          <Art xml={art.xml} width={width} />
        </View>
      </Pressable>
      <View>
        <Text style={[styles.main, { color: p.ink }]}>{caption.main}</Text>
        <Text style={[styles.sub, { color: p.muted }]}>{caption.parts.join(' · ')}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  main: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  sub: { fontFamily: font.body, fontSize: 14, lineHeight: 20, textAlign: 'center', marginTop: 2 },
});
