// Home always leads straight to one lesson. Questions due for review live in Practice.
import { useCallback, useState } from 'react';
import { AppState, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lessons } from '@/content/lessons';
import { NextLesson } from '@/home/NextLesson';
import { Greeting } from '@/home/parts';
import { homePlan, nextClockChange } from '@/home/plan';
import { CONTENT_MAX } from '@/lesson/Frame';
import { MomentumSheet } from '@/map/Momentum';
import { FRESH_COURSE_ID, freshOffer } from '@/practice/fresh-bank';
import { useFreshOverview } from '@/practice/useFreshOverview';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { useLeafSize } from '@/ui/Folio';
import { ProgressReadError } from '@/ui/ProgressReadError';

/** Refresh even if the tab stays open across midnight or the phone sleeps. */
function useHomeClock() {
  const [now, setNow] = useState(() => new Date());
  useFocusEffect(useCallback(() => {
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      clearTimeout(timer);
      const date = new Date();
      setNow(date);
      timer = setTimeout(refresh, nextClockChange(date) - date.getTime());
    };
    refresh();
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      clearTimeout(timer);
      sub.remove();
    };
  }, []));
  return now;
}

function openLesson(id: string) {
  // Motion already opens directly. On older lessons Home replaces the cover.
  if (lessons[id].edition === 'motion') router.push(`/lesson/${id}`);
  else router.push({ pathname: '/lesson/[id]', params: { id, from: 'home' } });
}

export default function Home() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const { short } = useLeafSize();
  const { width } = useWindowDimensions();
  // Keep the action in reach even without the former review row. Wide phones
  // had a shorter row; leave a little less room below the button there.
  const paddingBottom = short ? 36 : width >= 414 ? 112 : 128;
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const onProgressError = useCallback(() => setUnavailable(true), []);
  const onRead = useCallback((next: boolean) => {
    setReady(next);
    if (next) setUnavailable(false);
  }, []);
  const state = useCourseState(onRead, { onProgressError, attempt });
  const now = useHomeClock();
  const [momentum, setMomentum] = useState(false);
  const plan = homePlan(state);
  const complete = ready && plan.kind === 'complete';
  const { snapshot, refresh } = useFreshOverview(complete);

  // A cached snapshot may belong to the screen before the last lesson. Neither
  // "Start" nor "Course complete" should be actionable until this focus read.
  if (!ready && unavailable) {
    return <ProgressReadError onRetry={() => {
      setUnavailable(false);
      setAttempt(n => n + 1);
    }} />;
  }
  if (!ready || !state.loaded) return <View style={{ flex: 1, backgroundColor: p.page }} />;
  if (complete && snapshot.kind === 'loading') return <View style={{ flex: 1, backgroundColor: p.page }} />;
  if (complete && snapshot.kind === 'error') return <ProgressReadError onRetry={refresh} />;
  const practiceAvailable = complete && snapshot.kind === 'ready'
    && (!!snapshot.fresh.active || !!freshOffer({ courseId: FRESH_COURSE_ID,
      registeredFinished: snapshot.registeredFinished, seenFamilyIds: snapshot.fresh.seenFamilyIds }));
  return (
    <View style={{ flex: 1, backgroundColor: p.page }}>
      <ScrollView
        bounces={false}
        alwaysBounceVertical={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + (short ? 12 : 20), paddingBottom }]}
      >
        <View style={styles.column}>
          <Greeting now={now} streak={state.streak} onMomentum={() => setMomentum(true)} />
          {plan.kind === 'lesson' ? (
            <NextLesson
              lessonId={plan.lessonId}
              saved={state.saved[plan.lessonId]}
              onStart={() => openLesson(plan.lessonId)}
            />
          ) : (
            <NextLesson
              lessonId={undefined}
              practiceAvailable={practiceAvailable}
              onStart={() => router.navigate(practiceAvailable ? '/revise' : '/learn?level=motion')}
            />
          )}
        </View>
      </ScrollView>
      {momentum && <MomentumSheet streak={state.streak} now={now} onClose={() => setMomentum(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  column: { flexGrow: 1, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 10 },
});
