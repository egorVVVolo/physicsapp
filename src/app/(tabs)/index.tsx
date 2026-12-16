// The app guide is independent of study data and the optional experiment.
import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lessonStartHref } from '@/content/lesson-routes';
import { AppGuide, GuideLink, useAppGuide } from '@/home/AppGuide';
import type { FlightPrediction } from '@/session/first-flight';
import { FirstFlight } from '@/home/FirstFlight';
import { useFirstFlight } from '@/home/useFirstFlight';
import { NextLesson } from '@/home/NextLesson';
import { Greeting } from '@/home/parts';
import { homePlan } from '@/home/plan';
import { CONTENT_MAX } from '@/lesson/Frame';
import { MomentumSheet } from '@/map/Momentum';
import { useSkipLaunch } from '@/map/Launch';
import { FRESH_COURSE_ID, freshOffer } from '@/practice/fresh-bank';
import { useFreshOverview } from '@/practice/useFreshOverview';
import { hasMixedReview } from '@/practice/practice-landing';
import { readyRefs } from '@/session/progress';
import { useCourseState } from '@/session/useCourseState';
import { useTheme } from '@/theme/ThemeContext';
import { useLeafSize } from '@/ui/Folio';
import { useStudyClock } from '@/ui/useStudyClock';
import { ProgressReadError } from '@/ui/ProgressReadError';

export default function Home() {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const { short } = useLeafSize();
  const { width, height, fontScale } = useWindowDimensions();
  const wide = width >= 980 && height >= 560 && fontScale <= 1.15;
  // Leave the short stack to the next action and its replayable guide.
  const paddingBottom = short ? 10 : wide ? 26 : 40;
  const [ready, setReady] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const launching = useRef(false);
  const onProgressError = useCallback(() => setUnavailable(true), []);
  const onRead = useCallback((next: boolean) => {
    setReady(next);
    if (next) {
      launching.current = false;
      setUnavailable(false);
    }
  }, []);
  const state = useCourseState(onRead, { onProgressError, attempt, batchLessons: true });
  const refreshHome = useCallback(() => {
    setReady(false);
    setUnavailable(false);
    setAttempt(n => n + 1);
  }, []);
  const guide = useAppGuide();
  const [replay, setReplay] = useState<FlightPrediction | null>(null);
  const flight = useFirstFlight(attempt, refreshHome);
  const now = useStudyClock();
  const [momentum, setMomentum] = useState(false);
  const plan = homePlan(state);
  const complete = ready && plan.kind === 'complete';
  const { snapshot, refresh } = useFreshOverview(complete);

  const first = plan.kind === 'lesson' && plan.lessonId === readyRefs[0].r.id
    && !state.finished.size && !Object.keys(state.saved).length
    && !state.profile.onboarded && !state.profile.exam && !state.streak.days.length
    && !Object.values(state.lastRuns).some(Boolean);
  useSkipLaunch(guide.page === 'menu' || guide.page === 'sample');

  // A cached snapshot may belong to the screen before the last lesson. Neither
  // "Start" nor "Course complete" should be actionable until this focus read.
  if (!ready && unavailable) return <ProgressReadError onRetry={refreshHome} />;
  if (!ready || !state.loaded || !guide.page || (first && flight.state === undefined)) return <View style={{ flex: 1, backgroundColor: p.page }} />;
  if (complete && snapshot.kind === 'loading') return <View style={{ flex: 1, backgroundColor: p.page }} />;
  if (complete && snapshot.kind === 'error') return <ProgressReadError onRetry={refresh} />;
  function start(lessonId: string) {
    // Home can still receive a second tap before Router hides this copy.
    if (launching.current) return;
    launching.current = true;
    router.push(lessonStartHref(lessonId, 'home'));
  }
  const freshFlight = first && flight.state !== undefined && flight.state !== 'done';
  if (guide.page === 'menu') {
    return <AppGuide resume={freshFlight && !!flight.state} onSkip={guide.close}
      onSample={() => { setReplay(null); guide.sample(); }} />;
  }
  if (guide.page === 'sample') {
    const leave = () => {
      guide.close();
      if (freshFlight) flight.leave();
    };
    // A replay on a returning device is strictly local to this screen.
    // In particular, it can never replace a real draft with lesson one.
    return <FirstFlight prediction={freshFlight ? flight.state as FlightPrediction | null : replay}
      onPredict={freshFlight ? flight.predict : setReplay} onSkip={leave}
      onStart={freshFlight ? () => { guide.close(); flight.leave(() => start(readyRefs[0].r.id)); } : undefined} />;
  }
  const practiceAvailable = complete && snapshot.kind === 'ready'
    && (!!snapshot.fresh.active || !!freshOffer({ courseId: FRESH_COURSE_ID,
      registeredFinished: snapshot.registeredFinished, seenFamilyIds: snapshot.fresh.seenFamilyIds })
      || hasMixedReview(snapshot.registeredFinished));
  const guideLink = <GuideLink wide={wide} onPress={guide.show} />;
  return (
    <View style={{ flex: 1, backgroundColor: p.page }}>
      <ScrollView
        bounces={false}
        alwaysBounceVertical={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + (short ? 12 : 20), paddingBottom }]}
      >
        <View style={[styles.column, wide && styles.wide]}>
          <Greeting now={now} streak={state.streak} onMomentum={() => setMomentum(true)} />
          {plan.kind === 'lesson' ? (
            <NextLesson
              wide={wide}
              desktopGuide={guideLink}
              lessonId={plan.lessonId}
              saved={state.saved[plan.lessonId]}
              onStart={() => start(plan.lessonId)}
            />
          ) : (
            <NextLesson
              wide={wide}
              desktopGuide={guideLink}
              lessonId={undefined}
              practiceAvailable={practiceAvailable}
              onStart={() => router.navigate(practiceAvailable ? '/revise' : '/learn?level=motion')}
            />
          )}
          {!wide && guideLink}
        </View>
      </ScrollView>
      {momentum && <MomentumSheet streak={state.streak} now={now} onClose={() => setMomentum(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  column: { flexGrow: 1, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 10 },
  wide: { maxWidth: 880, gap: 14 },
});
