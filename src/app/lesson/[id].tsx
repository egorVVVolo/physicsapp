// /lesson/<id>: loads saved progress, plays the lesson, then shows Lesson complete.
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { course } from '@/content/course';
import type { Lesson } from '@/content/types';
import { lessons } from '@/content/lessons';
import { lessonForRoute, lessonStartHref, opensPlayer } from '@/content/lesson-routes';
import { runOf, startState, tick, type LessonState, type Run } from '@/session/logic';
import { levelFinishOf, type LevelFinish } from '@/session/levels';
import { addFinishedLesson, clearProgress, loadFinishedLessons, loadLevelsDone, liftTransfer, loadMemory, loadProgress, loadRuns, markLevelDone, recordFinishedDay, saveMemory, saveProgress, saveRun } from '@/session/storage';
import { bankOf } from '@/practice/bank';
import { recordAnswers, slipsOfRun } from '@/practice/memory';
import { currentRun, dayKey } from '@/session/streak';
import { LessonPlayer } from '@/lesson/LessonPlayer';
import { Breakdown } from '@/lesson/Breakdown';
import { LevelComplete } from '@/lesson/LevelComplete';
import { LessonComplete, type FinishInfo } from '@/lesson/LessonComplete';
import { LessonCover } from '@/lesson/LessonCover';
import { useTheme } from '@/theme/ThemeContext';
import { ProgressReadError } from '@/ui/ProgressReadError';
import { Frame } from '@/lesson/Frame';
import { Title } from '@/lesson/text';
import { MainButton } from '@/ui/parts';

export function generateStaticParams() { return Object.keys(lessons).map(id => ({ id })); }

export default function LessonRouteWrapper() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const lesson = lessonForRoute(id);
  return <LessonRoute key={lesson?.id} lesson={lesson} from={from} />;
}

