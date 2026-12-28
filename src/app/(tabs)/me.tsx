// One Me screen: the same six keys move up when a topic opens; course marks remain read-only.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, findNodeHandle, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { ComponentRef } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, runOnJS, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { isNewLearner } from '@/home/tour-entry';
import { readyRefs } from '@/session/progress';
import { useTour } from '@/home/TourContext';
import { TourSpotlight } from '@/home/TourSpotlight';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { MomentumChip, MomentumSheet } from '@/map/Momentum';
import { courseEvidence, latestMarkedResult } from '@/me/lessonEvidence';
import { LessonResults, activeMeElement, backInResults, overviewResults, type ResultsView } from '@/me/LessonResults';
import { LevelColumns } from '@/me/LevelColumns';
import { DesktopMe } from '@/me/DesktopMe';
import { practiceSignal } from '@/me/practiceSignal';
import { resultAction, type ResultAction } from '@/me/resultAction';
import { freshSkillForLesson, freshSkillForQuestion } from '@/practice/fresh-bank';
import { useFreshOverview } from '@/practice/useFreshOverview';
import { examTarget } from '@/session/exam';
import { useCourseState } from '@/session/useCourseState';
import { secondLookStore } from '@/session/storage';
import { webRouteMatches } from '@/session/web-route';
import { useStudyClock } from '@/ui/useStudyClock';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { useDesktopAnswer } from '@/ui/desktop-answer';
import { feedback } from '@/ui/feedback';
import { ProgressReadError } from '@/ui/ProgressReadError';
import { useReducedMotionPref } from '@/ui/motion';

const OPEN_MS = 365;
const CLOSE_MS = 270;

