// Me, one calm screen: the streak as a widget, the course as six level columns with one line of words, one or a few
// lessons worth a look (from the memory model, with the reason), and a quiet row to the specification.
// No percentages. Settings are behind the gear.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { SPEC } from '@/content/spec';
import { CONTENT_MAX } from '@/lesson/Frame';
import { LevelColumns } from '@/me/LevelColumns';
import { StreakWidget } from '@/me/StreakWidget';
import { WorthALook } from '@/me/WorthALook';
import { bankOf } from '@/practice/bank';
import { focusTopics } from '@/practice/focus';
import { daysToExam } from '@/session/exam';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { Art } from '@/ui/Art';

export default function Me() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCourseState();
  const now = new Date();
  const today = dayKey(now);
  const topics = focusTopics(s.memory, bankOf(s.finished), today);

  return (
    <ScrollView style={{ backgroundColor: p.page }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
      <View style={styles.column}>
        <View style={styles.top}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
            Me
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Settings"
            onPress={() => router.push('/settings')}
            style={({ pressed }) => [styles.gear, { borderColor: p.line, opacity: pressed ? 0.6 : 1 }]}
          >
            <Art xml={uiIcon('settings')} width={22} color={p.ink} />
          </Pressable>
        </View>
        {s.loaded && (
          <>
            <StreakWidget streak={s.streak} today={today} />
            <LevelColumns finished={s.finished} examDays={s.profile.exam ? daysToExam(s.profile.exam, now) : null} />
            {topics.length > 0 && <WorthALook topics={topics} />}
            <Pressable accessibilityRole="button" onPress={() => router.push('/specification')} style={({ pressed }) => [styles.link, { borderTopColor: p.line, opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.linkText, { color: p.ink }]}>
                Specification <Text style={[styles.linkNote, { color: p.muted }]}>· {SPEC.length} points</Text>
              </Text>
              <Art xml={uiIcon('forward')} width={20} color={p.muted} />
            </Pressable>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 22 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36 },
  gear: { width: touch, height: touch, borderRadius: touch / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 56, borderTopWidth: 1 },
  linkText: { fontFamily: font.bodySemi, fontSize: 16 },
  linkNote: { fontFamily: font.body },
});
