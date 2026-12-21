// The app guide is independent of study data and the optional experiment.
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { lessonStartHref } from '@/content/lesson-routes';
import { DailyLabLink, useDailyLink } from '@/home/DailyLabLink';
import { GuideLink } from '@/home/GuideLink';
import { useTour } from '@/home/TourContext';
import { TourWelcome } from '@/home/TourWelcome';
import type { FlightPrediction } from '@/session/first-flight';
import { FirstFlight } from '@/home/FirstFlight';
import { useFirstFlight } from '@/home/useFirstFlight';
import { NextLesson } from '@/home/NextLesson';
import { goToWork, ResumeList, ResumeShelf, type Work } from '@/home/ResumeShelf';
import { useResumeWork } from '@/home/useResumeWork';
import { Greeting } from '@/home/parts';
import { homePlan } from '@/home/plan';
import { CONTENT_MAX } from '@/lesson/Frame';
import { MomentumSheet } from '@/map/Momentum';
import { useSkipLaunch } from '@/map/Launch';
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
  const tour = useTour();
  const [invitation, setInvitation] = useState(false);
  const [demo, setDemo] = useState(false);
  const [replay, setReplay] = useState<FlightPrediction | null>(null);
  const flight = useFirstFlight(attempt, refreshHome);
  const now = useStudyClock();
  const [momentum, setMomentum] = useState(false);
  const [showWork, setShowWork] = useState(false);
  const keyboardList = useRef(false);
  const workAnchor = useRef<ComponentRef<typeof Pressable>>(null);
  const [guideHeight, setGuideHeight] = useState(0);
  const plan = homePlan(state);
  const { works: resume, settled, offerDaily } = useResumeWork(state, ready, plan.kind === 'lesson' ? plan.lessonId : undefined, attempt);
  const primary = useRef<ComponentRef<typeof Pressable>>(null);
  const daily = useDailyLink(settled, primary);
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web') return;
    // Another tab can create a draft while this Home is open. Refresh the
    // existing strict course read and both optional reads; never create work.
    const changed = (event: StorageEvent) => {
      if (event.key === null || /^(progress|finished|runs)\//.test(event.key)) refreshHome();
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, [refreshHome]));
  const showList = showWork && resume.length > 1;
  useEffect(() => {
    if (showWork && ready && resume.length < 2) setShowWork(false);
  }, [showWork, ready, resume.length]);
  const closeWork = useCallback((restore = false) => {
    setShowWork(false);
    if (Platform.OS === 'web' && (restore || document.activeElement?.matches(':focus-visible'))) {
      requestAnimationFrame(() => {
        if (workAnchor.current instanceof HTMLElement) workAnchor.current.focus({ preventScroll: true });
      });
    }
  }, []);
  useFocusEffect(useCallback(() => () => { setShowWork(false); }, []));
  useFocusEffect(useCallback(() => {
    if (!showList) return;
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.repeat || event.isComposing) return;
        event.preventDefault();
        closeWork(true);
      };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { closeWork(); return true; });
    return () => sub.remove();
  }, [closeWork, showList]));

  const first = plan.kind === 'lesson' && plan.lessonId === readyRefs[0].r.id
    && !state.finished.size && !Object.keys(state.saved).length
    && !state.profile.onboarded && !state.profile.exam && !state.streak.days.length
    && !Object.values(state.lastRuns).some(Boolean);
  const showWelcome = !demo && (invitation || (!!tour.offer && first && flight.state === null && resume.length === 0));
  // Choosing another tab is as deliberate as Skip. Only consume an offer
  // actually presented on Home, never one hidden behind a draft or deep link.
  const path = usePathname();
  const offeredHere = useRef(false);
  useEffect(() => {
    if (path === '/') {
      offeredHere.current = showWelcome && ready && state.loaded && !unavailable;
    } else if (offeredHere.current) {
      offeredHere.current = false;
      if (tour.offer && !tour.step) tour.skip();
    }
  }, [path, ready, showWelcome, state.loaded, unavailable, tour.offer, tour.skip, tour.step]);
  const closeInvite = useCallback(() => { setInvitation(false); tour.skip(); }, [tour.skip]);
  useSkipLaunch(showWelcome || demo || showList || !!tour.step);
  useFocusEffect(useCallback(() => () => { setInvitation(false); setDemo(false); }, []));
  useFocusEffect(useCallback(() => {
    if (!showWelcome || tour.step) return;
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.repeat || event.isComposing) return;
        event.preventDefault();
        closeInvite();
      };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { closeInvite(); return true; });
    return () => sub.remove();
  }, [closeInvite, showWelcome, tour.step]));

  // A cached snapshot may belong to the screen before the last lesson. Neither
  // "Start" nor "Course complete" should be actionable until this focus read.
  if (!ready && unavailable) return <ProgressReadError onRetry={refreshHome} />;
  if (!ready || !state.loaded || (first && (flight.state === undefined || tour.offer === undefined))) return <View style={{ flex: 1, backgroundColor: p.page }} />;
  function start(lessonId: string) {
    // Home can still receive a second tap before Router hides this copy.
    if (launching.current) return;
    launching.current = true;
    router.push(lessonStartHref(lessonId, 'home'));
  }
  const freshFlight = first && flight.state !== undefined && flight.state !== 'done';
  if (tour.step) return <View style={{ flex: 1, backgroundColor: p.page }} />;
  if (showWelcome) return <TourWelcome onSkip={closeInvite} onStart={tour.begin}
    onExperiment={invitation ? () => { closeInvite(); setReplay(null); setDemo(true); } : undefined} />;
  if (demo) {
    const leave = () => {
      setDemo(false);
      if (freshFlight) flight.leave();
    };
    // A replay on a returning device is strictly local to this screen.
    // In particular, it can never replace a real draft with lesson one.
    return <FirstFlight prediction={freshFlight ? flight.state as FlightPrediction | null : replay}
      onPredict={freshFlight ? flight.predict : setReplay} onSkip={leave}
      onStart={freshFlight ? () => { setDemo(false); flight.leave(() => start(readyRefs[0].r.id)); } : undefined} />;
  }
  function openWork(work: Work) {
    if (launching.current) return;
    launching.current = true;
    setShowWork(false);
    goToWork(work);
  }
  if (showList) return <ResumeList works={resume} onClose={() => closeWork(keyboardList.current)}
    onOpen={openWork} restoreFocus={keyboardList.current} />;

  const tightWork = resume.length > 0 && width < 370 && height < 690 && Math.max(fontScale, guideHeight / 23) > 1.25;
  const guideLink = <GuideLink wide={wide} announced={tour.offer} onPress={() => setInvitation(true)}
    onTextHeight={setGuideHeight} compact={tightWork} />;
  const tools = <ResumeShelf works={resume} guide={offerDaily ? <View style={[styles.optional, wide && styles.optionalWide]}>
      <DailyLabLink entry={daily} wide={wide} />{guideLink}
    </View> : guideLink} wide={wide} anchor={workAnchor} compact={tightWork}
    onOpen={openWork} onChoose={() => {
      keyboardList.current = Platform.OS === 'web' && !!document.activeElement?.matches(':focus-visible');
      setShowWork(true);
    }} />;
  return (
    <View style={{ flex: 1, backgroundColor: p.page }}>
      <ScrollView
        bounces={false}
        alwaysBounceVertical={false}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + (short ? 12 : 20), paddingBottom }]}
      >
        <View style={[styles.column, wide && styles.wide]}>
          <Greeting now={now} quiet={tightWork} streak={state.streak} onMomentum={() => setMomentum(true)} />
          {plan.kind === 'lesson' ? (
            <NextLesson
              wide={wide} primary={primary}
              desktopGuide={tools}
              lessonId={plan.lessonId}
              saved={state.saved[plan.lessonId]}
              onStart={() => start(plan.lessonId)}
            />
          ) : (
            // Practice has a diagnostic and past work even when no new set is available.
            <NextLesson
              wide={wide} primary={primary}
              desktopGuide={tools}
              lessonId={undefined}
              practiceAvailable
              onStart={() => router.navigate('/revise')}
            />
          )}
          {!wide && tools}
        </View>
      </ScrollView>
      {momentum && <MomentumSheet streak={state.streak} now={now} onClose={() => setMomentum(false)} />}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingHorizontal: 20 },
  optional: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', columnGap: 18 },
  optionalWide: { justifyContent: 'flex-start' },
  column: { flexGrow: 1, width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', gap: 10 },
  wide: { maxWidth: 880, gap: 14 },
});