export default function Me() {
  const now = useStudyClock();
  const tour = useTour();
  const guided = tour.step === 'me';
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions();
  const { level: legacyLevel, mode: legacyMode } = useLocalSearchParams<{ level?: string; mode?: string }>();
  const [readError, setReadError] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [readAttempt, setReadAttempt] = useState(0);
  const onReadFailure = useCallback(() => { setReadError(true); setRetrying(false); }, []);
  const launching = useRef(false);
  const [profileReady, setProfileReady] = useState(false);
  const onRead = useCallback((ready: boolean) => {
    setProfileReady(ready);
    if (ready) { launching.current = false; setReadError(false); setRetrying(false); }
  }, []);
  const readyState = useCourseState(onRead, { onProgressError: onReadFailure, attempt: readAttempt, strictRuns: true });
  const evidence = useMemo(() => readError || retrying ? null : courseEvidence(readyState), [readError, readyState, retrying]);
  const recent = !guided && profileReady && evidence ? latestMarkedResult(evidence.levels, readyState.lastRuns) : null;
  const reduced = useReducedMotionPref();
  // Me's recommendations are only a preview, not a reason to repair a
  // pending Practice credit when the learner merely visits during the tour.
  const fresh = useFreshOverview(true, true).snapshot;
  const [retiredChecks, setRetiredChecks] = useState<Awaited<ReturnType<typeof secondLookStore.loadRecommendations>> | null>();
  useFocusEffect(useCallback(() => {
    let live = true;
    setRetiredChecks(undefined);
    // Refresh on return from a transfer. Until the receipt is known, do not
    // relaunch a task the learner might just have finished.
    secondLookStore.loadRecommendations().then(records => { if (live) setRetiredChecks(records); },
      () => { if (live) setRetiredChecks(null); });
    return () => { live = false; setRetiredChecks(undefined); };
  }, [readAttempt]));
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  const [overviewOverflow, setOverviewOverflow] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const tourEntry = useRef<{ picked: string | null; view: ResultsView } | null>(null);
  const [rendered, setRendered] = useState<string | null>(null);
  const [view, setView] = useState<ResultsView>(overviewResults);
  const [streak, setStreak] = useState(false);
  const [interactable, setInteractable] = useState(false);
  const [courseHeight, setCourseHeight] = useState(0);
  const open = useSharedValue(0);
  const swap = useSharedValue(1);
  const closeFocus = useRef<string | null>(null);
  const recentPath = useRef<'opening' | 'open' | null>(null);
  const intendedOpen = useRef(false);
  const didAnimate = useRef(false);
  const backRef = useRef<ComponentRef<typeof Pressable>>(null);
  const labelNodes = useRef(new Map<string, ComponentRef<typeof Pressable>>());
  const rememberLabel = useCallback((id: string, node: ComponentRef<typeof Pressable> | null) => {
    if (node) labelNodes.current.set(id, node); else labelNodes.current.delete(id);
  }, []);
  const firstViewRef = useRef('');
  const webTrail = useRef({ hashes: [] as string[], at: -1 });
  const webEntry = useRef<string | null>(null);
  const desktopBackPending = useRef(false);
  const visible = picked !== null;
  const desktop = hydrated && Platform.OS === 'web' && width >= 880;
  const scrollAllowed = hydrated && (fontScale > 1.24 || (height > 0 && height < 530) || overviewOverflow);
  const compact = width < 360 || height < 660;

  const onMotionEnd = useCallback((next: boolean) => {
    if (intendedOpen.current !== next) return;
    setInteractable(next);
    if (!next) {
      setRendered(null);
      const id = closeFocus.current;
      if (id && Platform.OS === 'web') {
        // Reduced motion still needs a layout pass after the collapsed panel
        // changes height. Scroll the actual fallback, not the inner clip.
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (intendedOpen.current) return;
          const trigger = activeMeElement(id === 'me-recent-result' ? id : 'me-topic-label-' + id);
          const overflow = trigger?.closest<HTMLElement>('[data-testid="me-overflow-scroll"]');
          if (trigger && overflow) {
            const key = trigger.getBoundingClientRect(), viewport = overflow.getBoundingClientRect();
            const top = key.top < viewport.top ? key.top - viewport.top
              : key.bottom > viewport.bottom ? key.bottom - viewport.bottom : 0;
            if (top) overflow.scrollTop += top;
          }
          trigger?.focus({ preventScroll: true });
        }));
      } else if (id) {
        const node = labelNodes.current.get(id);
        const tag = node ? findNodeHandle(node) : null;
        if (tag != null) AccessibilityInfo.setAccessibilityFocus(tag);
      }
      closeFocus.current = null;
    }
  }, []);
  useEffect(() => {
    if (!didAnimate.current && !visible) return;
    didAnimate.current = true;
    if (reduced || desktop) {
      open.set(visible ? 1 : 0);
      onMotionEnd(visible);
      return;
    }
    open.set(withTiming(visible ? 1 : 0, {
      duration: visible ? OPEN_MS : CLOSE_MS,
      easing: visible ? Easing.out(Easing.cubic) : Easing.inOut(Easing.cubic),
    }, finished => { if (finished) runOnJS(onMotionEnd)(visible); }));
  }, [visible, open, onMotionEnd, reduced, desktop]);

  const choose = useCallback((id: string | null) => {
    intendedOpen.current = id !== null;
    if (id === null) {
      closeFocus.current = recentPath.current ? 'me-recent-result' : picked;
      recentPath.current = null;
      setInteractable(false);
    } else {
      if (recentPath.current !== 'opening') recentPath.current = null;
      setRendered(id);
      // Switching in the compact row must not replay the tray's flight.
      if (picked && picked !== id) {
        setInteractable(true);
        if (!reduced) { swap.set(.55); swap.set(withTiming(1, { duration: 135 })); }
      }
    }
    setPicked(id);
    setView(overviewResults);
  }, [picked, reduced, swap]);

  useEffect(() => {
    if (guided) tourEntry.current ??= { picked, view };
    else if (tourEntry.current) {
      const prior = tourEntry.current;
      tourEntry.current = null;
      if (picked !== prior.picked) choose(prior.picked);
      if (view !== prior.view) setView(prior.view);
    }
  }, [guided, picked, view, choose]);

  const writeWebView = (levelId: string | null, next: ResultsView, add: boolean, backwards = false): boolean => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
    const hash = meHash(levelId, next);
    const prev = window.location.hash;
    if (prev === hash) return false;
    const trail = webTrail.current;
    const current = window.history.state;
    if (backwards && trail.at >= 1 && trail.hashes[trail.at] === prev && trail.hashes[trail.at - 1] === hash
      && (!desktop || typeof current?.id === 'string')) {
      // The desktop keys remain live beside the sheet. Do not return focus
      // to them before the browser actually closes this entry; a fast next
      // selection would otherwise land on the wrong side of history.back().
      if (desktop) desktopBackPending.current = true;
      window.history.back();
      return desktop;
    }
    const url = window.location.pathname + window.location.search + hash;
    if (typeof current?.id === 'string') webEntry.current = current.id;
    if (add) {
      if (trail.hashes[trail.at] !== prev) { trail.hashes = [prev]; trail.at = 0; }
      trail.hashes.splice(trail.at + 1, Infinity, hash);
      trail.at++;
      window.history.pushState({ ...current, meView: true }, '', url);
    } else {
      if (trail.hashes[trail.at] === prev) trail.hashes[trail.at] = hash;
      window.history.replaceState({ ...current, meView: true }, '', url);
    }
    return false;
  };
  // A legacy link chooses the first view only. Once the learner closes it,
  // reloading the overview must not reopen that level or the streak sheet.
  const clearLegacy = () => {
    if (legacyMode || legacyLevel) router.setParams({ mode: undefined, level: undefined });
  };
  const closeStreak = () => {
    setStreak(false);
    if (legacyMode === 'week') clearLegacy();
  };
  const pick = (id: string | null) => {
    if (desktopBackPending.current) return;
    if (guided) return choose(id);
    const waiting = writeWebView(id, overviewResults, !!id && !picked, !id && (!desktop || !legacyMode && !legacyLevel));
    if (!id) clearLegacy();
    if (!waiting) choose(id);
  };
  const moveView = (next: ResultsView) => {
    if (desktopBackPending.current) return;
    if (!guided) writeWebView(picked, next, next.kind !== view.kind);
    setView(next);
  };
  const showRecent = () => {
    if (!recent || picked || desktopBackPending.current) return;
    const next: ResultsView = { kind: 'detail', lessonId: recent.lessonId, returnTo: 'summary' };
    writeWebView(recent.levelId, next, true);
    recentPath.current = 'opening';
    choose(recent.levelId);
    setView(next);
    feedback.pick();
  };
  const back = () => {
    if (!picked || desktopBackPending.current) return;
    if (recentPath.current && view.kind === 'detail') { pick(null); return; }
    const previous = backInResults(view);
    if (previous) {
      if (guided || !writeWebView(picked, previous, false, true)) setView(previous);
    }
    else pick(null);
  };

  useFocusEffect(useCallback(() => {
    if (!visible || streak) return; // Modal handles its own Back and Escape.
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) { event.preventDefault(); back(); }
      };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back, streak, visible]));

  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'web' || !evidence) return;
    const sync = (event?: Event) => {
      if (!webRouteMatches(window.location.pathname, '/me')) return;
      const hash = window.location.hash;
      // Expo can strip the fragment when a stacked lesson or practice set
      // closes. Only an actual history event should dismiss the open results.
      if (!hash.startsWith('#me=') && (!event || !webTrail.current.hashes.length)) return;
      const target = readMeHash(hash, evidence.levels);
      const at = webTrail.current.hashes.lastIndexOf(hash);
      if (at >= 0) webTrail.current.at = at;
      if (target.id !== picked) choose(target.id);
      if (meHash(target.id, target.view) !== meHash(picked, view)) setView(target.view);
    };
    // Focus can return while the URL still belongs to the stacked route.
    // Let Expo consume its pending history.go before handling local Back.
    let returning = !webRouteMatches(window.location.pathname, '/me');
    const pop = (event: PopStateEvent) => {
      const id = event.state?.id;
      if (returning) {
        returning = false;
        // Expo rewrites the returned entry to /me. Keep its new state and
        // restore only our fragment, so Back from a detail finds its summary.
        const hash = window.location.hash;
        if (id === webEntry.current && hash.startsWith('#me=')) requestAnimationFrame(() => {
          const entry = window.history.state;
          if (entry?.id === id && intendedOpen.current && webRouteMatches(window.location.pathname, '/me') && !window.location.hash) {
            window.history.replaceState({ ...entry, meView: true }, '', hash);
          }
        });
        return;
      }
      if (!webRouteMatches(window.location.pathname, '/me') || typeof id !== 'string' || id !== webEntry.current) return;
      if (!event.state?.meView && !webTrail.current.hashes.length) return;
      event.stopImmediatePropagation();
      desktopBackPending.current = false;
      sync(event);
    };
    if (typeof window.history.state?.id === 'string' && webRouteMatches(window.location.pathname, '/me')) {
      webEntry.current = window.history.state.id;
    }
    sync();
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', pop, true);
    return () => { window.removeEventListener('hashchange', sync); window.removeEventListener('popstate', pop, true); };
  }, [choose, evidence, picked, view]));

  useEffect(() => {
    if (!evidence || (Platform.OS === 'web' && window.location.hash.startsWith('#me='))) return;
    if (typeof legacyMode !== 'string') { firstViewRef.current = ''; return; }
    const key = legacyMode + '/' + legacyLevel;
    if (firstViewRef.current === key) return;
    firstViewRef.current = key;
    if (legacyMode === 'week') { setStreak(true); return; }
    const match = evidence.levels.find(l => l.id === legacyLevel)
      ?? (legacyMode === 'revisit' ? evidence.levels.find(l =>
        practiceSignal(l, readyState, { skillForQuestion: freshSkillForQuestion, skillForLesson: freshSkillForLesson })) : undefined);
    if (!match) return;
    choose(match.id);
    if (legacyMode === 'all') setView({ kind: 'all', anchorId: match.lessons[0]?.id });
  }, [choose, evidence, legacyLevel, legacyMode, readyState]);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    const frame = requestAnimationFrame(() => {
      if (!active || !backRef.current) return;
      if (Platform.OS === 'web') {
        if (recentPath.current === 'opening') {
          recentPath.current = 'open';
          const heading = activeMeElement('me-attempt-heading');
          if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
          return;
        }
        const card = activeMeElement('me-topic-back');
        if (document.activeElement?.getAttribute('data-testid')?.startsWith('me-topic-label-')) card?.focus({ preventScroll: true });
      } else {
        const tag = findNodeHandle(backRef.current);
        if (tag != null) AccessibilityInfo.setAccessibilityFocus(tag);
      }
    });
    return () => { active = false; cancelAnimationFrame(frame); };
  }, [visible]);

  useEffect(() => {
    if (Platform.OS !== 'web' || desktop || !evidence || visible || typeof ResizeObserver === 'undefined') return;
    const frame = activeMeElement('me-root');
    const body = frame?.querySelector<HTMLElement>('[data-testid="me-overview-body"]');
    const labels = body?.querySelector<HTMLElement>('[data-testid="me-topic-labels"]');
    if (!frame || !body || !labels) return;
    // Browser text-size overrides do not change RN Web's fontScale. Measure the
    // real overview, and keep the no-scroll layout whenever the six labels fit.
    const check = () => {
      // The label panel clips its changing frame during the flight; the actual
      // row bounds are authoritative before its next onLayout event.
      const contentEnd = labels.getBoundingClientRect().bottom - body.getBoundingClientRect().top;
      setOverviewOverflow(Math.max(body.scrollHeight, contentEnd) > frame.clientHeight + 2);
    };
    const observer = new ResizeObserver(check);
    observer.observe(frame);
    observer.observe(body);
    observer.observe(labels);
    check();
    return () => observer.disconnect();
  }, [desktop, evidence, scrollAllowed, visible]);

  const courseFold = useAnimatedStyle(() => {
    const k = open.get();
    return { height: courseHeight > 0 ? courseHeight * Math.max(0, 1-k/.4) : undefined, opacity: Math.max(0, 1-k/.4) };
  });
  const resultEntry = useAnimatedStyle(() => {
    const k = Math.max(0, (open.get() - .55) / .45);
    return { opacity: k * swap.get(), transform: [{ translateY: (1 - k) * 8 }] };
  });

  const current = evidence?.levels.find(l => l.id === (picked ?? rendered));
  const displayed = evidence?.levels.find(l => l.id === picked);
  // A tab may still show the last visit's marks during a read. Never launch
  // a stale practice set, lesson or replay from that cached snapshot.
  const action = !guided && current && evidence && profileReady && retiredChecks && fresh.kind !== 'loading'
    ? resultAction(evidence.levels, current, view, readyState, fresh.kind === 'ready' ? fresh : null, retiredChecks)
    : null;
  const go = () => {
    if (!action || launching.current || !visible || !interactable || desktopBackPending.current) return;
    launching.current = true;
    feedback.pick();
    router.push(action.href);
  };
  const target = examTarget(readyState.profile.exam, now);
  const retryReading = () => {
    setReadError(false); setRetrying(true); setReadAttempt(n => n + 1);
  };
  const toolbar = <View style={styles.actions}>
    {evidence && <MomentumChip streak={readyState.streak} now={now} onPress={() => setStreak(true)} />}
    <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={() => router.push('/settings')} style={styles.gear}>
      <Art xml={uiIcon('settings')} width={23} color={p.ink} />
    </Pressable>
  </View>;
  const targetControl = target && (profileReady ?
    <Pressable accessibilityRole="button" accessibilityHint="Change your Unit 1 exam session"
      disabled={!desktop && visible} tabIndex={!desktop && visible ? -1 : 0}
      onPress={() => router.push({ pathname: '/onboarding/exam', params: { from: 'me' } })}
      style={({ pressed }) => [styles.target, { opacity: pressed ? .6 : 1 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.targetTitle, desktop && styles.desktopLabel, { color: p.forceText }]}>Exam session: {target.name}</Text>
        <Text style={[styles.count, desktop && styles.desktopCue, { color: p.muted }]}>{target.detail}</Text>
      </View>
      <Art xml={uiIcon('forward')} width={17} color={p.forceText} />
    </Pressable> : <View style={styles.target} />);
  const detailTitle = view.kind === 'detail' ? current?.lessons.find(row => row.id === view.lessonId)?.title : undefined;
  const results = current && <LessonResults level={current} view={view} onChange={moveView}
    reboundAction={!!action && typeof action.href !== 'string' && action.href.pathname === '/quick-check' && action.href.params.item === 'rebound'}
    recommendation={action && <Suggestion action={action} onPress={go} detailTitle={detailTitle} />}
    compactRecommendation={action && <Suggestion action={action} onPress={go} compact />} />;
  const canStart = tour.firstVisit && profileReady && !readError && !retrying && isNewLearner(readyState);
  const overview = !desktop && (
    <View testID="me-overview-body" style={[styles.column, { paddingTop: (guided ? 0 : safe.top) + 10 }]}>
      {(!guided || visible) && <View style={styles.header}>
        {visible && <Pressable ref={backRef} testID="me-topic-back" accessibilityRole="button"
          accessibilityLabel={view.kind === 'summary' ? 'Close level' : 'Back to lesson results'} onPress={back} style={styles.back}>
          <Art xml={uiIcon('back')} width={22} color={p.ink} />
        </Pressable>}
        <Text accessibilityRole="header" style={[styles.title, visible && styles.levelTitle, { color: p.ink }]}>
          {displayed?.title ?? 'Me'}
        </Text>
        {visible ? (!compact && displayed && <Text style={[styles.count, { color: p.muted }]}>{displayed.done} of {displayed.total} done</Text>)
          : toolbar}
      </View>}
      {readError && <ProgressReadError onRetry={retryReading} />}
      {!!evidence && <>
        {!guided && <Animated.View style={[styles.fold, courseFold]} aria-hidden={visible}
          accessibilityElementsHidden={visible} importantForAccessibility={visible ? 'no-hide-descendants' : 'auto'}>
          <View onLayout={e => setCourseHeight(e.nativeEvent.layout.height)} style={styles.course}>
            <Text style={[styles.courseTitle, { color: p.ink }]}>Mechanics and Materials</Text>
            <Text style={[styles.count, { color: p.muted }]}>
              Edexcel IAL · Unit 1{!compact && evidence.done > 0 ? ` · ${evidence.done} of ${evidence.total} done` : ''}
            </Text>
            {/* Keep the space, but do not offer the previous month after an edit. */}
            {targetControl || <Text style={[styles.overviewCue, { color: p.muted }]}>Choose a topic to see your lesson results.</Text>}
          </View>
        </Animated.View>}
        <LevelColumns tourMotion={guided} counts={evidence.levels} chosen={picked} open={open} onChoose={pick} onLabelRef={rememberLabel} />
        {!!current && <Animated.View style={[styles.section, resultEntry]} pointerEvents={visible && interactable ? 'auto' : 'none'}
          aria-hidden={!visible || !interactable} accessibilityElementsHidden={!visible || !interactable}
          importantForAccessibility={visible && interactable ? 'auto' : 'no-hide-descendants'}>
          {results}
        </Animated.View>}
      </>}
    </View>
  );
  return (
    <View testID="me-root" style={[styles.root, { backgroundColor: p.page }]}>
      {guided && <TourSpotlight step="me" insetTop onSkip={tour.skip}
        cue={readError || picked ? 'Me' : compact ? 'Open Motion.' : 'Open Motion to find your marks.'}
        next={readError || (picked && interactable) ? {
          label: canStart ? `Start ${readyRefs[0].r.title}` : 'Back to Home',
          onPress: canStart ? tour.startLesson : () => tour.next('me'),
          homeAlternative: canStart,
        } : undefined} />}
      {desktop ? <DesktopMe top={guided ? 0 : safe.top} tourMotion={guided && !picked} evidence={evidence} picked={picked} onPick={pick} titleRef={backRef}
        onBack={back} viewingSummary={view.kind === 'summary'} viewingRecent={!!recentPath.current && view.kind === 'detail'}
        recent={recent} onRecent={showRecent} onLabelRef={rememberLabel}
        toolbar={guided ? null : toolbar} target={guided ? null : targetControl} results={results}
        recovery={readError && <ProgressReadError onRetry={retryReading} />} />
        : scrollAllowed ? <ScrollView testID="me-overflow-scroll" bounces={false} contentContainerStyle={styles.fill}>{overview}</ScrollView> : overview}
      {streak && <MomentumSheet streak={readyState.streak} now={now} onClose={closeStreak} />}
    </View>
  );
}

