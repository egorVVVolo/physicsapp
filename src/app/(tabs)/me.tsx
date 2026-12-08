// The course sculpture becomes the level picker for the focused section below it.
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { uiIcon } from '@/art/uiIcons';
import { course } from '@/content/course';
import { CONTENT_MAX } from '@/lesson/Frame';
import { LevelColumns } from '@/me/LevelColumns';
import { LevelSection } from '@/me/LevelSection';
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
import { useReducedMotionPref } from '@/ui/motion';

const OPEN_MS = 370;
const CLOSE_MS = 280;

export default function Me() {
  const { palette: p } = useTheme(),
    insets = useSafeAreaInsets();
  const s = useCourseState(),
    now = new Date(),
    today = dayKey(now);
  const topics = focusTopics(s.memory, bankOf(s.finished), today);
  const open = useSharedValue(0);
  const { short } = useLeafSize();
  const reduced = useReducedMotionPref();
  const [chosen, setChosen] = useState<string | null>(null);
  const [rendered, setRendered] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const isOpen = chosen !== null;
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const streakHeight = useSharedValue(0);
  const choose = useCallback((level: string | null) => {
    if (level && !isOpen) scroll.current?.scrollTo({ y: 0, animated: false });
    if (level) setRendered(level);
    setChosen(level);
  }, [isOpen]);
  useEffect(() => {
    setReady(reduced && isOpen);
    open.set(reduced ? (isOpen ? 1 : 0) : withTiming(isOpen ? 1 : 0,
      { duration: isOpen ? OPEN_MS : CLOSE_MS, easing: isOpen ? Easing.out(Easing.cubic) : Easing.inOut(Easing.cubic) }));
    if (reduced) { if (!isOpen) setRendered(null); return; }
    const timer = setTimeout(() => isOpen ? setReady(true) : setRendered(null), isOpen ? OPEN_MS : CLOSE_MS);
    return () => clearTimeout(timer);
  }, [open, reduced, isOpen]);
  useFocusEffect(useCallback(() => {
    if (!isOpen) return;
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented) choose(null); };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { choose(null); return true; });
    return () => sub.remove();
  }, [choose, isOpen]));
  const fold = useAnimatedStyle(() => {
    const k = open.get();
    return {height:streakHeight.get() > 0 ? (streakHeight.get()+12)*(1-k) : undefined, opacity:1-k};
  });
  const sectionEntry = useAnimatedStyle(() => {
    const amount = Math.max(0,(open.get()-.55)/.45);
    return {opacity:amount, transform:[{translateY: (1-amount)*8}]};
  });
  return (
    <ScrollView
      ref={scroll}
      bounces={false}
      alwaysBounceVertical={false}
      style={{ backgroundColor: p.page }}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}
    >
      <View style={styles.column}>
        <View style={styles.header}>
          {isOpen && <Pressable accessibilityRole="button" accessibilityLabel="Close level" onPress={() => choose(null)} style={styles.back}>
            <Art xml={uiIcon('back')} width={22} color={p.ink} />
          </Pressable>}
          <Text accessibilityRole="header" style={[styles.title, isOpen && styles.levelTitle, { color: p.ink }]}>
            {course.levels.find(level => level.id === chosen)?.title ?? 'Me'}
          </Text>
          <View style={[styles.actions, isOpen && styles.hide]} aria-hidden={isOpen}>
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
            {!short && <Animated.View style={[styles.fold, fold]} pointerEvents={isOpen ? 'none' : 'auto'}
              accessibilityElementsHidden={isOpen} importantForAccessibility={isOpen ? 'no-hide-descendants' : 'auto'} aria-hidden={isOpen}>
              <View style={styles.streak} onLayout={e => { if (e.nativeEvent.layout.height > 0) streakHeight.set(e.nativeEvent.layout.height); }}>
                <StreakWidget streak={s.streak} today={today} />
              </View>
            </Animated.View>}
            <LevelColumns
              finished={s.finished}
              examDays={s.profile.exam ? daysToExam(s.profile.exam, now) : null}
              chosen={chosen}
              open={open}
              onChoose={choose}
            />
            {rendered && <Animated.View style={[styles.section, sectionEntry]} pointerEvents={isOpen && ready ? 'auto' : 'none'}
              aria-hidden={!isOpen || !ready} accessibilityElementsHidden={!isOpen || !ready}
              importantForAccessibility={isOpen && ready ? 'auto' : 'no-hide-descendants'}>
              <LevelSection key={rendered} levelId={rendered} section="focus" embedded state={s} today={today} />
            </Animated.View>}
            {!short && !rendered && topics.length > 0 && (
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
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  header: { minHeight:44, flexDirection:'row', alignItems:'center', gap:6, marginBottom:12 },
  fold:{overflow:'hidden'},
  streak:{marginBottom:12, flexShrink:0},
  section:{gap:8, paddingTop:7},
  back:{width:44,minHeight:44,marginLeft:-10,alignItems:'center',justifyContent:'center'},
  hide:{display:'none'},
  title: { fontFamily: font.display, fontSize: 30, lineHeight: 36 },
  levelTitle: {fontSize:24,lineHeight:29,flex:1},
  actions: { marginLeft:'auto', flexDirection: 'row', alignItems: 'center', gap: 12 },
  activity: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 },
  gear: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
