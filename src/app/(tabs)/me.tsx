// Me, one calm screen: the streak as a widget, the course as six big level columns (tap one to open that level's
// lessons below it), one or a few lessons worth a look (from the memory model, with the reason). No percentages.
// Settings are behind the gear.
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { LevelColumns } from '@/me/LevelColumns';
import { LevelSection } from '@/me/LevelSection';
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
  const [chosen, setChosen] = useState<string | null>(null);
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const columnsAt = useRef(0);
  /** Opening a level brings the columns to the top, so they and the section under them are on screen together. */
  const choose = (levelId: string | null) => {
    if (levelId && !chosen) setTimeout(() => page.current?.scrollTo({ y: Math.max(0, columnsAt.current - insets.top - 8), animated: true }), 60);
    setChosen(levelId);
  };

  return (
    <ScrollView ref={page} style={{ backgroundColor: p.page }} contentContainerStyle={[styles.content, { paddingTop: insets.top + 16 }]}>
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
            {/* its place on the page, for scrolling to it: the column's own 22 pt gap above is not part of it */}
            <View onLayout={(e) => (columnsAt.current = e.nativeEvent.layout.y + 16 + insets.top)}>
              <LevelColumns finished={s.finished} examDays={s.profile.exam ? daysToExam(s.profile.exam, now) : null} chosen={chosen} onChoose={choose} />
            </View>
            {chosen && <LevelSection levelId={chosen} state={s} today={today} />}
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