// Fragment navigation belongs to the single Me screen; it never pushes another
// screen onto the native stack and it preserves the router's own browser entry.
function meHash(id: string | null, view: ResultsView) {
  if (!id) return '';
  const params = new URLSearchParams({ me: id, v: view.kind });
  if (view.anchorId) params.set('a', view.anchorId);
  if (view.firstHiddenId) params.set('f', view.firstHiddenId);
  if (view.kind === 'detail' && view.lessonId) params.set('q', view.lessonId);
  if (view.kind === 'detail' && view.returnTo === 'all') params.set('r', 'all');
  return '#' + params.toString();
}
function readMeHash(hash: string, levels: readonly { id: string; lessons: { id: string; status: string }[] }[]): { id: string | null; view: ResultsView } {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const entry = levels.find(l => l.id === params.get('me'));
  if (!entry) return { id: null, view: overviewResults };
  const anchorId = entry.lessons.find(l => l.id === params.get('a'))?.id;
  const lessonId = entry.lessons.find(l => l.status === 'completed' && l.id === params.get('q'))?.id;
  const firstHiddenId = entry.lessons.find(l => l.id === params.get('f'))?.id;
  const mode = params.get('v');
  if (mode === 'detail' && lessonId) return { id: entry.id, view: { kind: 'detail', lessonId, anchorId, firstHiddenId, returnTo: params.get('r') === 'all' ? 'all' : 'summary' } };
  if (mode === 'all') return { id: entry.id, view: { kind: 'all', anchorId, firstHiddenId } };
  return { id: entry.id, view: overviewResults };
}

