// /lesson/<id>: loads saved progress, plays the lesson, then shows Lesson complete.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { fieldLessonLesson } from '@/fieldwork/lesson';
import type { FieldworkId } from '@/fieldwork/state';
import { course } from '@/content/course';
import type { Lesson } from '@/content/types';
import { lessons } from '@/content/lessons';
import { lessonForRoute, lessonStartHref, opensPlayer } from '@/content/lesson-routes';
import { startState, tick, type LessonState, type Run } from '@/session/logic';
import type { LevelFinish } from '@/session/levels';
import { inspectFieldworkLesson, liftTransfer, loadFinishedLessons, loadProgress, saveProgress, secondLookStore, setRunFeel, withStudyWrite } from '@/session/storage';
import type { Repair } from '@/practice/second-look';
import { hasLessonCheckpoint } from '@/session/read-progress';
import { SavedWorkUnavailable } from '@/ui/SavedWorkUnavailable';
import { prepareLessonFinish } from '@/session/finish';
import { useCheckedSave } from '@/ui/useCheckedSave';
import { LessonPlayer } from '@/lesson/LessonPlayer';
import { Breakdown } from '@/lesson/Breakdown';
import { LevelComplete } from '@/lesson/LevelComplete';
import { LessonComplete, type FinishInfo } from '@/lesson/LessonComplete';
import { lessonSecondLookHref, receiptReview, sameReceiptRepair } from '@/lesson/transfer/receipt-review';
import { LessonCover } from '@/lesson/LessonCover';
import { useTheme } from '@/theme/ThemeContext';
import { FinishStatus, ProgressReadError } from '@/ui/ProgressReadError';
import { Frame } from '@/lesson/Frame';
import { Title } from '@/lesson/text';
import { MainButton } from '@/ui/parts';

export function generateStaticParams() { return Object.keys(lessons).map(id => ({ id })); }

export default function LessonRouteWrapper() {
  const { id, from, resume, caseId, expect } = useLocalSearchParams<{ id: string; from?: string; resume?: string; caseId?: string; expect?: string }>();
  const field = from==='fieldwork';
  const admissible = (caseId==='two-clocks'||caseId==='turning-point') && fieldLessonLesson(caseId)===id && (expect==='new'||expect==='resume');
  const lesson = lessonForRoute(id);
  const guard = resume !== undefined && (from === 'home' || (Array.isArray(from) && from.includes('home')));
  const target = guard && (from !== 'home' || resume !== '1' || lesson?.id !== id) ? undefined : lesson;
  return <LessonRoute key={`${target?.id}:${guard}:${field?caseId+':'+expect:''}`} lesson={field&&!admissible?undefined:target} from={from} guard={guard}
    field={field&&admissible?{id:caseId as FieldworkId,expect:expect as 'new'|'resume'}:undefined} />;
}

