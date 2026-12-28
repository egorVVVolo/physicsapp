// The canonical /revise route remains stable. New attempts, past work and Tutor are distinct.
import { useCallback, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentRef, type RefObject } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { uiIcon } from '@/art/uiIcons';
import { DailyLabLink, useDailyLink } from '@/home/DailyLabLink';
import { useTour } from '@/home/TourContext';
import { TourPracticeSample } from '@/practice/TourPracticeSample';
import { course as unitOne, levelIdOf } from '@/content/course';
import { lessons } from '@/content/lessons';
import { TopicDisc } from '@/map/TopicDisc';
import { unitOneCheck } from '@/content/diagnostic/unit-one';
import { freshSkills } from '@/content/practice/motion/fresh-items';
import { LessonArtwork } from '@/ui/LessonArtwork';
import { ScreenEnter } from '@/ui/motion';
import { mixedReview, readinessCheck, secondLookStore } from '@/session/storage';
import { MixedIllustration } from '@/practice/MixedIllustration';
import { firstMix, freshPriorities, mixView, type MixState } from '@/practice/mixed-review';
import { MixedFreshShortcut } from '@/practice/MixedFreshShortcut';
import { practiceLanding } from '@/practice/practice-landing';
import { practiceSecondLookHref } from '@/lesson/transfer/receipt-review';
import { SecondLookAssignment } from '@/practice/SecondLookAssignment';
import { secondLook, type Repair } from '@/practice/second-look';
import { checkIndex, type Checkpoint } from '@/practice/readiness';
import { readyRefs } from '@/session/progress';
import { CONTENT_MAX } from '@/lesson/Frame';
import { FRESH_COURSE_ID, freshOffers, freshSkillTitle, type FreshSkillId } from '@/practice/fresh-bank';
import { practiceSignals } from '@/practice/practiceSignals';
import { useFreshOverview } from '@/practice/useFreshOverview';
import { dayKey } from '@/session/streak';
import { useCourseState } from '@/session/useCourseState';
import { useStudyClock } from '@/ui/useStudyClock';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, levelColors } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { Folio, LeafLink, PageTurn, useLeafSize } from '@/ui/Folio';
import { MainButton } from '@/ui/parts';
import { TAB_BAR_HEIGHT } from '@/ui/TabBar';

const noUpdates = () => () => {};
const hydratedClient = () => true;
const hydratedServer = () => false;
const sectionOf = new Map(freshSkills.map(skill => [skill.id, levelIdOf(skill.lessonId)] as const));

type ButtonRef = RefObject<ComponentRef<typeof Pressable> | null>;

// PageTurn disables the last arrow. Keep keyboard users on the new page,
// without moving focus or the viewport for a tap.
function focusFromKeyboard(ref: ButtonRef, fallback?: ButtonRef, fromEscape = false) {
  if (Platform.OS !== 'web' || (!fromEscape && !document.activeElement?.matches(':focus-visible'))) return;
  requestAnimationFrame(() => {
    const target = ref.current ?? fallback?.current;
    if (target instanceof HTMLElement) target.focus({ preventScroll: true });
  });
}

export default function Practice() {
  const { step, next, skip } = useTour();
  const { palette: p } = useTheme();
  if (step) return step === 'practice' ? <TourPracticeSample onNext={() => next('practice')} onSkip={skip} />
    : <View style={{ flex: 1, backgroundColor: p.page }} />;
  // Tour visits do not mount these hooks: useFreshOverview may reconcile a
  // pending credit even without a tap, so hiding the room isn't sufficient.
  return <PracticeLanding />;
}

