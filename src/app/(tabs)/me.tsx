// The columns stay the main picture. Each one opens a focused leaf instead of
// adding a workbench and an entire directory below the phone's fold.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSharedValue } from 'react-native-reanimated';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { LevelColumns } from '@/me/LevelColumns';
import { StreakWidget } from '@/me/StreakWidget';
import { bankOf } from '@/practice/bank';
import { focusTopics } from '@/practice/focus';
import { daysToExam } from '@/session/exam';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { LeafLink, useLeafSize } from '@/ui/Folio';

export default function Me() {
  const { palette: p } = useTheme(),
    insets = useSafeAreaInsets();
  const s = useCourseState(),
    now = new Date(),
    today = dayKey(now);
  const topics = focusTopics(s.memory, bankOf(s.finished), today);
  const open = useSharedValue(0);
  const { short } = useLeafSize();
  return (
    <ScrollView
      bounces={false}
      alwaysBounceVertical={false}
      style={{ backgroundColor: p.page }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
    >
      <View style={styles.column}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>
            Me
          </Text>
          <View style={styles.actions}>
            {s.loaded && short && (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/me-detail', params: { section: 'activity' } })}
                style={styles.activity}
              >
                <Text style={{ fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, color: p.forceText }}>Activity</Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Settings"
              onPress={() => router.push('/settings')}
              style={[styles.gear, { borderColor: p.line }]}
            >
              <Art xml={uiIcon('settings')} width={22} color={p.ink} />
            </Pressable>
          </View>
        </View>
        {s.loaded && (
          <>
            {!short && <StreakWidget streak={s.streak} today={today} />}
            <LevelColumns
              finished={s.finished}
              examDays={s.profile.exam ? daysToExam(s.profile.exam, now) : null}
              chosen={null}
              open={open}
              onChoose={(level) => level && router.push({ pathname: '/me-detail', params: { level, section: 'focus' } })}
            />
            {!short && topics.length > 0 && (
              <LeafLink label="Worth a look" onPress={() => router.push({ pathname: '/me-detail', params: { section: 'revisit' } })} />
            )}
          </>
        )}
      </View>
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 8 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  activity: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  gear: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
