// The shared practice player: review, a level's practice, your mistakes, the mock set. It plays a list of questions
// with the same screens as a lesson, one try each (phase 'check'), the options shuffled again each day. No chapters,
// no cover, no celebration: × to leave, "3 of 5" and a segment per question on top.
import { useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { usePreventRemove } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePracticeEscape } from './usePracticeEscape';
import { learnerScreen } from '@/content/learner-screen';
import { motionResponseDisplay } from '@/content/motion/response-display';
import { LEAVE_SHEET_OUT, LeaveSheet, type LeaveCopy } from '@/lesson/LeaveSheet';
import { checkedSet, pairedCheckOf, type PracticeItem, type PracticeResult } from './checked-set';
import { mistakeOfPick } from './memory';
import type { RestoredPractice } from './tab-checkpoint';
import { CONTENT_MAX } from '@/lesson/Frame';
import { ResponseView } from '@/lesson/motion/Answers';
import { AverageSpeedPaper } from '@/lesson/motion/AverageSpeedPractice';
import { displacementPaper } from '@/lesson/motion/DisplacementPaper';
import { ProjectileTrayCheck, ScaledVectorCheck, WorkoutCatchCheck } from '@/lesson/motion/PairedMeasurementCheck';
import { PositionPlot } from '@/lesson/motion/PositionPlot';
import { PositionTangentExam } from '@/lesson/motion/PositionTangent';
import { WorkoutDropTable } from '@/lesson/motion/WorkoutFigures';
import { OvertakeDiagram } from '@/lesson/motion/OvertakeDiagram';
import { TwoStageBrakingPaper } from '@/lesson/motion/TwoStageBrakingPaper';
import { FLUIDS_LAB_FILL_CUE } from '@/content/fluids-display';
import { BuildView } from '@/lesson/screens/BuildView';
import { EstimateView } from '@/lesson/screens/EstimateView';
import { ExamCardView } from '@/lesson/screens/ExamCardView';
import { GraphPickView } from '@/lesson/screens/GraphPickView';
import { OrderView } from '@/lesson/screens/OrderView';
import { QuestionView } from '@/lesson/screens/QuestionView';
import { SortView } from '@/lesson/screens/SortView';
import { SpotErrorView } from '@/lesson/screens/SpotErrorView';
import { inspectionTrace } from '@/physics/position-time';
import type { Outcome } from '@/session/logic';
import { colorOfLesson } from '@/theme/levelColor';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { ScreenEnter, useReducedMotionPref } from '@/ui/motion';
import { CloseIcon } from '@/ui/parts';
import { ExplanationReturn } from '@/ui/AnswerExplanation';

const endCopy: LeaveCopy = {
  title: 'End this set?', description: 'Only answers you’ve checked will count.',
  leaveLabel: 'End set', stayLabel: 'Keep going with practice',
};
const pairedViews = { tangent: PositionTangentExam, catch: WorkoutCatchCheck, tray: ProjectileTrayCheck, vector: ScaledVectorCheck };
type Props = {
  items: PracticeItem[]; salt: string; protectChecked: boolean; restored?: RestoredPractice | null;
  onCheckpoint?: (r: PracticeResult, exposed: string | null) => void;
  onClose: () => void; onFinish: (r: PracticeResult) => void;
};

