// The streak as its own widget: a stack of gold tiles (one per day in a row), the number, the best run, and this
// week as dots — gold for a day with a lesson or a review, today ringed.
import { StyleSheet, Text, View } from 'react-native';
import { streakStack } from '@/art/progress3d';
import { streakWords, weekOf } from '@/session/me';
import { currentRun, longestRun, type Streak } from '@/session/streak';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';

export function StreakWidget({ streak, today }: { streak: Streak; today: string }) {
  const { palette: p, dark } = useTheme();
  const t = dark ? darkSolidTones : solidTones;
  const { count } = currentRun(streak, today);
  const best = longestRun(streak);
  const words = streakWords(count, streak.days.length > 0);
  const week = weekOf(streak, today);
  const active = week.filter((d) => d.done).map((d) => d.name);
  const stack = streakStack(count, t.gold, t.none);
  const label = `${count > 0 ? `${words.big} in a row` : words.big}. Best: ${best}. This week: ${active.length ? active.join(', ') : 'no days yet'}.`;
  return (
    <View style={[styles.card, { backgroundColor: t.card }]} accessible accessibilityLabel={label}>
      <View style={styles.row}>
        <View style={styles.stack}>
          <Art xml={stack.xml} width={44} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[count > 0 ? styles.big : styles.bigQuiet, { color: p.ink }]}>{words.big}</Text>
          <Text style={[styles.small, { color: p.muted }]}>{words.small}</Text>
        </View>
        {best > 0 && (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.best, { color: p.ink }]}>{best}</Text>
            <Text style={[styles.small, { color: p.muted }]}>best</Text>
          </View>
        )}
      </View>
      <View style={[styles.week, { borderTopColor: p.line }]}>
        {week.map((d) => (
          <View key={d.key} style={styles.day}>
            {/* the ring around today is there whether or not today is done */}
            <View style={[styles.ring, { borderColor: d.today ? t.gold.left : 'transparent' }]}>
              <View style={[styles.dot, { backgroundColor: d.done ? t.gold.left : p.line, opacity: d.future ? 0.55 : 1 }]} />
            </View>
            <Text style={[styles.letter, { color: d.today ? p.ink : p.faint }]}>{d.letter}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stack: { width: 44, minHeight: 44, justifyContent: 'center' },
  big: { fontFamily: font.display, fontSize: 26, lineHeight: 30 },
  bigQuiet: { fontFamily: font.display, fontSize: 20, lineHeight: 26 },
  small: { fontFamily: font.body, fontSize: 14, lineHeight: 19 },
  best: { fontFamily: font.display, fontSize: 17, lineHeight: 22 },
  week: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 8, paddingHorizontal: 2 },
  day: { flex: 1, alignItems: 'center', gap: 3 },
  ring: { width: 31, height: 31, borderRadius: 16, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 22, height: 22, borderRadius: 11 },
  letter: { fontFamily: font.bodySemi, fontSize: 11 },
});