function LessonRoute({ lesson, from, guard, field }: { lesson: Lesson | undefined; from?: string; guard: boolean; field?:{id:FieldworkId;expect:'new'|'resume'} }) {
  const { palette: p } = useTheme();
  const [state, setState] = useState<LessonState | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [stale, setStale] = useState(false);
  const replayRequested = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const save = useCheckedSave();
  const [finish, setFinish] = useState<(FinishInfo & { at: number; feel?: Run['feel']; feelFailed?: boolean }) | null>(null); // filled in once the finish is recorded
  const [started, setStarted] = useState(false); // overview only when the link did not already launch the player
  const [stage, setStage] = useState<'celebrate' | 'breakdown' | 'level'>('celebrate');
  const [repairs, setRepairs] = useState<readonly Repair[]>([]);
  const [returning, setReturning] = useState(false);
  const [levelFinish, setLevelFinish] = useState<LevelFinish | null>(null); // set once the finish is recorded, if it completes a level for the first time

  const leftForExtra = useRef(false);
  useFocusEffect(useCallback(() => {
    leftForExtra.current = false;
    // Time on a stacked pilot or Tutor is not billed to this lesson's clock.
    setState(current => current && { ...current, lastAt: Date.now() });
  }, []));

  const repairVisit = useRef<object | null>(null);
  const receiptAt = finish?.at;
  const lessonId = lesson?.id;
  useFocusEffect(useCallback(() => {
    if (!lessonId || receiptAt === undefined) return;
    const visit = {};
    repairVisit.current = visit;
    secondLookStore.list(lessonId).then(candidates => {
      if (repairVisit.current === visit) setRepairs(candidates.filter(candidate => candidate.at === receiptAt));
    }).catch(() => { if (repairVisit.current === visit) setRepairs([]); }); // Optional, never block results.
    return () => {
      repairVisit.current = null;
      setRepairs([]);
    };
  }, [lessonId, receiptAt]));

  useEffect(() => {
    if (!lesson) {
      // The static document renders the ordinary loading shell without its
      // query. Report a malformed Home-only target after hydration.
      if (guard) setStale(true);
      return;
    }
    let active = true;
    setFinish(null);
    setRepairs([]);
    setReturning(false);
    setStage('celebrate');
    setLevelFinish(null);
    // timing starts now: time away from the app since the last save does not count
    // Even when Home just found a draft, this separate read can fail. Don't
    // mount a fresh player that could overwrite it on the next tap.
    const resumeReplay = guard && !replayRequested.current;
    const checkpoint = field ? inspectFieldworkLesson(field.id).then(current=>{
      if(current.kind!==field.expect) throw Error('Fieldwork lesson changed');
      return current.saved;
    }) : resumeReplay ? withStudyWrite(async () => {
      const completed = await loadFinishedLessons(true);
      return completed.has(lesson.id) ? loadProgress(lesson, true) : null;
    }) : loadProgress(lesson, true);
    checkpoint.then(saved => {
      if (!active) return;
      if (resumeReplay && (!saved || !hasLessonCheckpoint(lesson, saved.state))) {
        setStale(true);
        return;
      }
      setState({ ...(saved && !saved.state.finished ? saved.state : startState), lastAt: Date.now() });
    }).catch(() => { if (active) setUnavailable(true); });
    return () => { active = false; };
  }, [lesson, attempt, guard, field?.id, field?.expect]);

  const openMotionMap = () => router.replace({ pathname: '/learn', params: { level: 'motion' } });
  const back = () => {
    if (router.canGoBack()) router.back();
    else if (field) router.replace({pathname:'/fieldwork',params:{returnCase:field.id}});
    else if (from==='fieldwork') router.replace('/fieldwork');
    else if (guard) router.replace('/');
    else {
      // A deep link has no map in its navigation history. Return to this lesson's
      // level without changing which course the learner last chose in Courses.
      const level = course.levels.find(l => l.lessons.some(r => r.id === lesson?.id && r.ready));
      if (level) router.replace({ pathname: '/learn', params: { level: level.id } });
      else router.replace('/learn');
    }
  };

  if (guard && (stale || unavailable)) return <SavedWorkUnavailable onBack={back}
    onRetry={unavailable ? () => { setUnavailable(false); setAttempt(n => n + 1); } : undefined} />;

  if (guard && !lesson) return <View style={{ flex: 1, backgroundColor: p.page }} />;

  if (!lesson) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: p.page }}>
        <Frame center footer={<MainButton label="Open the course map" onPress={() => router.replace('/learn')} />}>
          <Title>This lesson isn’t available</Title>
        </Frame>
      </SafeAreaView>
    );
  }
  if (unavailable) return <ProgressReadError onBack={back} onRetry={() => {
    setUnavailable(false);
    setAttempt(n => n + 1);
  }} />;
  if (save.phase !== 'idle') return <FinishStatus phase={save.phase} onRetry={save.retry} onBack={back} />;
  if (!state) return <View style={{ flex: 1, backgroundColor: p.page }} />;

  const update = (s: LessonState) => {
    if (save.pending()) return;
    if (lesson.id === 'constant-acceleration' && s.outcomes.gate && !state.outcomes.gate) {
      void liftTransfer.anchor(s.outcomes.gate).catch(() => undefined);
    }
    if (s.finished && !state.finished) {
      const commit = prepareLessonFinish(lesson, s);
      save.start(async () => {
        const { info, levelFinish } = await commit();
        setFinish(info);
        setLevelFinish(levelFinish);
        setState(s);
      });
      return;
    }
    setState(s);
    saveProgress(lesson, s);
  };

  if (!opensPlayer(lesson, from) && !started && !state.finished) {
    return (
      <LessonCover
        lesson={lesson}
        index={state.index}
        onClose={back}
        onStart={() => {
          setState({ ...state, lastAt: Date.now() }); // time on the cover does not count
          setStarted(true);
        }}
      />
    );
  }

  if (state.finished) {
    // the next lesson in course order that can be played, if any
    const order = course.levels.flatMap((l) => l.lessons);
    const next = order.slice(order.findIndex((r) => r.id === lesson.id) + 1).find((r) => r.ready && lessons[r.id]);
    const replay = () => {
      // Re-read before starting. A different tab may already have begun
      // another attempt; opening the lesson must never erase its draft.
      setStarted(true);
      replayRequested.current = true;
      setState(null);
      setAttempt(n => n + 1);
    };
    const rate = async (choice: NonNullable<Run['feel']>) => {
      if (!finish) return;
      const at = finish.at;
      try {
        await setRunFeel(lesson.id, at, choice);
        setFinish(current => current?.at === at ? { ...current, feel: choice, feelFailed: false } : current);
      } catch {
        setFinish(current => current?.at === at ? { ...current, feelFailed: true } : current);
      }
    };
    const openSecondLook = async (candidate: Repair) => {
      const visit = repairVisit.current;
      if (!visit || leftForExtra.current) return;
      leftForExtra.current = true;
      try {
        const current = await secondLookStore.find(candidate.lessonId, candidate.partId);
        if (repairVisit.current !== visit) return;
        // A second tab may have advanced the lesson after this result was
        // rendered. Keep the original result, never open the newer receipt.
        if (sameReceiptRepair(candidate, current)) {
          router.push(lessonSecondLookHref(candidate));
          return;
        }
        const next = await secondLookStore.list(candidate.lessonId);
        if (repairVisit.current === visit) setRepairs(next.filter(repair => repair.at === receiptAt));
      } catch {
        if (repairVisit.current === visit) setRepairs([]);
      }
      if (repairVisit.current === visit) leftForExtra.current = false;
    };
    const missedActions = repairs.flatMap(repair => {
      const review = receiptReview(lesson, state, receiptAt, repair);
      return review ? [{ ...review, onPress: () => { void openSecondLook(repair); } }] : [];
    });
    const firstReview = missedActions[0];
    const backToNext = () => field ? back() : router.dismissTo({ pathname: '/learn', params: { level: 'next', completed: lesson.id } });
    // The short result and the optional review offer the same route. Do
    // not skip a newly completed level or the Motion map after Workout.
    const workout = lesson.id === 'motion-workout';
    const onNext = workout ? openMotionMap : levelFinish ? () => setStage('level')
      : next ? () => router.replace(lessonStartHref(next.id, 'lesson')) : undefined;
    const nextLabel = workout ? 'Back to Motion' : levelFinish ? 'See level' : next ? 'Next lesson' : 'Back to the map';
    if (stage === 'celebrate') return <LessonComplete lesson={lesson} state={state} finish={finish}
      onContinue={() => setStage('breakdown')} returning={returning} onReplay={replay}
      onNext={onNext ?? backToNext} nextLabel={nextLabel} onDone={backToNext}
      onSecondLook={firstReview?.onPress} />;
    if (stage === 'level' && levelFinish) {
      const first = levelFinish.next?.firstLessonId;
      return <LevelComplete finish={levelFinish} onNext={first ? () => router.replace(lessonStartHref(first, 'lesson')) : undefined} onDone={backToNext} />;
    }
    return (
      <Breakdown
        lesson={lesson}
        feel={finish?.feel}
        feelFailed={finish?.feelFailed}
        onRate={rate}
        onClose={() => {
          setReturning(true);
          setStage('celebrate');
        }}
        state={state}
        onNext={onNext}
        nextLabel={nextLabel}
        onDone={backToNext}
        onReplay={replay}
        focusReview={firstReview}
        missedActions={missedActions}
        onTransfer={lesson.edition === 'motion' ? id => router.push(`/practice/transfer-${id}`) : undefined}
        onMicrometerLab={lesson.id === 'young' ? () => router.navigate('/lab/micrometer') : undefined}
        onAccelerationPilot={lesson.id === 'velocity-graph' ? () => router.push('/pilot/acceleration-graph') : undefined}
      />
    );
  }
  return <LessonPlayer lesson={lesson} state={state} onChange={update} onClose={back}
    onVelocityPilot={lesson.id === 'velocity-graph' ? () => {
      if (leftForExtra.current) return;
      leftForExtra.current = true;
      setState(current => current && tick(current, Date.now()));
      router.push({ pathname: '/pilot/velocity-adaptive', params: { from: 'velocity' } });
    } : undefined} />;
}
