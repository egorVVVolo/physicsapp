// Plays one lesson: the top bar (close, progress, Skill check dots) and the current screen.
// Each new screen slides in; the progress fill glides, a Skill check dot pops when answered.
// When the next screen shows the same kind of figure, its sheet stays in place and only the text moves in.
import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Fig, Lesson } from '@/content/types';
import { learnerScreen } from '@/content/learner-screen';
import { motionResponseDisplay } from '@/content/motion/response-display';
import { GLIDERS_WITH_SKETCH } from '@/content/collisions';
import { REBOUND_WITH_SKETCH } from '@/content/momentum';
import { PEDAL_WITH_SKETCH, WHEEL_WITH_SKETCH } from '@/content/turning-forces';
import { FLUIDS_LAB_FILL_CUE } from '@/content/fluids-display';
import { FALL_WITH_SKETCH } from '@/content/viscous-drag';
import { POLE_WITH_SKETCH } from '@/content/drawing-the-forces';
import { TRESTLE_WITH_SKETCH } from '@/content/keeping-balance';
import { puzzleMoment } from '@/session/puzzle';
import { readMeetingDraft, updateMeetingDraft, writeMeetingDraft } from '@/physics/position-meeting-draft';
import { carriedFig, chapterOf, examScores, figNumbers, figOf, itemsOf, next, progressOf, recordMarks, recordOutcome, recordPick, recordSortCheck, recordWrong, type LessonState, type Outcome } from '@/session/logic';
import { LessonFigs, PlayerActive, SharedSheet, useAppActive, type FigMemory, type SharedFig } from '@/figures/anim';
import { useTheme } from '@/theme/ThemeContext';
import { colorOfLesson } from '@/theme/levelColor';
import { font } from '@/theme/tokens';
import { CloseIcon, useVerdictLock } from '@/ui/parts';
import { ScreenEnter, useReducedMotionPref } from '@/ui/motion';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { ChapterBanner } from './ChapterBanner';
import { PuzzleContext, type PuzzleMoment } from './puzzle';
import { READING_MAX, useLessonType } from './reading';
import { CONTENT_MAX } from './Frame';
import { LEAVE_SHEET_OUT, LeaveSheet } from './LeaveSheet';
import { MotionReadingPages } from './motion/MotionReadingPages';
import { WorkoutBrief } from './motion/WorkoutBrief';
import { motionReading } from '@/content/motion/phone-reading';
import { LabView } from './motion/LabView';
import { ContactPairChallenge } from './forces/ContactPairChallenge';
import { EnergyLedgerChallenge } from './energy/EnergyLedgerChallenge';
import { WireTestChallenge } from './materials/WireTestChallenge';
import { MissingGateChallenge } from './momentum/MissingGateChallenge';
import { fluidExperiment, FluidWorkbench } from './fluids/FluidWorkbench';
import { FluidComparison } from './fluids/FluidComparison';
import { fluidComparison } from './fluids/comparison-trial';
import { MomentumLab } from './momentum/MomentumLab';
import { momentumLab } from './momentum/trials';
import { ImpulseComparison } from './momentum/ImpulseComparison';
import { FallTraceChallenge } from './fluids/FallTraceChallenge';
import { ForceDirectionChallenge } from './forces/ForceDirectionChallenge';
import { stillTrialAt, type StillTrialDraft } from '@/session/still-trial-draft';
import { TrialRevision } from './motion/TrialRevision';
import { AverageSpeedLab } from './motion/AverageSpeedLab';
import { AverageSpeedPaper } from './motion/AverageSpeedPractice';
import { DisplacementLab } from './motion/DisplacementLab';
import { displacementPaper } from './motion/DisplacementPaper';
import { OneClockChallenge } from './motion/OneClockChallenge';
import { CourierFilmChallenge } from './motion/CourierFilmChallenge';
import { inspectionTrace } from '@/physics/position-time';
import { PositionPlot } from './motion/PositionPlot';
import { RelativeMotionLab } from './motion/RelativeMotionLab';
import { OvertakeDiagram } from './motion/OvertakeDiagram';
import { AccelerationLesson } from './motion/AccelerationLesson';
import { AccelerationEquationSteps } from './motion/AccelerationEquationSteps';
import { AccelerationGraphLab } from './motion/AccelerationGraphLab';
import { BrakingComparison } from './motion/BrakingComparison';
import { BrakeGateChallenge } from './motion/BrakeGateChallenge';
import { FreeFallApex } from './motion/FreeFallApex';
import { DropClockChallenge } from './motion/DropClockChallenge';
import { FreeFallSlopeBridge } from './motion/FreeFallSlopeBridge';
import { VectorRouteLab } from './motion/VectorRouteLab';
import { VectorResolveLab } from './motion/VectorResolveLab';
import { ResultantSweepChallenge } from './motion/ResultantSweepChallenge';
import { ProjectileTrayCheck, ScaledVectorCheck, WorkoutCatchCheck } from './motion/PairedMeasurementCheck';
import { SharedClockLaunch } from './motion/SharedClockLaunch';
import { LaunchAngleLab } from './motion/LaunchAngleLab';
import { WorkoutDropTable } from './motion/WorkoutFigures';
import { PositionLesson } from './motion/PositionLesson';
import { PositionMeeting } from './motion/PositionMeeting';
import { PositionTangentExam, PositionTangentPractice } from './motion/PositionTangent';
import { VelocityPaper } from './motion/VelocityPlot';
import { VelocityCurveChallenge } from './motion/VelocityCurveChallenge';
import { AverageFinishChallenge } from './motion/AverageFinishChallenge';
import { TurningBuoyChallenge } from './motion/TurningBuoyChallenge';
import { ChallengeView, ResponseView } from './motion/Answers';
import { PanelChallenge } from './forces/PanelChallenge';
import { GliderSketch, ReboundSketch } from './mechanics/KnownMotionSketch';
import { FallingBallSketch, FloatingIceSketch } from './mechanics/FluidExamSketch';
import { Prompt } from './text';
import { PedalSketch, SteeringWheelSketch } from './mechanics/TurningForceSketch';
import { PoleCheckSketch, TrestleCheckSketch } from './mechanics/CompactForceChecks';
import { BuildView } from './screens/BuildView';
import { EstimateView } from './screens/EstimateView';
import { ExamCardView } from './screens/ExamCardView';
import { SpringWorkStrips } from './materials/SpringWorkStrips';
import { ExploreView } from './screens/ExploreView';
import { GraphPickView } from './screens/GraphPickView';
import { OrderView } from './screens/OrderView';
import { SortView } from './screens/SortView';
import { SpotErrorView } from './screens/SpotErrorView';
import { WorkedView } from './screens/WorkedView';
import { QuestionView } from './screens/QuestionView';
import { CheckIntroView, IntroView, PredictView, TextView } from './screens/Simple';
import { predictionFamily } from './predictions/selection';

