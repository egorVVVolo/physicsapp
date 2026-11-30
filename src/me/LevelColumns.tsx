// The course in one picture: six big columns, one per level, a block per lesson. Each column is a button: tapping it
// chooses its level (its section opens below), tapping it again closes it. One line of words under the row.
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { levelColumn } from '@/art/progress3d';
import { CONTENT_MAX } from '@/lesson/Frame';
import { courseCaption, shortLevel } from '@/session/me';
import { levelCounts } from '@/session/progress';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, levelColors, solidTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';

/** Between two columns' slots. */
const GAP = 2;

type Props = { finished: Set<string>; examDays: number | null; chosen: string | null; onChoose: (levelId: string | null) => void };

export function LevelColumns({ finished, examDays, chosen, onChoose }: Props) {
  const { palette: p, dark, level } = useTheme();
  const room = Math.min(useWindowDimensions().width - 24, CONTENT_MAX + 16);
  const slot = Math.floor((room - GAP * 5) / 6);
  const t = dark ? darkSolidTones : solidTones;
  const counts = levelCounts(finished);
  const caption = courseCaption(counts, examDays);

  return (
    <View style={{ gap: 12 }}>
      <View accessibilityRole="tablist" style={[styles.row, { marginHorizontal: -8 }]}>
        {counts.map((c) => {
          const art = levelColumn({ total: c.total, done: c.done, ...t.levels[c.levelId] }, t.slab);
          const on = chosen === c.levelId;
          const color = level(levelColors[c.levelId]);
          return (
            <Pressable
              key={c.levelId}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${c.title}, ${c.done} of ${c.total} lessons done`}
              onPress={() => {
                feedback.pick();
                onChoose(on ? null : c.levelId);
              }}
              style={({ pressed }) => [styles.slot, { width: slot, backgroundColor: on ? color.soft : 'transparent', borderColor: on ? color.main : 'transparent', opacity: pressed ? 0.7 : 1 }]}
            >
              <View style={[styles.picture, on && styles.lifted]}>
                <Art xml={art.xml} width={slot - 4} />
              </View>
              <Text style={[styles.count, { color: p.ink }]} maxFontSizeMultiplier={1.15}>
                {c.done}/{c.total}
              </Text>
              <Text style={[styles.name, { color: on ? color.text : p.muted }, on && styles.nameOn]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15}>
                {shortLevel(c.levelId, c.title)}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View>
        <Text style={[styles.main, { color: p.ink }]}>{caption.main}</Text>
        <Text style={[styles.sub, { color: p.muted }]}>{caption.parts.join(' · ')}</Text>
        {chosen === null && <Text style={[styles.sub, { color: p.faint }]}>Tap a column to open its level</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', justifyContent: 'center', gap: GAP },
  slot: { alignItems: 'center', justifyContent: 'flex-end', paddingTop: 12, paddingBottom: 8, borderRadius: 16, borderWidth: 2 },
  picture: { marginBottom: 8 },
  lifted: { transform: [{ translateY: -6 }] },
  count: { fontFamily: font.display, fontSize: 18, lineHeight: 23 },
  // a little wider than the slot's inside: the longest name needs the border's room too
  name: { fontFamily: font.bodyMedium, fontSize: 11.5, letterSpacing: -0.2, lineHeight: 17, alignSelf: 'stretch', marginHorizontal: -2, textAlign: 'center' },
  nameOn: { fontFamily: font.bodyBold },
  main: { fontFamily: font.display, fontSize: 20, lineHeight: 26, textAlign: 'center' },
  sub: { fontFamily: font.body, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 2 },
});