function Suggestion({ action, onPress, compact = false, detailTitle }: {
  action: ResultAction; onPress: () => void; compact?: boolean; detailTitle?: string;
}) {
  const { palette: p } = useTheme();
  const { title, cue, label, compactLabel } = action;
  const desktop = useDesktopAnswer();
  return <View style={[styles.suggestion, { borderTopColor: p.line }]}>
    {!compact && !!title && title !== detailTitle && <Text style={[styles.suggestionTitle, desktop && styles.desktopLabel, { color: p.ink }]}>{title}</Text>}
    {!compact && !!cue && <Text style={[styles.cue, desktop && styles.desktopCue, { color: p.muted }]}>{cue}</Text>}
    <Pressable testID="me-next" accessibilityRole="button" onPress={onPress} accessibilityHint={compact ? cue : undefined}
      style={({ pressed }) => [styles.suggestionButton, { opacity: pressed ? .65 : 1 }]}>
      <Text style={[styles.suggestionTitle, desktop && styles.desktopLabel, { color: p.forceText }]}>{compact && compactLabel ? compactLabel : label}</Text>
      <View style={styles.forward}><Art xml={uiIcon('forward')} width={17} color={p.forceText} /></View>
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1 }, fill: { flexGrow: 1 },
  column: { flex: 1, width: '100%', maxWidth: CONTENT_MAX + 32, alignSelf: 'center', paddingHorizontal: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, marginBottom: 8 },
  title: { flex: 1, fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  levelTitle: { fontSize: 25, lineHeight: 30 },
  back: { width: 44, minHeight: 44, marginLeft: -9, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  gear: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  fold: { overflow: 'hidden' },
  course: { gap: 2, paddingBottom: 6 },
  courseTitle: { fontFamily: font.display, fontSize: 22, lineHeight: 28 },
  count: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  overviewCue: { fontFamily: font.body, fontSize: 15, lineHeight: 20, marginTop: 4 },
  target: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 6, marginTop: 4 },
  targetTitle: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  section: { flex: 1, minHeight: 0, paddingTop: 7, paddingBottom: 6 },
  suggestion: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 5, gap: 2 },
  suggestionTitle: { flexShrink: 1, fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  cue: { fontFamily: font.body, fontSize: 15, lineHeight: 20 },
  suggestionButton: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7 },
  forward: { flexShrink: 0 },
  desktopLabel: { fontSize: 20, lineHeight: 26 },
  desktopCue: { fontSize: 18, lineHeight: 24 },
});
