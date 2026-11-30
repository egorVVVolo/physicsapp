// Me, one calm screen: the streak as a widget, the course as six level columns with one line of words, one or a few
// lessons worth a look (from the memory model, with the reason). No percentages. Settings are behind the gear.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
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
});