type Props = { lesson: Lesson; state: LessonState; onChange: (s: LessonState) => void; onClose: () => void; onVelocityPilot?: () => void };

export function LessonPlayer({ lesson, state, onChange, onClose, onVelocityPilot }: Props) {
  const { palette: p } = useTheme();
  const c = colorOfLesson(lesson.id);
  const desk = useLessonType();
  const insets = useSafeAreaInsets();
  const items = itemsOf(lesson);
  const item = items[state.index];
  const ordered = lesson.id === 'average-speed' || lesson.id === 'distance-direction';
  const opensOnTheRail = (ordered || lesson.id === 'position-graph' || lesson.id === 'velocity-graph') && state.index === 0;
  const figs = figNumbers(lesson).of;
  const prog = progressOf(state, lesson);
  // what the lesson remembers about its figures (only the first of each kind draws itself; see FigMemory)
  const [memory] = useState<FigMemory>(() => ({ seen: new Set(), shown: null, width: 0, scrollY: 0 }));
  // the screen just left: its figure as it was drawn, how wide and how far scrolled
  const [left, setLeft] = useState<{ index: number; fig: Fig | null; width: number; scrollY: number } | null>(null);
  // Changes made in one tap (a wrong pick, then the outcome) build on each other, not each on the same old state.
  const [chain] = useState<{ from: LessonState | null; to: LessonState | null }>(() => ({ from: null, to: null }));
  const change = (f: (s: LessonState) => LessonState) => {
    const base = chain.from === state && chain.to ? chain.to : state;
    const s = f(base);
    chain.from = state;
    chain.to = s;
    onChange(s);
  };
  const score = (st: LessonState, id: string, outcome: Outcome) => {
    const scored = recordOutcome(st, id, outcome);
    return lesson.edition === 'motion' && item?.kind === 'screen' && item.phase === 'check'
      ? recordMarks(scored, id, [scored.outcomes[id] === 'independent' ? 1 : 0, 1]) : scored;
  };
  const grade = (id: string, outcome: Outcome) => change(st => score(st, id, outcome));
  // the puzzle's answer moment: plays once per lesson, on the screen of the question that solves the puzzle
  const puzzleId = puzzleMoment(lesson)?.id;
  const [puzzlePlayed] = useState({ done: false });
  const [solvedAt, setSolvedAt] = useState<number | null>(null);
  const puzzle = useMemo<PuzzleMoment | null>(
    () =>
      puzzleId
        ? {
            screenId: puzzleId,
            solved: solvedAt === state.index,
            color: c.main,
            fire: () => {
              if (puzzlePlayed.done) return false;
              puzzlePlayed.done = true;
              setSolvedAt(state.index);
              return true;
            },
          }
        : null,
    [puzzleId, solvedAt, state.index, c.main, puzzlePlayed],
  );
  // An action can fire twice before React replaces its screen. Only the
  // currently displayed checkpoint may advance, at most once.
  const advancedFrom = useRef(-1);
  const go = () => {
    if (!item || state.finished || state.index <= advancedFrom.current) return;
    advancedFrom.current = state.index;
    setLeft({ index: state.index, fig: memory.shown, width: memory.width, scrollY: memory.scrollY });
    memory.shown = null;
    change((s) => next(s, lesson));
  };
  // the screen before showed the same kind of figure: keep its sheet (not after a resume: nothing was shown before)
  const fig = figOf(item);
  const shared: SharedFig | null =
    left && left.index === state.index - 1 && left.fig && fig && left.fig.kind === fig.kind && left.width > 0 ? { prev: left.fig, width: left.width, fromY: left.scrollY } : null;

  // A repeat of the prediction's Continue tap can otherwise press Next part
  // in the very first observation. Block only pointer events on that new body,
  // for the remainder of the same existing short tap window.
  const prior = left?.index === state.index - 1 ? items[left.index] : undefined;
  const priorHook = prior?.kind === 'screen' && prior.screen.kind === 'predict' &&
    !!predictionFamily(lesson.id, prior.screen);
  const lockNewBody = useVerdictLock(priorHook);

  // moving forward into a new chapter (not on a resume, not the first): the chapter plate slides in
  const chapter = chapterOf(lesson, state.index);
  const newChapter = left !== null && left.index === state.index - 1 && chapter !== null && chapter > 0 && chapter !== chapterOf(lesson, left.index) ? chapter : null;

  // × asks "Leave the lesson?" — except on the very first screen, where there is nothing to lose.
  const reduced = useReducedMotionPref();
  const [leave, setLeave] = useState<'closed' | 'open' | 'closing'>('closed');
  const stayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (stayTimer.current) clearTimeout(stayTimer.current);
  }, []);
  const askToLeave = (event?: GestureResponderEvent) => {
    if (state.index === 0) return onClose();
    // Some web browsers don't focus a button on pointer press. Record the actual invoker
    // for the modal's built-in focus return (also when the Skill check splash is showing).
    if (Platform.OS === 'web') {
      const invoker = event?.currentTarget;
      if (invoker instanceof HTMLElement) invoker.focus({ preventScroll: true });
    }
    setLeave('open');
  };
  const stay = () => {
    if (leave !== 'open') return;
    if (reduced) return setLeave('closed');
    setLeave('closing');
    stayTimer.current = setTimeout(() => setLeave('closed'), LEAVE_SHEET_OUT);
  };

  // Only the foreground lesson owns Android Back; Tutor sits above it.
  const focused = useIsFocused();
  const appActive = useAppActive();
  useEffect(() => {
    if (!focused) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (leave === 'open') stay();
      else if (leave === 'closed' && state.index > 0) setLeave('open');
      else return leave === 'closing';
      return true;
    });
    return () => sub.remove();
  });

  let body = null;
  if (item && item.kind !== 'checkIntro') {
    const s = learnerScreen(lesson.id, item.screen);
    const n = figs[s.id] ?? 0;
    if (s.kind === 'lab') {
      // These three worked examples open an ungraded comparison *before* advancing
      // the lesson index. Save that transition like a page turn, never like a mark.
      const still = stillTrialAt(lesson.id, s.id);
      const put = (stillTrial: StillTrialDraft) => change(st => ({ ...st, stillTrial }));
      const afterExample = still ? () => put({ kind: still, phase: 'predict' }) : go;
      if (still && state.stillTrial?.kind === still)
        body = <TrialRevision saved={state.stillTrial} onDraft={put} onNext={go} nextLabel={s.action} />;
      else if (lesson.id === 'average-speed') body = <AverageSpeedLab screen={s} onNext={go} saved={state.averageRule}
        onDraft={averageRule => change(st => ({ ...st, averageRule }))} />;
      else if (s.experiment === 'accelerationGraph') body = <AccelerationGraphLab screen={s} onNext={go}
        saved={state.picks[s.id]} onDraft={draft => change(st => recordPick(st, s.id, draft))} />;
      else if (lesson.id === 'distance-direction') body = <DisplacementLab screen={s} onNext={afterExample} />;
      else if (lesson.id === 'constant-acceleration' && s.id === 'strip') body = <AccelerationLesson screen={s} onNext={go} />;
      else if (lesson.id === 'constant-acceleration' && s.id === 'measure') body = <BrakingComparison screen={s} onNext={go} />;
      else if (lesson.id === 'one-clock' && s.id === 'pair') body = <SharedClockLaunch screen={s} onNext={go} />;
      else if (lesson.id === 'one-clock' && (s.id === 'level' || s.id === 'ledge')) body = <LaunchAngleLab key={s.id} screen={s} onNext={go} />;
      else if (lesson.id === 'adding-vectors' && s.id === 'path') body = <VectorRouteLab screen={s} onNext={go} />;
      else if (lesson.id === 'adding-vectors' && (s.id === 'project' || s.id === 'relabel')) body = <VectorResolveLab key={s.id} screen={s} onNext={go} />;
      else if (lesson.id === 'measuring-g' && s.id === 'apex') body = <FreeFallApex screen={s} onNext={go} />;
      else if (lesson.id === 'another-seat' && s.experiment === 'frame') body = <RelativeMotionLab screen={s} onNext={go} />;
      else if (lesson.id === 'position-graph') body = s.id === 'match-tangent'
        ? <PositionTangentPractice screen={s} onNext={go} /> : <PositionLesson screen={s} onNext={afterExample} />;
      else body = <LabView screen={s} onNext={afterExample} onFastCheck={s.experiment === 'velocityGlide' ? onVelocityPilot : undefined}
        compactAreasOnArrival={lesson.id === 'velocity-graph' && s.id === 'turn' && arrivedFromVelocitySketch(items, state.index, left?.index)}
        {...(lesson.id === 'measuring-g' && s.id === 'experiment' ? {
          saved: state.picks[s.id], onDraft: (draft: string) => change(st => recordPick(st, s.id, draft)),
        } : {})} />;
    }
    if (s.kind === 'challenge') {
      if (lesson.id === 'f-ma' && s.id === 'force-direction') {
        body = <ForceDirectionChallenge screen={s} saved={state.picks[s.id]} onDraft={draft => change(st => recordPick(st, s.id, draft))} onNext={go} />;
      } else if (lesson.id === 'viscosity' && s.id === 'viscosity-trace') {
        body = <FallTraceChallenge screen={s} saved={state.picks[s.id]} onDraft={draft => change(st => recordPick(st, s.id, draft))} onNext={go} />;
      } else if (lesson.id === 'collisions' && s.id === 'missing-gate') {
        body = <MissingGateChallenge screen={s} saved={state.picks[s.id]} onDraft={draft => change(st => recordPick(st, s.id, draft))} onNext={go} />;
      } else if (lesson.id === 'normal-reaction' && s.id === 'contact-pair') {
        body = <ContactPairChallenge screen={s} saved={state.picks[s.id]} onDraft={draft => change(st => recordPick(st, s.id, draft))} onNext={go} />;
      } else if (lesson.id === 'strain-energy' && s.id === 'wire-test') {
        body = <WireTestChallenge screen={s} saved={state.picks[s.id]} onDraft={draft => change(st => recordPick(st, s.id, draft))} onNext={go} />;
      } else if (lesson.id === 'power' && s.id === 'energy-ledger') {
        body = <EnergyLedgerChallenge screen={s} saved={state.picks[s.id]} onDraft={draft => change(st => recordPick(st, s.id, draft))} onNext={go} />;
      } else if (lesson.id === 'measuring-g' && s.id === 'challenge') {
        body = <DropClockChallenge screen={s} onNext={go} />;
      } else if (lesson.id === 'average-speed') {
        body = <AverageFinishChallenge screen={s} onNext={go} />;
      } else if (lesson.id === 'distance-direction') {
        body = <TurningBuoyChallenge screen={s} onNext={go} />;
      } else if (lesson.id === 'one-clock') {
        body = <OneClockChallenge screen={s} onNext={go} />;
      } else if (lesson.id === 'adding-vectors') {
        body = <ResultantSweepChallenge screen={s} onNext={go} />;
      } else if (lesson.id === 'constant-acceleration') {
        body = <BrakeGateChallenge screen={s} onNext={go} />;
      } else if (lesson.id === 'another-seat') {
        body = <CourierFilmChallenge screen={s} onNext={go} />;
      } else if (lesson.id === 'position-graph' && s.id === 'challenge') {
        body = <PositionMeeting screen={s} onNext={go} draft={readMeetingDraft(state.picks[s.id])}
          onAction={action => change(st => {
            const previous = readMeetingDraft(st.picks[s.id]);
            const updated = updateMeetingDraft(previous, action);
            return updated === previous ? st : recordPick(st, s.id, writeMeetingDraft(updated));
          })} />;
      } else if (lesson.id === 'velocity-graph') {
        body = <VelocityCurveChallenge screen={s} onNext={go} />;
      } else if (lesson.id === 'free-body' && s.id === 'panel-diagram') {
        body = <PanelChallenge screen={s} saved={state.picks[s.id]} onDraft={draft => change(st => recordPick(st, s.id, draft))} onNext={go} />;
      } else body = <ChallengeView screen={s} onNext={go} />;
    }
    if (s.kind === 'response') {
      if (lesson.id === 'position-graph' && s.id === 'sled-tangent') {
        body = <PositionTangentExam screen={s} saved={state.picks[s.id]} restored={state.marks?.[s.id]} onNext={go}
          onDraft={draft => change(st => recordPick(st, s.id, draft))}
          onGrade={got => change(st => recordMarks(recordOutcome(st, s.id, got === 2 ? 'independent' : got === 1 ? 'assisted' : 'revealed'), s.id, [got, 2]))} />;
      } else if (lesson.id === 'motion-workout' && s.id === 'same-speed-or-place') {
        body = <WorkoutCatchCheck screen={s} saved={state.picks[s.id]} restored={state.marks?.[s.id]} onNext={go}
          onDraft={draft => change(st => recordPick(st, s.id, draft))}
          onGrade={got => change(st => recordMarks(recordOutcome(st, s.id, got === 2 ? 'independent' : got === 1 ? 'assisted' : 'revealed'), s.id, [got, 2]))} />;
      } else if (lesson.id === 'one-clock' && s.id === 'tray-transfer') {
        body = <ProjectileTrayCheck screen={s} saved={state.picks[s.id]} restored={state.marks?.[s.id]} onNext={go}
          onDraft={draft => change(st => recordPick(st, s.id, draft))}
          onGrade={got => change(st => recordMarks(recordOutcome(st, s.id, got === 2 ? 'independent' : got === 1 ? 'assisted' : 'revealed'), s.id, [got, 2]))} />;
      } else if (lesson.id === 'adding-vectors' && s.id === 'scaled-route') {
        body = <ScaledVectorCheck screen={s} saved={state.picks[s.id]} restored={state.marks?.[s.id]} onNext={go}
          onDraft={draft => change(st => recordPick(st, s.id, draft))}
          onGrade={got => change(st => recordMarks(recordOutcome(st, s.id, got === 2 ? 'independent' : got === 1 ? 'assisted' : 'revealed'), s.id, [got, 2]))} />;
      } else {
        const question = lesson.id === 'average-speed' && s.id === 'photo-speed-si' ? <AverageSpeedPaper prompt={s.prompt} /> : undefined;
        body = <ResponseView screen={motionResponseDisplay(lesson.id, s)} figN={n} phase={item.phase} question={question} diagram={s.id === 'cp1-raw-g' ? <WorkoutDropTable /> : lesson.id === 'another-seat' && s.id === 'overtake' ? <OvertakeDiagram /> : undefined} restored={state.outcomes[s.id]} draft={state.picks[s.id]} attempts={state.wrong[s.id]?.length} lastWrong={state.wrong[s.id]?.at(-1)}
          onDraft={v => change(st => recordPick(st, s.id, v))} onWrong={v => change(st => recordWrong(st, s.id, v))}
          onOutcome={o => grade(s.id, o)} onNext={go} />;
      }
    }
    if (s.kind === 'intro') body = <IntroView screen={s} figN={n} color={c} onNext={go} />;
    if (s.kind === 'text') {
      const phoneReading = motionReading(lesson.id, s.id);
      const station = momentumLab(lesson.id, s.id);
      if (station) {
        body = <MomentumLab station={station} screen={s} figN={n} carried={carriedFig(lesson, state.index)} onNext={go} />;
      } else if (lesson.id === 'collisions' && s.id === 'outside') {
        body = <ImpulseComparison screen={s} onNext={go} />;
      } else if (lesson.id === 'motion-workout' && s.id === 'brief') {
        body = <WorkoutBrief screen={s} onNext={go} />;
      } else if (phoneReading) {
        body = <MotionReadingPages pages={phoneReading} onNext={go} />;
      } else if (lesson.id === 'measuring-g' && s.id === 'axis') {
        body = <FreeFallSlopeBridge screen={s} onNext={go} />;
      } else if (lesson.id === 'constant-acceleration' && s.id === 'area-rule') {
        body = <AccelerationEquationSteps screen={s} onNext={go} />;
      } else if (lesson.id === 'young' && s.id === 'material') {
        body = <TextView screen={s} figN={n} sequential onNext={go} />;
      } else if (fluidExperiment(lesson.id, s.id)) {
        body = <FluidWorkbench key={s.id} name={s.id} screen={s} onNext={go} />;
      } else {
        body = <TextView screen={s} figN={n} carried={carriedFig(lesson, state.index)}
          sequential={lesson.id === 'collisions' && s.id === 'conserved'} onNext={go} />;
      }
    }
    if (s.kind === 'predict') body = <PredictView lessonId={lesson.id} screen={s} figN={n} picked={state.picks[s.id]} onPick={(id) => change((st) => recordPick(st, s.id, id))} onNext={go} />;
    if (s.kind === 'explore') {
      const trial = fluidComparison(lesson.id, s);
      body = lesson.id === 'strain-energy' && s.id === 'graph' ? <SpringWorkStrips key={s.id} screen={s} onNext={go} />
        : trial ? <FluidComparison key={s.id} trial={trial} screen={s} onNext={go} />
        : <ExploreView lessonId={lesson.id} screen={s} figN={n} onNext={go} />;
    }
    if (s.kind === 'worked') body = <WorkedView screen={s} figN={n} onNext={go} />;
    if (s.kind === 'examCard') {
      const rebound = lesson.id === 'momentum' && s.id === 'rebound';
      const timedBall = lesson.id === 'viscosity' && s.id === 'fall-method';
      const floatingIce = lesson.id === 'density-upthrust' && s.id === 'ice';
      const q = (partId: string) => `${s.id}.${partId}`;
      body = (
        <ExamCardView
          cardKey={`${lesson.id}/${s.id}`}
          screen={rebound ? { ...s, context: REBOUND_WITH_SKETCH } : timedBall ? { ...s, context: FALL_WITH_SKETCH } : s}
          figN={n}
          paperFigure={lesson.id === 'velocity-graph' && s.fig?.kind === 'graph' ? <VelocityPaper fig={s.fig} />
            : rebound ? <ReboundSketch /> : timedBall ? <FallingBallSketch /> : floatingIce ? <FloatingIceSketch /> : undefined}
          restoredScores={examScores(s, state.marks)}
          onPart={(partId, o, marks) => change((st) => recordMarks(recordOutcome(st, q(partId), o), q(partId), marks))}
          onWrong={(partId, id) => change((st) => recordWrong(st, q(partId), id))}
          onNext={go}
        />
      );
    }
    if (s.kind === 'build' || s.kind === 'order' || s.kind === 'spotError' || s.kind === 'sort' || s.kind === 'estimate' || s.kind === 'graphPick') {
      const graded = { figN: n, phase: item.phase, onOutcome: (o: Outcome) => grade(s.id, o), onWrong: (o: string) => change((st) => recordWrong(st, s.id, o)), onNext: go };
      const firstBuild = [lesson.story, lesson.skillCheck].some((part) => part.find((x) => x.kind === 'build')?.id === s.id);
      if (s.kind === 'build') {
        const pedalCheck = lesson.id === 'moments' && s.id === 'pedal';
        const poleCheck = lesson.id === 'free-body' && s.id === 'pole';
        const part = s.id === 'yard-distance' ? 'a' : s.id === 'yard-velocity' ? 'b' : null;
        body = <BuildView buildKey={`${lesson.id}/${s.id}`} screen={poleCheck ? { ...s, prompt: POLE_WITH_SKETCH } : s} figN={n} phase={item.phase} onNext={go} explain={firstBuild}
          fillCue={lesson.id === 'viscosity' && s.id === 'lab' ? FLUIDS_LAB_FILL_CUE : undefined}
          diagram={poleCheck ? <PoleCheckSketch /> : pedalCheck ? <PedalSketch /> : undefined}
          question={part ? displacementPaper(s.prompt, part)
            : pedalCheck ? <Prompt>{PEDAL_WITH_SKETCH}</Prompt> : undefined}
          restored={state.outcomes[s.id]} saved={state.picks[s.id]} historicalMisses={state.wrong[s.id]}
          onProgress={(draft, wrong, outcome) => change(st => {
            const recorded = wrong.reduce((acc, id) => recordWrong(acc, s.id, id), recordPick(st, s.id, draft));
            return outcome ? score(recorded, s.id, outcome) : recorded;
          })} />;
      }
      if (s.kind === 'order') body = <OrderView screen={s} {...graded}
        restoredRows={state.orderChecks?.[s.id]} restoredMisses={state.wrong[s.id]} restoredOutcome={state.outcomes[s.id]}
        onChecked={(rows, wrongId, outcome) => change(st => {
          if (st.outcomes[s.id] !== undefined) return st;
          const checked = { ...st, orderChecks: { ...st.orderChecks, [s.id]: rows } };
          const recorded = wrongId ? recordWrong(checked, s.id, wrongId) : checked;
          return outcome ? score(recorded, s.id, outcome) : recorded;
        })} />;
      if (s.kind === 'spotError') {
        const liftLog = lesson.id === 'position-graph' && s.id === 'same-height-log';
        const gliderAudit = lesson.id === 'collisions' && s.id === 'gliders';
        const wheelAudit = lesson.id === 'moments' && s.id === 'wheel';
        const velocityAudit = lesson.id === 'velocity-graph' && s.id === 'area-reasoning' && s.fig?.kind === 'graph' ? s.fig : undefined;
        body = <SpotErrorView spotKey={`${lesson.id}/${s.id}`} screen={gliderAudit ? { ...s, prompt: GLIDERS_WITH_SKETCH } : wheelAudit ? { ...s, prompt: WHEEL_WITH_SKETCH } : s} {...graded} inline={liftLog || lesson.id === 'average-speed' || lesson.id === 'velocity-graph'}
          diagram={liftLog ? <PositionPlot trace={inspectionTrace} /> : velocityAudit ? <VelocityPaper fig={velocityAudit} />
            : gliderAudit ? <GliderSketch /> : wheelAudit ? <SteeringWheelSketch /> : undefined}
          restoredMisses={state.wrong[s.id]} restoredOutcome={state.outcomes[s.id]} />;
      }
      if (s.kind === 'sort') {
        const trestleCheck = lesson.id === 'balance' && s.id === 'moment-about';
        body = <SortView sortKey={`${lesson.id}/${s.id}`} screen={trestleCheck ? { ...s, prompt: TRESTLE_WITH_SKETCH } : s} {...graded}
          diagram={trestleCheck ? <TrestleCheckSketch /> : undefined}
          savedCheck={state.sortChecks?.[s.id]} historicalMisses={state.wrong[s.id]} restored={state.outcomes[s.id]}
          onChecked={(checkpoint, wrongIds, outcome) => change(st => {
            if (st.outcomes[s.id] !== undefined) return st;
            const checked = recordSortCheck(st, s.id, checkpoint);
            const recorded = wrongIds.reduce((acc, id) => recordWrong(acc, s.id, id), checked);
            return outcome ? score(recorded, s.id, outcome) : recorded;
          })} />;
      }
      if (s.kind === 'estimate') body = <EstimateView estimateKey={`${lesson.id}/${s.id}`} screen={s} {...graded}
        restoredGuess={state.estimateChecks?.[s.id]} restoredMisses={state.wrong[s.id]} restoredOutcome={state.outcomes[s.id]}
        onChecked={(guess, outcome) => change(st => {
          if (st.outcomes[s.id] !== undefined) return st;
          const checked = { ...st, estimateChecks: { ...st.estimateChecks, [s.id]: guess } };
          return score(outcome === 'independent' ? checked : recordWrong(checked, s.id, String(guess)), s.id, outcome);
        })} />;
      if (s.kind === 'graphPick') body = <GraphPickView graphKey={`${lesson.id}/${s.id}`} screen={s} {...graded}
        restoredMisses={state.wrong[s.id]} restoredOutcome={state.outcomes[s.id]} />;
    }
    if (s.kind === 'choice' || s.kind === 'tapFig') {
      const earlier = s.kind === 'choice' && s.revisitOf ? lesson.story.find((x) => x.id === s.revisitOf) : undefined;
      const earlierPick = earlier?.kind === 'predict' ? learnerScreen(lesson.id, earlier).options.find(o => o.id === state.picks[earlier.id]) : undefined;
      body = <QuestionView questionKey={`${lesson.id}/${s.id}`} screen={s} figN={n} phase={item.phase} earlierPick={earlierPick} restoredMisses={state.wrong[s.id]} restoredOutcome={state.outcomes[s.id]} onOutcome={o => grade(s.id,o)} onWrong={(o) => change((st) => recordWrong(st, s.id, o))} onNext={go} />;
    }
  }

  return (
    <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom, backgroundColor: p.page }]}>
      {/* The full-screen check intro owns its own close button; don't leave another one in tab order. */}
      {item?.kind !== 'checkIntro' && <View style={[styles.bar, desk && { maxWidth: READING_MAX + 40 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close the lesson" onPress={askToLeave} hitSlop={8} style={styles.close}>
          <CloseIcon color={p.muted} size={20} />
        </Pressable>
        {prog.chapters.length > 0 ? (
          // one segment per chapter
          <View style={styles.segments} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(prog.story * 100) }}>
            {prog.chapters.map((ch, i) => (
              <View key={i} style={[styles.track, { backgroundColor: p.disabled }]}>
                <ProgressFill share={i === 0 ? Math.max(0.03, ch.share) : ch.share} color={c.main} />
              </View>
            ))}
          </View>
        ) : (
          <View style={[styles.track, { backgroundColor: p.disabled }]} accessible accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(prog.story * 100) }}>
            <ProgressFill share={Math.max(0.03, prog.story)} color={c.main} />
          </View>
        )}
        <View style={styles.dots} accessible accessibilityLabel={`Skill check: ${prog.checkDone} of ${prog.checkTotal} answered`}>
          {prog.checkTotal > 7 ? (
            <Text aria-hidden style={[styles.count, desk?.cue, { color: p.ink }]}>{prog.checkDone + ' / ' + prog.checkTotal}</Text>
          ) : Array.from({ length: prog.checkTotal }, (_, i) => <CheckDot key={i} done={i < prog.checkDone} color={c.main} />)}
        </View>
        {lesson.edition !== 'motion' && newChapter !== null && lesson.chapters && <ChapterBanner key={newChapter} n={newChapter} title={lesson.chapters[newChapter].title} color={c} />}
      </View>}
      {/* key: every screen starts with fresh local state */}
      <View style={{ flex: 1, minHeight: 0 }} pointerEvents={lockNewBody && priorHook ? 'none' : undefined}
        key={state.index} testID={item ? `lesson-step-${lesson.id}-${item.kind === 'screen' ? item.screen.id : 'check-intro'}` : undefined}>
        <LessonFigs.Provider value={memory}>
          <SharedSheet.Provider value={shared}>
            <PuzzleContext.Provider value={puzzle}>
              <PlayerActive.Provider value={appActive && focused && leave === 'closed'}>
                <ScreenEnter still={shared !== null} axis={opensOnTheRail || ordered ? 'y' : 'x'}
                  from={opensOnTheRail || ordered ? 12 : undefined}>{body}</ScreenEnter>
              </PlayerActive.Provider>
            </PuzzleContext.Provider>
          </SharedSheet.Provider>
        </LessonFigs.Provider>
      </View>
      {/* the Skill check splash floods the whole player, the top bar included */}
      {item?.kind === 'checkIntro' && (
        <View style={StyleSheet.absoluteFill} key={`check-${state.index}`}>
          <CheckIntroView lesson={lesson} color={c} onNext={go} onClose={askToLeave} />
        </View>
      )}
      {leave !== 'closed' && <LeaveSheet closing={leave === 'closing'} onStay={stay} onLeave={onClose} />}
    </View>
  );
}