export function PracticePlayer({ items, salt, protectChecked, restored, onCheckpoint, onClose, onFinish }: Props) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(restored?.index ?? 0);
  const [result] = useState<PracticeResult>(() => restored?.result ?? { outcomes: {}, marks: {}, wrong: {} });
  const reduced = useReducedMotionPref();
  const [leave, setLeave] = useState<'closed' | 'open' | 'closing'>('closed');
  const stayTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishing = useRef(false);
  useEffect(() => () => { if (stayTimer.current) clearTimeout(stayTimer.current); }, []);
  const needsConfirmation = () => protectChecked && Object.keys(result.outcomes).length !== 0;
  const [hasChecked, setHasChecked] = useState(needsConfirmation);
  const askToEnd = (event?: GestureResponderEvent) => {
    if (finishing.current) return;
    // A rapid Back may arrive between the first grade and its React render.
    if (!needsConfirmation()) {
      finishing.current = true;
      return onClose();
    }
    if (Platform.OS === 'web' && event?.currentTarget instanceof HTMLElement) {
      event.currentTarget.focus({ preventScroll: true });
    }
    setLeave('open');
  };
  const keepGoing = () => {
    if (leave !== 'open' || finishing.current) return;
    if (reduced) return setLeave('closed');
    setLeave('closing');
    stayTimer.current = setTimeout(() => setLeave('closed'), LEAVE_SHEET_OUT);
  };
  const finish = () => {
    if (finishing.current) return;
    finishing.current = true;
    onFinish(result);
  };
  // The tab checkpoint covers reloads only. Back would otherwise throw away
  // checked work before its single end-of-set write to the review schedule.
  usePreventRemove(hasChecked, () => {
    if (leave === 'closed') askToEnd();
    else if (leave === 'open') keepGoing();
  });
  usePracticeEscape(() => { if (leave === 'closed') askToEnd(); });
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (finishing.current || leave === 'closing') return true;
      if (leave === 'open') { keepGoing(); return true; }
      if (!needsConfirmation()) return false;
      askToEnd();
      return true;
    });
    return () => sub.remove();
  });
  const item = items[index];
  const c = colorOfLesson(item.lessonId);
  const next = () => {
    if (finishing.current || leave !== 'closed' || !checkedSet([item], result).complete) return;
    if (index + 1 >= items.length) finish();
    else setIndex(index + 1);
  };
  const record = (key: string, o: Outcome, mark?: [number, number]) => {
    if (finishing.current || result.outcomes[key] !== undefined) return;
    result.outcomes[key] = o;
    if (protectChecked) setHasChecked(true);
    if (mark) result.marks[key] = mark;
    onCheckpoint?.(result, null);
  };
  const wrong = (id: string) => {
    if (finishing.current || item.screen.kind === 'response' || item.screen.kind === 'examCard') return;
    const picks = result.wrong[item.key] ?? [];
    if (picks.includes(id) || !mistakeOfPick(item.screen, id)) return;
    result.wrong[item.key] = [...picks, id];
    // A revealed equation already locked the grade. A later substitution
    // can still teach us something, including across a browser reload.
    if (result.outcomes[item.key]) onCheckpoint?.(result, null);
  };
  // the same screen as in the lesson, its options shuffled with the day as salt
  // Apply presentation fixes before salting; issued queues retain their original item fingerprints.
  const s = { ...learnerScreen(item.lessonId, item.screen), id: `${item.screen.id}|${salt}` };
  const graded = { figN: index + 1, phase: 'check' as const, onOutcome: (o: Outcome) => record(item.key, o), onWrong: wrong, onNext: next };
  const is = (lesson: string, screen: string) => item.lessonId === lesson && item.screen.id === screen;
  let body = null;
  if (s.kind === 'choice' || s.kind === 'tapFig') body = <QuestionView questionKey={item.key} screen={s} {...graded} />;
  if (s.kind === 'response') {
    const pair = pairedCheckOf(item);
    const TwoMarkCheck = pair && pairedViews[pair];
    body = TwoMarkCheck
      ? <TwoMarkCheck screen={s} onDraft={() => {}} onNext={next} onGrade={got => {
          record(item.key, got === 2 ? 'independent' : got === 1 ? 'assisted' : 'revealed', [got, 2]);
        }} />
      : <ResponseView screen={motionResponseDisplay(item.lessonId, s)} {...graded}
          question={is('average-speed', 'photo-speed-si') ? <AverageSpeedPaper prompt={s.prompt} /> : undefined}
          diagram={is('motion-workout', 'cp1-raw-g') ? <WorkoutDropTable />
            : is('another-seat', 'overtake') ? <OvertakeDiagram />
            : is('constant-acceleration', 'fresh-two-stage-braking') ? <TwoStageBrakingPaper /> : undefined}
          onCompare={() => onCheckpoint?.(result, item.key)}
          onOutcome={o => record(item.key, o, [o === 'independent' ? 1 : 0, 1])} />;
  }
  if (s.kind === 'build') {
    const part = is('distance-direction', 'yard-distance') ? 'a'
      : is('distance-direction', 'yard-velocity') ? 'b'
      : undefined;
    body = <BuildView buildKey={item.key} screen={s} {...graded}
      fillCue={is('viscosity', 'lab') ? FLUIDS_LAB_FILL_CUE : undefined}
      question={part ? displacementPaper(s.prompt, part) : undefined} />;
  }
  if (s.kind === 'order') body = <OrderView screen={s} {...graded} />;
  if (s.kind === 'spotError') body = <SpotErrorView spotKey={item.key} screen={s} {...graded}
    diagram={is('position-graph', 'same-height-log') ? <PositionPlot trace={inspectionTrace} /> : undefined} />;
  if (s.kind === 'sort') body = <SortView sortKey={item.key} screen={s} {...graded} />;
  if (s.kind === 'graphPick') body = <GraphPickView graphKey={item.key} screen={s} {...graded} />;
  if (s.kind === 'estimate') body = <EstimateView estimateKey={item.key} screen={s} {...graded} />;
  if (s.kind === 'examCard')
    body = (
      <ExamCardView
        cardKey={item.key}
        screen={s}
        figN={index + 1}
        restoredScores={restored?.index === index ? restored.partScores : undefined}
        onPart={(part, o, marks) => record(`${item.key}.${part}`, o, marks)}
        onWrong={(_part, id) => wrong(id)}
        onNext={next}
      />
    );

  return (
    <View style={[styles.root, { paddingTop: insets.top + 6, paddingBottom: insets.bottom, backgroundColor: p.page }]}>
      <View style={styles.content} accessibilityElementsHidden={leave !== 'closed' && Platform.OS !== 'web'}
        importantForAccessibility={leave !== 'closed' && Platform.OS !== 'web' ? 'no-hide-descendants' : 'auto'}>
        <View style={styles.bar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Leave the practice" onPress={askToEnd} hitSlop={8} style={styles.close}>
            <CloseIcon color={p.muted} size={20} />
          </Pressable>
          <View style={styles.segments} accessible accessibilityRole="progressbar" accessibilityLabel={`Question ${index + 1} of ${items.length}`}>
            {items.map((it, i) => (
              <View key={it.key} style={[styles.segment, { backgroundColor: i <= index ? c.main : p.disabled }]} />
            ))}
          </View>
          <Text style={[styles.count, { color: p.muted }]}>
            {index + 1} of {items.length}
          </Text>
        </View>
        <View style={{ flex: 1 }} key={index}>
          <ExplanationReturn.Provider value="Back to answer">
            <ScreenEnter>{body}</ScreenEnter>
          </ExplanationReturn.Provider>
        </View>
      </View>
      {leave !== 'closed' && <LeaveSheet copy={endCopy} closing={leave === 'closing'} onStay={keepGoing} onLeave={finish} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flex: 1 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, width: '100%', maxWidth: CONTENT_MAX + 40, alignSelf: 'center' },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  segments: { flex: 1, flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 10, borderRadius: 5 },
  count: { fontFamily: font.mono, fontSize: 13, paddingRight: 6 },
});
