// The course in one picture: six columns, one per level, with one line of words under them.
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { levelColumns } from '@/art/progress3d';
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

  return (
    <View style={{ gap: 8 }}>
      <View accessible accessibilityRole="image" accessibilityLabel={`Lessons done by level: ${counts.map((c) => `${c.title} ${c.done} of ${c.total}`).join(', ')}.`} style={{ alignSelf: 'center' }}>
        <Art xml={art.xml} width={width} />
      </View>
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