/** A reopened turn is always the full scene. A local prediction hint cannot be undone by reloading. */
function arrivedFromVelocitySketch(items: ReturnType<typeof itemsOf>, index: number, leftIndex?: number) {
  if (leftIndex !== index - 1) return false;
  const previous = items[leftIndex];
  return previous?.kind === 'screen' && previous.screen.id === 'sketch-velocity';
}

/** The progress fill glides to its new length. */
function ProgressFill({ share, color }: { share: number; color: string }) {
  const reduced = useReducedMotionPref();
  const w = useSharedValue(share);
  useEffect(() => {
    w.set(reduced ? share : withTiming(share, { duration: 520, easing: Easing.out(Easing.cubic) }));
  }, [share, reduced, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.get() * 100}%` }));
  return <Animated.View style={[styles.fill, { backgroundColor: color }, style]} />;
}

/** A Skill check dot: fills in with a small pop when its question is answered. */
function CheckDot({ done, color }: { done: boolean; color: string }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const s = useSharedValue(1);
  useEffect(() => {
    if (done && !reduced) s.set(withSequence(withTiming(1.4, { duration: 140, easing: Easing.out(Easing.cubic) }), withTiming(1, { duration: 260, easing: Easing.inOut(Easing.cubic) })));
  }, [done, reduced, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return <Animated.View style={[styles.dot, { backgroundColor: done ? color : p.disabled }, style]} />;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 12, width: '100%', maxWidth: CONTENT_MAX + 40, alignSelf: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
  segments: { flex: 1, flexDirection: 'row', gap: 4 },
  fill: { height: '100%', borderRadius: 6 },
  dots: { flexDirection: 'row', gap: 6, paddingRight: 8 },
  count: { fontFamily: font.bodySemi, fontSize: 16, fontVariant: ['tabular-nums'] },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
