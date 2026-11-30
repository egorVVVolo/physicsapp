// The section of the level chosen in the columns: its lessons with their drawings, each with one word for where it
// stands (how well it is remembered once finished), and two ways on: the level on the map, or practice on it.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { lessonArt } from '@/art/lessons';
import { uiIcon } from '@/art/uiIcons';
import { course } from '@/content/course';
import { mapLessons } from '@/map/states';
import { bankOf } from '@/practice/bank';
import { topicState } from '@/practice/memory';
import { lessonWord } from '@/session/me';
import type { CourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, levelColors, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Rise } from '@/ui/motion';

/** A lesson's drawing fits in this box. */
const ART = { width: 76, height: 62 };

export function LevelSection({ levelId, state, today }: { levelId: string; state: CourseState; today: string }) {
  const { palette: p, dark, level } = useTheme();
  const at = course.levels.findIndex((l) => l.id === levelId);
  const color = level(levelColors[levelId]);
  const { list } = mapLessons(course.levels, { finished: state.finished, started: state.started, gold: () => false });
  const mine = list.filter((l) => l.levelId === levelId);
  const done = mine.filter((l) => state.finished.has(l.id)).length;

  return (
    <Rise key={levelId} style={[styles.card, { backgroundColor: (dark ? darkSolidTones : solidTones).card }]}>
      <Text style={[styles.number, { color: color.text }]}>LEVEL {at + 1}</Text>
      <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
        {course.levels[at].title}
      </Text>
      <View style={styles.list}>
        {mine.map((l) => {
          const art = lessonArt(l.id, dark);
          const keys = bankOf([l.id]).map((it) => it.key);
          const word = lessonWord(l.state, l.started, topicState(state.memory, keys, true, today));
          const locked = l.state === 'locked';
          return (
            <Pressable
              key={l.id}
              accessibilityRole="button"
              accessibilityState={{ disabled: locked }}
              accessibilityLabel={`${l.title}, ${word}`}
              disabled={locked}
              onPress={() => router.push(`/lesson/${l.id}`)}
              style={({ pressed }) => [styles.row, { backgroundColor: p.page, opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={[styles.art, locked && { opacity: 0.45 }]}>{art && <Art xml={art.xml} width={Math.round(Math.min(ART.width, (ART.height * art.width) / art.height))} />}</View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.lesson, { color: locked ? p.muted : p.ink }]}>{l.title}</Text>
                <Text style={[styles.word, { color: word === 'Secure' ? color.text : p.muted }]}>{word}</Text>
              </View>
              <Art xml={uiIcon(locked ? 'lock' : 'forward')} width={18} color={p.muted} />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.buttons}>
        <Second label="Show on map" color={color} onPress={() => router.push(`/learn?level=${levelId}` as Href)} />
        {done > 0 && <Second label="Practise level" color={color} onPress={() => router.push(`/practice/level-${levelId}` as Href)} />}
      </View>
    </Rise>
  );
}

/** A quieter button than the screen's main one: an outline in the level's colour. */
function Second({ label, color, onPress }: { label: string; color: { main: string; text: string }; onPress: () => void }) {
  const { palette: p } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.second, { borderColor: color.main, backgroundColor: p.page, opacity: pressed ? 0.7 : 1 }]}>
      <Text style={[styles.secondText, { color: color.text }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, padding: 14, gap: 2 },
  number: { fontFamily: font.bodyBold, fontSize: 13, lineHeight: 17, letterSpacing: 0.8, paddingHorizontal: 4 },
  title: { fontFamily: font.display, fontSize: 24, lineHeight: 30, paddingHorizontal: 4 },
  list: { gap: 8, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 78, borderRadius: 18, paddingVertical: 8, paddingLeft: 8, paddingRight: 14 },
  art: { width: ART.width, alignItems: 'center' },
  lesson: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  word: { fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 19, marginTop: 2 },
  buttons: { flexDirection: 'row', gap: 10, marginTop: 12 },
  second: { flex: 1, minHeight: 48, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  secondText: { fontFamily: font.displaySemi, fontSize: 15 },
});