function PracticeLanding() {
  const now = useStudyClock();
  const { palette: p, level } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { short, rows } = useLeafSize();
  // Match the static compact markup through hydration. Its root node lives
  // through loading, so a client-only wide class needs an explicit commit.
  const hydrated = useSyncExternalStore(noUpdates, hydratedClient, hydratedServer);
  const wide = hydrated && Platform.OS === 'web' && width >= 880 && height >= 530;
  const [bigType, setBigType] = useState(false);
  const room = (height - safe.top - safe.bottom - TAB_BAR_HEIGHT) / Math.max(1, fontScale);
  const compact = room < 580;
  // Leave the heading its intrinsic width. Keep the notebook target even
  // when its word would collide with the two adjacent lab links.
  const iconOnly = !wide && width / Math.max(1, fontScale) < 460;
  const large = (fontScale > 1.15 || bigType) && (room < 530 || (width <= 520 && height < 750) || height < 720);
  const [leaf, setLeaf] = useState<'home' | 'topics' | 'more'>('home');
  const [freshHub, setFreshHub] = useState(false);
  const [mixCueHeight, setMixCueHeight] = useState(0);
  const [courseRead, setCourseRead] = useState<boolean>();
  const [repairRecords, setRepairRecords] = useState<Awaited<ReturnType<typeof secondLookStore.loadRecommendations>> | null>();
  const repairButton = useRef<ComponentRef<typeof Pressable>>(null);
  const basePrimary = useRef<ComponentRef<typeof Pressable>>(null);
  const returnToRepair = useRef(false);
  const [chosen, setChosen] = useState<FreshSkillId>();
  const [sectionId, setSectionId] = useState<string>();
  const [topicAnchor, setTopicAnchor] = useState<FreshSkillId>();
  const topicButton = useRef<ComponentRef<typeof Pressable>>(null);
  const chooser = useRef<ComponentRef<typeof Pressable>>(null);
  const freshHero = useRef<ComponentRef<typeof Pressable>>(null);
  const freshAfterMix = useRef<ComponentRef<typeof Pressable>>(null);
  const moreButton = useRef<ComponentRef<typeof Pressable>>(null);
  const moreFromContinuity = useRef(false);
  const mixCue = useRef<ComponentRef<typeof Text>>(null);
  const { snapshot, refresh } = useFreshOverview();
  const onCourseRead = useCallback((ready: boolean) => setCourseRead(ready ? true : undefined), []);
  const onCourseReadFailure = useCallback(() => setCourseRead(false), []);
  const course = useCourseState(onCourseRead, { onReadFailure: onCourseReadFailure });
  const [check, setCheck] = useState<Checkpoint>();
  const [savedMix, setMix] = useState<MixState | null>();
  useFocusEffect(useCallback(() => {
    let live = true;
    setMix(undefined);
    mixedReview.load().then(s => { if (live) setMix(s); }, () => { if (live) setMix(null); });
    readinessCheck.load().then(s => { if (live) setCheck(s); }, () => { if (live) setCheck(undefined); });
    secondLookStore.loadRecommendations().then(s => { if (live) setRepairRecords(s); }, () => { if (live) setRepairRecords(null); });
    return () => {
      live = false;
      setMix(undefined);
      setRepairRecords(undefined);
    };
  }, []));
  const finished = snapshot.kind === 'ready' ? snapshot.registeredFinished
    : snapshot.kind === 'error' ? course.registeredFinished : new Set<string>();
  const mixButton = useRef<ComponentRef<typeof Pressable>>(null);
  const returnToMix = useRef(false);
  const openMix = () => {
    returnToMix.current = Platform.OS === 'web' && !!document.activeElement?.matches(':focus-visible');
    router.navigate('/mixed-review');
  };
  const openCheck = () => router.push('/readiness-check');
  const openRepair = (repair: Repair) => {
    returnToRepair.current = Platform.OS === 'web' && !!document.activeElement?.matches(':focus-visible');
    router.push(practiceSecondLookHref(repair));
  };
  const checkDetail = check?.stage === 'complete' ? 'View results'
    : check && (check.answers.length || check.choice) ? `Resume at ${checkIndex(check) + 1} of ${unitOneCheck.length}`
    : `${unitOneCheck.length} questions`;
  const tint = level(courseBlue);
  const closeLeaf = useCallback((fromEscape = false) => {
    if (leaf === 'topics') focusFromKeyboard(chooser, freshHub ? freshHero : basePrimary);
    if (leaf === 'more' && moreFromContinuity.current) focusFromKeyboard(moreButton, undefined, fromEscape === true);
    setLeaf('home');
  }, [freshHub, leaf]);
  const back = useCallback((fromEscape = false) => {
    if (leaf === 'home' && freshHub) {
      focusFromKeyboard(freshAfterMix);
      setFreshHub(false);
      return;
    }
    if (leaf !== 'topics' || !sectionId) return closeLeaf(fromEscape);
    focusFromKeyboard(topicButton);
    setSectionId(undefined);
  }, [closeLeaf, freshHub, leaf, sectionId]);
  const showTopics = (anchor?: FreshSkillId, section?: string) => {
    setSectionId(section);
    focusFromKeyboard(topicButton);
    setTopicAnchor(anchor);
    setLeaf('topics');
  };
  const openTopics = () => showTopics(chosen);
  const openFreshHub = () => {
    focusFromKeyboard(freshHero);
    setFreshHub(true);
  };
  // A set can start from Me while this tab is away. Return to the live offer
  // or Continue button rather than a picker for a now unavailable set.
  useFocusEffect(useCallback(() => () => {
    setLeaf(current => current === 'topics' ? 'home' : current);
    setFreshHub(false);
  }, []));
  useFocusEffect(useCallback(() => {
    if (leaf === 'home' && !freshHub) return;
    if (Platform.OS === 'web') {
      const key = (event: KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.repeat || event.isComposing) return;
        event.preventDefault();
        back(true);
      };
      window.addEventListener('keydown', key);
      return () => window.removeEventListener('keydown', key);
    }
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back, freshHub, leaf]));
  const notebook = () => router.push('/notebook');
  const history = () => router.push('/revision-library');
  const tutor = () => router.push('/tutor');
  const learn = () => router.navigate('/learn');
  const skills = practiceSignals(snapshot.kind === 'ready' ? snapshot.fresh.history : []);
  const available = snapshot.kind === 'ready'
    ? freshOffers({
      courseId: FRESH_COURSE_ID, registeredFinished: snapshot.registeredFinished,
      seenFamilyIds: snapshot.fresh.seenFamilyIds,
      today: dayKey(now), memory: course.memory, lastRuns: course.lastRuns,
      ...skills,
    }) : [];
  const active = snapshot.kind === 'ready' ? snapshot.fresh.active : null;
  const offer = chosen ? available.find(it => it.skillId === chosen) : available[0];
  const activeTitle = active && freshSkillTitle(active.skillId);
  const { primary, mixCount, mix, resumeMix } = practiceLanding({
    finished, stored: savedMix ?? null, activeFresh: !!active, hasFresh: available.length > 0, freshHub,
  });
  const showMix = mixCount >= 2;
  // Render the first new CTA only after local evidence settles. Existing
  // drafts take precedence without waiting on this optional read.
  const optionalRead = snapshot.kind === 'ready' && finished.size > 0 && !active && !resumeMix && !freshHub
    && (repairRecords === undefined || (repairRecords !== null && courseRead === undefined));
  const loading = snapshot.kind === 'loading' || optionalRead
    || (snapshot.kind === 'ready' && showMix && !active && savedMix === undefined);
  const daily = useDailyLink(!loading && !freshHub, basePrimary);
  const leadMix = snapshot.kind === 'ready' && !loading && primary === 'mixed';
  const repair = snapshot.kind === 'ready' && courseRead && repairRecords ? secondLook(course, repairRecords) : undefined;
  const leadRepair = !loading && !!repair && !freshHub && !active && !resumeMix;
  const otherRepair = !loading && !!repair && !freshHub && !leadRepair;
  const repairLayout = leadRepair || otherRepair;
  // A real open Mixed draft is not an optional practice route. Keep it one
  // tap away even when Fresh is primary and a lesson's Second look appears.
  const mixedBesideFresh = !!active && resumeMix && otherRepair;
  const wideRepair = leadRepair && wide;
  const observeRepairReturn = !loading && courseRead !== undefined && repairRecords !== undefined;
  useFocusEffect(useCallback(() => {
    if (!observeRepairReturn || !returnToRepair.current || Platform.OS !== 'web') return;
    const frame = requestAnimationFrame(() => {
      const current = repairButton.current ?? mixButton.current ?? basePrimary.current;
      if (current instanceof HTMLElement) {
        current.focus({ preventScroll: true });
        returnToRepair.current = false;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [observeRepairReturn]));
  const exposeFresh = leadMix && available.length > 0;
  // Browser text enlargement may not be reflected by native fontScale. The
  // short case cue is one line at ordinary size; reuse its measured type
  // through the alternative Fresh view rather than measuring its wrapped copy.
  const largeContinuity = width <= 520 && resumeMix && (leadMix || freshHub)
    && (fontScale > 1.15 || mixCueHeight > 27);
  const hubLarge = large || largeContinuity;
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || width > 520 || !leadMix || !resumeMix) return;
    const cue = mixCue.current;
    // A one-frame alternate layout would make the first visible button move.
    if (cue instanceof HTMLElement) setMixCueHeight(cue.getBoundingClientRect().height);
  }, [fontScale, leadMix, resumeMix, width]);
  const subject = leadMix ? undefined : freshSkills.find(s => s.id === (active?.skillId ?? offer?.skillId));
  const mixedDraftCase = mix && resumeMix
    ? (mix.stage === 'hint' || mix.stage === 'retry' ? 'Retry · ' : '') + 'Case ' + (mixView(mix).index + 1) + ' of ' + mix.lessonIds.length
    : undefined;
  const mixDetail = mix?.stage === 'complete' ? 'View results'
    : mix && resumeMix ? `Resume ${mixView(mix).index + 1} of ${mix.lessonIds.length}` : `${Math.min(3, mixCount)} cases`;
  // Restoring focus before the repair read settles would target the fallback
  // shortcut, which disappears when the actual Second look rows arrive.
  const observeMixReturn = !loading && showMix && savedMix !== undefined && (!active || observeRepairReturn);
  useFocusEffect(useCallback(() => {
    if (!observeMixReturn || !returnToMix.current || Platform.OS !== 'web') return;
    const frame = requestAnimationFrame(() => {
      if (mixButton.current instanceof HTMLElement) {
        mixButton.current.focus({ preventScroll: true });
        returnToMix.current = false;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [observeMixReturn]));
  let preview: string | undefined;
  let title = '', description = '', action = '';
  let press: (() => void) | undefined;
  if (snapshot.kind === 'error') {
    title = 'Practice is unavailable';
    description = 'We couldn’t load your practice history.';
    action = 'Try again'; press = refresh;
  } else if (active) {
    title = activeTitle || 'Your practice';
    const current = active.attempts[active.index];
    description = !current.checked && current.checks > 0
      ? 'Retry in progress'
      : `${active.attempts.filter(it => it.checked).length} of ${active.itemIds.length} checked`;
    action = 'Continue practice';
    press = () => router.push({ pathname: '/practice/[mode]', params: { mode: 'fresh', sessionId: active.sessionId, from: 'practice' } });
  } else if (snapshot.kind === 'ready' && leadMix) {
    const next = mix ?? firstMix(finished, freshPriorities(snapshot.fresh.history), 'preview')!;
    const completed = next.stage === 'complete';
    const current = mixView(next);
    preview = current.item.lessonId;
    title = completed ? 'Your last mix' : resumeMix ? current.item.title : 'Which rule fits?';
    const position = `Case ${current.index + 1} of ${current.total}`;
    description = completed ? 'View the worked solutions or try another mix.'
      : resumeMix ? next.stage === 'hint' || next.stage === 'retry' ? `Retry · ${position}` : position
      : `Choose a method, then solve ${next.lessonIds.length} cases from your lessons.`;
    action = completed ? 'Mixed review · Results' : resumeMix ? 'Resume Mixed review' : 'Mixed review';
    press = openMix;
  } else if (offer) {
    title = offer.title;
    const compactFresh = freshHub && largeContinuity;
    const count = `${offer.count} new ${offer.count === 1 ? 'question' : 'questions'}`;
    description = offer.starter ? 'Try one question before your first lesson.' : compactFresh ? count : offer.reason;
    action = offer.starter ? 'Try 1 question' : compactFresh ? 'Start set' : `Start ${count}`;
    press = () => router.push({ pathname: '/practice/[mode]', params: {
      mode: 'fresh', courseId: FRESH_COURSE_ID, skillId: offer.skillId, count: String(offer.count), from: 'practice',
    } });
  } else if (snapshot.kind === 'ready' && chosen && available.length) {
    title = 'No new questions for this skill.';
    description = 'Choose a different topic to keep practising.';
    action = 'Choose another topic'; press = openTopics;
  } else if (snapshot.kind === 'ready') {
    const hasLessons = readyRefs.some(({ r }) => snapshot.registeredFinished.has(r.id));
    const completedEligibleSkill = hasLessons && freshOffers({
      courseId: FRESH_COURSE_ID, registeredFinished: snapshot.registeredFinished, seenFamilyIds: [],
    }).some(it => !it.starter);
    title = completedEligibleSkill ? 'You’ve tried all available questions' : 'Unlock new questions';
    description = completedEligibleSkill ? 'Review past work or return to Learn.'
      : 'Finish Average speed in Motion to unlock a practice set.';
    action = 'Go to Learn'; press = learn;
  }

  if (!loading && leaf === 'topics') {
    // Keep the topic, not a page number, through rotation, sorting and a return from Back.
    const perPage = room < 330 ? 1 : room < 430 || large ? 2 : rows;
    // Small lists stay one tap away. For a full unit, only list sections
    // with an untried set, in the same order and colours as Learn.
    const groups = available.length > 5 ? unitOne.levels.map(({ id, title }) => ({
      id, title, topics: available.filter(it => sectionOf.get(it.skillId) === id),
    })).filter(group => group.topics.length) : [];
    const group = groups.find(it => it.id === sectionId);
    if (groups.length && !group) {
      const size = room >= 475 && !large ? groups.length : perPage;
      const anchor = Math.max(0, groups.findIndex(g => g.topics.some(it => it.skillId === topicAnchor)));
      const page = Math.floor(anchor / size);
      const count = Math.ceil(groups.length / size);
      return (
        <Folio title="Choose a section" back={closeLeaf} insideTab
          footer={count > 1 && <PageTurn index={page} count={count} onChange={i => showTopics(groups[i * size].topics[0].skillId)} />}>
          <View style={{ gap: short ? 0 : 16 }}>
            {groups.slice(page * size, (page + 1) * size).map(({ id, title, topics }, i) => {
              const selected = topics.find(it => it.skillId === chosen);
              return <Action key={id} label={title} section={id}
                detail={`${selected ? 'Selected · ' : ''}${topics.length} ${topics.length === 1 ? 'topic' : 'topics'}`} wide={wide}
                buttonRef={i === anchor % size ? topicButton : undefined}
                onPress={() => showTopics((selected ?? topics[0]).skillId, id)} />;
            })}
          </View>
        </Folio>
      );
    }
    const topics = group?.topics ?? available;
    // A compact group fits up to five illustrated rows without pagination.
    // Keep the original rhythm for the direct picker and page in split-screen.
    const denseGroup = group && room >= 490 && width / Math.max(1, fontScale) >= 320;
    const size = denseGroup ? 5 : perPage;
    const count = Math.ceil(topics.length / size);
    const anchor = Math.max(0, topics.findIndex(it => it.skillId === topicAnchor));
    const page = Math.floor(anchor / size);
    return (
      <Folio title={group?.title ?? 'Choose a topic'} back={back} insideTab
        footer={count > 1 && <PageTurn index={page} count={count} onChange={i => showTopics(topics[i * size].skillId, group?.id)} />}>
        <View style={{ gap: denseGroup && short && topics.length === 5 ? 4 : 16 }}>
          {topics.slice(page * size, (page + 1) * size).map((it, i) => {
            const skill = freshSkills.find(s => s.id === it.skillId);
            return <LeafLink key={it.skillId} label={it.title} detail={`${chosen === it.skillId ? 'Selected · ' : ''}${it.count} new`}
              buttonRef={i === anchor % size ? topicButton : undefined}
              artwork={skill && !large && (
                <View style={{ width: short ? 72 : 98, height: short ? 56 : 76 }}>
                  <LessonArtwork lessonId={skill.lessonId} testID={'pick-' + it.skillId} />
                </View>
              )}
              onPress={() => { setChosen(it.skillId); closeLeaf(); }} />;
          })}
        </View>
        {!available.length && <Text style={[styles.description, { color: p.muted }]}>No new topics are available.</Text>}
      </Folio>
    );
  }
  if (!loading && leaf === 'more') {
    return (
      <Folio title="More practice options" back={closeLeaf} insideTab>
        {repairLayout && showMix && !leadMix && !mixedBesideFresh && <Action label="Mixed review" detail={mixDetail} onPress={openMix} wide={wide} />}
        <Action label="Fieldwork" testID="fieldwork-entry" detail="Experiments, graphs and claims" onPress={() => router.push('/fieldwork')} wide={wide} />
        <Action label="Unit 1 check" detail={checkDetail} onPress={openCheck} wide={wide} />
        <Action label="Tutor" detail="Guided reasoning" onPress={tutor} wide={wide} />
        <Action label="Notebook" onPress={notebook} wide={wide} />
        <Action label="Review past work" onPress={history} wide={wide} />
      </Folio>
    );
  }

  const openMore = () => {
    moreFromContinuity.current = true;
    setLeaf('more');
  };
  const canChoose = !loading && !leadMix && !active && available.length > 1 && action !== 'Choose another topic';
  const alternatives = !loading && (repairLayout ? <>
    {mixedBesideFresh && <Action label={width < 360 ? "Resume mix" : "Resume Mixed review"}
      speak={"Resume Mixed review. " + mixedDraftCase} detail={mixedDraftCase} onPress={openMix}
      testID="mixed-review-entry" buttonRef={mixButton} wide={wide} />}
    {!!otherRepair && !!repair && <Action label="Second look" detail={repair.check.action} onPress={() => openRepair(repair)}
      testID="second-look-entry" buttonRef={repairButton} wide={wide} />}
    {(leadMix ? exposeFresh : leadRepair && available.length > 0) && <MixedFreshShortcut compact={false} onPress={openFreshHub} buttonRef={freshAfterMix} wide={wide} />}
    {leadRepair && !available.length && showMix && <Action label="Mixed review" detail={mixDetail} icon="learn" onPress={openMix} wide={wide} />}
    {((leadMix && !exposeFresh) || (leadRepair && !available.length && !showMix)) &&
      <Action label="Go to Learn" icon="learn" onPress={learn} wide={wide} />}
    <Action label="More" speak="More practice options" buttonRef={moreButton} onPress={openMore} wide={wide} />
  </> : <>
    {canChoose && <Action label="Choose a topic" onPress={openTopics} buttonRef={chooser} wide={wide} />}
    {showMix && compact && !hubLarge && !wide ? (
      <View style={[styles.pair, { borderColor: p.line }]}>
        {exposeFresh ? <MixedFreshShortcut compact onPress={openFreshHub} buttonRef={freshAfterMix} />
          : leadMix ? <Shortcut label="Go to Learn" detail={`${readyRefs.length} lessons`} onPress={learn} />
          : <Shortcut label="Mixed review" detail={mixDetail} onPress={openMix} testID="mixed-review-entry" buttonRef={mixButton} />}
        <View style={{ width: StyleSheet.hairlineWidth, height: 32, backgroundColor: p.line }} />
        <Shortcut label="Unit 1 check" detail={checkDetail} onPress={openCheck} />
      </View>
    ) : <>
      {exposeFresh ? <MixedFreshShortcut compact={false} onPress={openFreshHub} buttonRef={freshAfterMix} wide={wide} />
        : leadMix && <Action label="Go to Learn" icon="learn" onPress={learn} wide={wide} />}
      {showMix && !leadMix && <Action label="Mixed review" detail={hubLarge ? undefined : mixDetail} icon="learn"
        testID="mixed-review-entry" buttonRef={mixButton} onPress={openMix} wide={wide} />}
      {!hubLarge && <Action label="Unit 1 check" detail={checkDetail} icon="practice" onPress={openCheck} wide={wide} />}
    </>}
    {!hubLarge && <Action label="Tutor" detail={short && (canChoose || leadMix || width < 360) ? undefined : 'Guided reasoning'} lens onPress={tutor} wide={wide} />}
    {(hubLarge || width < 375)
      ? <Action label="More" buttonRef={moreButton} onPress={openMore} wide={wide} />
      : <Action label="Review past work" onPress={history} icon="replay" wide={wide} />}
  </>);
  const tools = alternatives && <View>
    {alternatives}
    {(process.env.EXPO_PUBLIC_ROUTE_LAB === 'pilot' || process.env.EXPO_PUBLIC_ROUTE_LAB === 'all') &&
      <Action label="Try a prediction" detail="Optional practice routes" onPress={() => router.push('/pilot/routes')} wide={wide} />}
  </View>;
  const drawing = !hubLarge && <>
    {preview && <View style={[styles.apparatus, { justifyContent: 'center' }]}>
      <MixedIllustration lessonId={preview} height={wide ? 164 : compact ? 84 : 112} />
    </View>}
    {subject && <ScreenEnter key={subject.id} axis="y" from={8} style={styles.apparatus}>
      <LessonArtwork lessonId={subject.lessonId} testID={'practice-art-' + subject.id} />
    </ScreenEnter>}
  </>;
  const hasDrawing = !hubLarge && (!!preview || !!subject);
  const assignment = <>
    <View style={styles.prompt}>
      <Text accessibilityRole="header" style={[styles.skill, wide && styles.skillWide, { color: p.ink }]}>{title}</Text>
      {!!description && <Text ref={mixCue} onLayout={leadMix && resumeMix ? event => setMixCueHeight(event.nativeEvent.layout.height) : undefined}
        style={[styles.description, wide && styles.descriptionWide, { color: p.muted }]}>{description}</Text>}
    </View>
    <MainButton testID={leadMix ? "mixed-review-entry" : undefined} label={action} onPress={press} tone="level" color={tint}
      buttonRef={leadMix ? mixButton : freshHub ? freshHero : basePrimary} />
  </>;

  return (
    <ScrollView
      testID="revise-screen" bounces={false} alwaysBounceVertical={false}
      style={{ backgroundColor: p.page }}
      contentContainerStyle={[styles.shell, { paddingTop: safe.top + (short ? 10 : 24), paddingHorizontal: width < 360 ? 16 : 20,
        paddingBottom: short ? 10 : largeContinuity ? 24 : Math.min(128, Math.max(34, (height - 650) * 0.56)) }]}
    >
      <View style={[styles.column, wide && styles.repairWide, { gap: compact ? 10 : short ? 14 : 22 }]}>
        <View style={styles.header}>
          <View style={styles.heading}>
            {freshHub && <Pressable accessibilityRole="button" accessibilityLabel="Back to Practice" onPress={() => back()}
              style={({ pressed }) => [styles.freshBack, pressed && styles.tapped]}>
              <Art xml={uiIcon('back')} width={24} color={p.ink} />
            </Pressable>}
            <Text accessibilityRole="header" onLayout={e => setBigType(e.nativeEvent.layout.height > (wide ? 59 : 46))}
              style={[styles.title, wide && styles.titleWide, { color: p.ink }]}>{freshHub ? 'New questions' : 'Practice'}</Text>
          </View>
          {!freshHub && !loading && <DailyLabLink entry={daily} small wide={wide} />}
          {!freshHub && !loading && !hubLarge && (!repairLayout || width > 520) && width / Math.max(1, fontScale) >= 375 &&
            <Pressable testID="fieldwork-entry" accessibilityRole="button" accessibilityLabel="Fieldwork" onPress={() => router.push('/fieldwork')}
              style={({pressed})=>[styles.notebook,pressed&&styles.tapped]}>
              <Text style={[styles.headerLink,wide&&styles.headerLinkWide,{color:p.forceText}]}>Fieldwork</Text>
            </Pressable>}
          {!freshHub && !loading && !hubLarge && (!repairLayout || width > 520) && (wide || width >= 375) &&
            <Pressable accessibilityRole="button" accessibilityLabel="Notebook" onPress={notebook}
              style={({ pressed }) => [styles.notebook, pressed && styles.tapped]}>
              {width >= 375 && <Art xml={uiIcon('notebook')} width={20} color={p.ink} />}
              {!iconOnly && <Text style={[styles.headerLink, wide && styles.headerLinkWide, { color: p.ink }]}>Notebook</Text>}
            </Pressable>}
        </View>

        {loading ? <View style={[styles.assignment, styles.loading]}><ActivityIndicator color={tint.main} accessibilityLabel="Loading practice" /></View>
          : leadRepair && repair
            ? <SecondLookAssignment repair={repair} lesson={lessons[repair.lessonId]?.title ?? 'Your lesson'}
                wide={wideRepair} onOpen={() => openRepair(repair)} buttonRef={repairButton} alternatives={wideRepair ? tools : null} />
            : <View style={[styles.assignment, compact && styles.compact, !short && styles.roomy, wide && styles.workbench]}>
              {wide ? <>
                <View style={styles.workbenchWords}>{assignment}{tools}</View>
                {hasDrawing && <View style={styles.workbenchArt}>{drawing}</View>}
              </> : <>{drawing}{assignment}</>}
            </View>}

        {!wide && tools}
      </View>
    </ScrollView>
  );
}

// Small phones keep both checks visible without shrinking the question preview.
function Shortcut({ label, detail, onPress, testID, buttonRef }: {
  label: string; detail: string; onPress: () => void; testID?: string; buttonRef?: ButtonRef;
}) {
  const { palette: p } = useTheme();
  return <Pressable ref={buttonRef} testID={testID} accessibilityRole="button" accessibilityLabel={label + '. ' + detail} onPress={onPress}
    style={({ pressed }) => [styles.shortcut, pressed && styles.tapped]}>
    <Text style={[styles.linkLabel, { color: p.ink }]}>{label}</Text>
    <Text style={[styles.linkDetail, { color: p.muted }]}>{detail}</Text>
  </Pressable>;
}

function Action({ label, speak, detail, icon, lens, section, onPress, buttonRef, testID, wide = false }: {
  label: string; speak?: string; wide?: boolean; detail?: string; icon?: 'replay' | 'practice' | 'learn'; testID?: string; lens?: boolean; section?: string; onPress: () => void; buttonRef?: ButtonRef;
}) {
  const { palette: p, dark, level } = useTheme();
  const tint = level(courseBlue);
  return (
    <Pressable ref={buttonRef} testID={testID} accessibilityRole="button" accessibilityLabel={speak ?? (detail ? label + '. ' + detail : label)} onPress={onPress}
      style={({ pressed }) => [styles.link, { borderTopColor: p.line }, pressed && styles.tapped]}>
      {section && <TopicDisc tone={level(levelColors[section])} />}
      {lens
        ? <View style={[styles.lens, { backgroundColor: dark ? p.selectBg : tint.soft }]}>
          <Svg width={29} height={29} viewBox="0 0 32 32" aria-hidden>
            <G transform="rotate(-29 16 16)">
              <Ellipse cx="16" cy="18.2" rx="8.3" ry="11" fill={tint.lip} />
              <Ellipse cx="16" cy="15.7" rx="8.3" ry="11" fill={tint.face} stroke={tint.inner} strokeWidth="1.1" />
              <Ellipse cx="16" cy="15.7" rx="5.6" ry="8" fill={tint.side} stroke={tint.lip} />
              <Path d="M12.4 15 Q15 10 19.7 12.5 M12.7 18 Q15.5 15.6 19.9 16.8" stroke={tint.inner} strokeWidth="1.2" fill="none" strokeLinecap="round" />
            </G>
          </Svg>
        </View>
        : icon ? <Art xml={uiIcon(icon)} width={21} color={p.muted} /> : null}
      <View style={[styles.actionCopy, (icon === 'practice' || icon === 'learn') && styles.inline]}>
        <Text style={[styles.linkLabel, wide && styles.linkLabelWide, { color: p.ink }]}>{label}</Text>
        {!!detail && <Text style={[styles.linkDetail, wide && styles.linkDetailWide, { color: p.muted }]}>{detail}</Text>}
      </View>
      <Art xml={uiIcon('forward')} width={18} color={p.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shell: { flexGrow: 1 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', flexGrow: 1 },
  repairWide: { maxWidth: 892 },
  heading: { flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  freshBack: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginLeft: -9 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 6, minHeight: 44 },
  title: { flexShrink: 1, fontFamily: font.display, fontSize: 32, lineHeight: 38 },
  titleWide: { fontSize: 42, lineHeight: 49 },
  notebook: { minHeight: 44, minWidth: 44, justifyContent: 'center', flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 2 },
  headerLink: { flexShrink: 1, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 21 },
  headerLinkWide: { fontSize: 18, lineHeight: 24 },
  assignment: { flexGrow: 1, minHeight: 174, justifyContent: 'flex-end', gap: 18 },
  workbench: { justifyContent: 'flex-start', alignItems: 'center', flexDirection: 'row', gap: 32, paddingVertical: 8 },
  workbenchWords: { flex: 1, maxWidth: 552, minWidth: 0, gap: 14 },
  workbenchArt: { flex: 1.1, minWidth: 0, height: 218 },
  compact: { gap: 8 },
  roomy: { gap: 24, paddingBottom: 8 },
  prompt: { gap: 6 },
  skill: { fontFamily: font.display, fontSize: 28, lineHeight: 33 },
  skillWide: { fontSize: 39, lineHeight: 46 },
  description: { fontFamily: font.body, fontSize: 17, lineHeight: 23 },
  descriptionWide: { fontSize: 20, lineHeight: 27 },
  loading: { alignItems: 'center', justifyContent: 'center' },
  apparatus: { flexGrow: 1, minHeight: 0 },
  link: { minHeight: 50, borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 },
  linkLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  linkDetail: { fontFamily: font.body, fontSize: 16, lineHeight: 21 },
  linkLabelWide: { fontSize: 20, lineHeight: 26 },
  linkDetailWide: { fontSize: 18, lineHeight: 24 },
  inline: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 6 },
  pair: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, gap: 12 },
  shortcut: { flex: 1, minHeight: 50, paddingVertical: 5, justifyContent: 'center' },
  actionCopy: { flex: 1, minWidth: 0 },
  lens: { width: 35, height: 35, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  tapped: { opacity: 0.62 },
});