function LessonRoute({ lesson, from }: { lesson: Lesson | undefined; from?: string }) {
  const { palette: p } = useTheme();
  const [state, setState] = useState<LessonState | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [finish, setFinish] = useState<FinishInfo | null>(null); // filled in once the finish is recorded
  const [started, setStarted] = useState(false); // overview only when the link did not already launch the player
  const [stage, setStage] = useState<'celebrate' | 'breakdown' | 'level'>('celebrate'); // celebration, then the breakdown (no way back), then Level complete if this finished a level
  const [levelFinish, setLevelFinish] = useState<LevelFinish | null>(null); // set once the finish is recorded, if it completes a level for the first time

  const leftForVelocityPilot = useRef(false);
  useFocusEffect(useCallback(() => {
    leftForVelocityPilot.current = false;
    // Time on a stacked pilot or Tutor is not billed to this lesson's clock.
    setState(current => current && { ...current, lastAt: Date.now() });
  }, []));

  useEffect(() => {
    if (!lesson) return;
    let active = true;
    setStarted(false);
    setStage('celebrate');
    setLevelFinish(null);
    // timing starts now: time away from the app since the last save does not count
    // Even when Home just found a draft, this separate read can fail. Don't
    // mount a fresh player that could overwrite it on the next tap.
    loadProgress(lesson, true).then(saved => {
      if (active) setState({ ...(saved && !saved.state.finished ? saved.state : startState), lastAt: Date.now() });
    }).catch(() => { if (active) setUnavailable(true); });
    return () => { active = false; };
  }, [lesson, attempt]);

  const openMotionMap = () => router.replace({ pathname: '/learn', params: { level: 'motion' } });
  const back = () => {
    if (router.canGoBack()) router.back();
    else {
      // A deep link has no map in its navigation history. Return to this lesson's
      // level without changing which course the learner last chose in Courses.
      const level = course.levels.find(l => l.lessons.some(r => r.id === lesson?.id && r.ready));
      if (level) router.replace({ pathname: '/learn', params: { level: level.id } });
      else router.replace('/learn');
    }
  };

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
  if (!state) return <View style={{ flex: 1, backgroundColor: p.page }} />;

  const update = (s: LessonState) => {
    if (lesson.id === 'constant-acceleration' && s.outcomes.gate && !state.outcomes.gate) {
      void liftTransfer.anchor(s.outcomes.gate).catch(() => undefined);
    }
    if (s.finished && !state.finished) {
      // a finished lesson makes today count for the streak, and its card goes to the notebook (the first time)
      const today = dayKey(new Date());
      const run = runOf(lesson, s, Date.now());
      const saved = saveRun(lesson.id, run);
      Promise.all([recordFinishedDay(), addFinishedLesson(lesson.id)]).then(([streak, firstTime]) =>
        setFinish({
          firstTime,
          runBefore: currentRun(streak.before, today).count,
          runAfter: currentRun(streak.after, today).count,
          newDay: !streak.before.days.includes(today),
        }),
      );
      // every question of the lesson goes into the memory model (not answered: counted as shown), with its slips
      const answers = bankOf([lesson.id]).map((it) => ({ key: it.key, outcome: s.outcomes[it.screen.id] ?? ('revealed' as const) }));
      loadMemory().then((m) => saveMemory(recordAnswers(m, answers, slipsOfRun(lesson, s.wrong, today), today)));
      // does this finish a level? (the first time only: a replay does not celebrate again)
      saved.then(async () => {
        const [finished, shown] = await Promise.all([loadFinishedLessons(), loadLevelsDone()]);
        const level = course.levels.find((l) => l.lessons.some((x) => x.id === lesson.id));
        const lastRuns: Record<string, Run | undefined> = {};
        for (const x of level?.lessons ?? []) lastRuns[x.id] = (await loadRuns(x.id)).slice(-1)[0];
        const done = levelFinishOf(lesson.id, finished, shown, lastRuns);
        if (done) {
          await markLevelDone(done.levelId);
          setLevelFinish(done);
        }
      });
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
      clearProgress(lesson.id);
      setStage('celebrate');
      setLevelFinish(null);
      setState({ ...startState, lastAt: Date.now() });
    };
    const onNext = next ? () => router.replace(lessonStartHref(next.id, 'lesson')) : undefined;
    const backToNext = () => router.dismissTo({ pathname: '/learn', params: { level: 'next', completed: lesson.id } });
    if (stage === 'celebrate') return <LessonComplete lesson={lesson} state={state} finish={finish} onContinue={() => setStage('breakdown')} />;
    if (stage === 'level' && levelFinish) {
      const first = levelFinish.next?.firstLessonId;
      return <LevelComplete finish={levelFinish} onNext={first ? () => router.replace(lessonStartHref(first, 'lesson')) : undefined} onDone={backToNext} />;
    }
    return (
      <Breakdown
        lesson={lesson}
        state={state}
        // the lesson finished a level: the main button goes to Level complete
        onNext={lesson.id === 'motion-workout' ? openMotionMap : levelFinish ? () => setStage('level') : onNext}
        nextLabel={lesson.id === 'motion-workout' ? 'Back to Motion' : levelFinish ? 'Continue' : undefined}
        onDone={backToNext}
        onReplay={replay}
        onTransfer={lesson.edition === 'motion' ? id => router.push(`/practice/transfer-${id}`) : undefined}
        onAccelerationPilot={lesson.id === 'velocity-graph' ? () => router.push('/pilot/acceleration-graph') : undefined}
      />
    );
  }
  return <LessonPlayer lesson={lesson} state={state} onChange={update} onClose={back}
    onVelocityPilot={lesson.id === 'velocity-graph' ? () => {
      if (leftForVelocityPilot.current) return;
      leftForVelocityPilot.current = true;
      setState(current => current && tick(current, Date.now()));
      router.push({ pathname: '/pilot/velocity-adaptive', params: { from: 'velocity' } });
    } : undefined} />;
}
