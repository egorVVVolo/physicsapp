// Me, one calm screen: the streak as a widget, the course as six level columns, one or a few lessons worth a look (from
// the memory model, with the reason). Tapping a column slides the columns up (the streak folds away above them) and
// opens that level's skill trail under them, in place of the topics. No percentages. Settings are behind the gear.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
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
import { useReducedMotionPref } from '@/ui/motion';

/** How long the columns take to slide up, and back. */
const SLIDE_MS = 360;
/** The space between the blocks of the page. */
const GAP = 22;

export default function Me() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const s = useCourseState();
  const now = new Date();
  const today = dayKey(now);
  const topics = focusTopics(s.memory, bankOf(s.finished), today);
  const reduced = useReducedMotionPref();
  const [chosen, setChosen] = useState<string | null>(null);
  /** The level whose section is drawn: the chosen one, and while closing still the one just left. */
  const [section, setSection] = useState<string | null>(null);
  const page = useRef<ComponentRef<typeof ScrollView>>(null);

  // one value drives the whole slide: 0 closed, 1 open
  const open = useSharedValue(0);
  const streakH = useSharedValue(0);
  const isOpen = chosen !== null;
  useEffect(() => {
    open.set(reduced ? (isOpen ? 1 : 0) : withTiming(isOpen ? 1 : 0, { duration: SLIDE_MS, easing: Easing.inOut(Easing.cubic) }));
    if (isOpen) return;
    const t = setTimeout(() => setSection(null), reduced ? 0 : SLIDE_MS);
    return () => clearTimeout(t);
  }, [isOpen, reduced, open]);
  const choose = (levelId: string | null) => {
    if (levelId && !chosen) page.current?.scrollTo({ y: 0, animated: !reduced });
    if (levelId) setSection(levelId);
    setChosen(levelId);
  };
  // the streak folds away upwards and takes one gap with it, so everything under it glides up
  const fold = useAnimatedStyle(() => {
    const k = open.get();
    return streakH.get() === 0 ? {} : { height: streakH.get() * (1 - k), marginBottom: -GAP * k, opacity: Math.max(0, 1 - k * 1.5) };
  });
  const lifted = useAnimatedStyle(() => ({ transform: [{ translateY: -streakH.get() * open.get() * 0.35 }] }));
  const rising = useAnimatedStyle(() => ({ opacity: Math.min(1, open.get() * 2), transform: [{ translateY: (1 - open.get()) * 14 }] }));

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
            <Animated.View style={[styles.fold, fold]} pointerEvents={isOpen ? 'none' : 'auto'} aria-hidden={isOpen}>
              <Animated.View style={lifted} onLayout={(e) => e.nativeEvent.layout.height > 0 && streakH.set(e.nativeEvent.layout.height)}>
                <StreakWidget streak={s.streak} today={today} />
              </Animated.View>
            </Animated.View>
            <LevelColumns finished={s.finished} examDays={s.profile.exam ? daysToExam(s.profile.exam, now) : null} chosen={chosen} open={open} onChoose={choose} />
            {section && (
              <Animated.View style={rising} aria-hidden={!isOpen} importantForAccessibility={isOpen ? 'auto' : 'no-hide-descendants'} pointerEvents={isOpen ? 'auto' : 'none'}>
                <LevelSection levelId={section} state={s} today={today} />
              </Animated.View>
            )}
            {/* one thing at a time: while a level is open, the topics step aside */}
            {topics.length > 0 && !section && <WorthALook topics={topics} />}
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingBottom: 24 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: GAP },
  fold: { overflow: 'hidden' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36 },
  gear: { width: touch, height: touch, borderRadius: touch / 2, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
