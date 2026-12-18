// Graph pick: three candidate graphs, one at a time on the full sheet (never several small ones).
// Segments "A · B · C" above the sheet choose which graph is shown, and that is the answer; a swipe left or right
// across the sheet moves to the next or previous graph. Check as in a choice question; once answered the sheet shows
// the right graph. An optional scene of the motion sits above, as a small still sheet.
import { useMemo, useRef, useState } from 'react';
import Svg, { Path } from 'react-native-svg';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LessonRadio } from '@/ui/LessonRadio';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import { scheduleOnRN } from 'react-native-worklets';
import type { GraphPickScreen } from '@/content/types';
import { levelIdOf } from '@/content/course';
import { Sheet } from '@/figures/Sheet';
import { cueFor, readingGraph, type GraphCue } from '@/figures/graph-cues';
import { outcomeOf, STORY_TRIES, type Outcome, type Phase } from '@/session/logic';
import { resumeQuestion } from '@/session/question-resume';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, LIP, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useRightSound } from '../puzzle';
import { MainButton, Mark, VerdictFooter, type Verdict } from '@/ui/parts';
import { Frame } from '../Frame';
import { Prompt } from '../text';
import { FluidTimeTrace } from '../fluids/FluidTimeTrace';

type Props = {
  /** Stable lesson/screen identity: the rendered Practice id also carries a daily salt. */
  graphKey?: string;
  screen: GraphPickScreen; figN: number; phase: Phase;
  restoredMisses?: readonly string[]; restoredOutcome?: Outcome;
  onOutcome: (o: Outcome) => void; onWrong: (id: string) => void; onNext: () => void;
};
type Status = 'answering' | 'retry' | 'right' | 'revealed';

/** A swipe this far (pt) across the sheet moves to the next graph. */
const SWIPE = 40;

export function GraphPickView({ screen, graphKey, figN, phase, restoredMisses, restoredOutcome, onOutcome, onWrong, onNext }: Props) {
  const playRight = useRightSound(screen.id);
  const tries = phase === 'check' ? 1 : STORY_TRIES;
  const cues = useMemo(() => screen.graphs.map(g => cueFor(graphKey, g.fig)), [graphKey, screen.graphs]);
  const ids: string[] = screen.graphs.map((g) => g.id);
  const right = screen.graphs.find((g) => g.correct)!;
  const [initial] = useState(() => resumeQuestion(screen.graphs, restoredMisses, restoredOutcome, phase));
  const [sel, setSel] = useState(initial.selected);
  const [wrong, setWrong] = useState(initial.wrong);
  const [status, setStatus] = useState<Status>(initial.status);
  const live = useRef({ status: initial.status, selected: initial.selected, wrong: initial.wrong });
  const recover = useRef(initial.status === 'revealed' && restoredOutcome === undefined);
  const advance = (next: Status) => {
    live.current.status = next;
    setStatus(next);
  };
  const locked = status === 'right' || status === 'revealed';
  const shownId = locked ? right.id : (sel ?? ids.find(id => !wrong.includes(id)) ?? ids[0]);
  const shown = screen.graphs.find((g) => g.id === shownId)!;
  const { width, height } = useWindowDimensions();
  // On short phones the disabled tabs hide the time axis behind the verdict.
  // Keep the full-size trace and identify it in the caption instead. During a
  // retry, shown is still the learner’s choice, never the answer.
  const shortReview = width <= 520 && height <= 680 && status !== 'answering';
  const materialsPlot = graphKey === 'hooke/lines' || graphKey === 'material-graphs/brittle'
    || graphKey === 'material-graphs/unloading';
  const tuck = graphKey === 'terminal-velocity/tuck' || (!graphKey && screen.id === 'tuck');
  const chute = graphKey === 'terminal-velocity/chute-graph' || (!graphKey && screen.id === 'chute-graph');
  const review = shortReview && (
    (shown.fig.kind === 'fallVt' && (chute || tuck))
    || (shown.fig.kind === 'plot' && (graphKey === 'ke-gpe/ek-graph' || graphKey === 'power/p-graph' || graphKey === 'viscosity/vt-graph' || materialsPlot))
  ) ? shown.fig : null;
  const suffix = review?.kind === 'fallVt' ? ` · ${tuck ? 'tuck' : 'chute'} at ${review.chute.open} s`
    : (graphKey === 'viscosity/vt-graph' || materialsPlot) && locked && sel && sel !== shownId ? ` · You: ${sel}` : '';

  // Keep the title away from the 0.6 s tick in all three views, without
  // changing the stored question or its Practice checkpoint fingerprint.
  const isStick = graphKey === 'collisions/stick-graph' && shown.fig.kind === 'graph';
  const forceGraph = (graphKey === 'f-ma/lab-graph' || graphKey === 'f-ma/book-graph') && shown.fig.kind === 'graph';
  const { level } = useTheme();
  const section = shown.fig.kind === 'plot' && graphKey ? levelIdOf(graphKey.split('/')[0]) : '';
  const traceInk = section === 'energy' || section === 'materials' || section === 'fluids'
    ? level(levelColors[section]).text : undefined;
  const chart = readingGraph(graphKey, screen, shown);
  const graph = chart.kind === 'plot' && traceInk ? { ...chart, traceInk } : chart;
  const timeReview = shortReview && (isStick || forceGraph);
  // The setup and candidate charts can fall on different pages. Keep the
  // launch on the apparatus page, and the decision about landing on the
  // chooser itself. Every candidate has the same neutral landing-time guide.
  const hangerChoice = graphKey === 'f-ma/lab-graph' && status === 'answering'
    && screen.scene?.kind === 'pulley';

  const choose = (id: string) => {
    const state = live.current;
    if (state.status !== 'answering' || id === state.selected || state.wrong.includes(id)) return;
    state.selected = id;
    feedback.pick();
    setSel(id);
  };
  const step = (dir: 1 | -1) => {
    const state = live.current;
    if (state.status !== 'answering') return;
    const available = ids.filter(id => !state.wrong.includes(id));
    const at = available.indexOf(state.selected ?? available[0]);
    const next = available[Math.min(available.length - 1, Math.max(0, at + dir))];
    if (next !== undefined) choose(next);
  };
  const swipe = Gesture.Pan()
    .enabled(status === 'answering')
    .activeOffsetX([-15, 15])
    .failOffsetY([-12, 12])
    .onEnd((e) => {
      'worklet';
      if (e.translationX <= -SWIPE) scheduleOnRN(step, 1);
      else if (e.translationX >= SWIPE) scheduleOnRN(step, -1);
    });

  const check = () => {
    const { selected, wrong, status } = live.current;
    if (!selected || status !== 'answering' || wrong.includes(selected)) return;
    if (selected === right.id) {
      advance('right');
      playRight();
      onOutcome(outcomeOf(wrong.length, phase));
      return;
    }
    const missed = [...wrong, selected];
    live.current.wrong = missed;
    setWrong(missed);
    const exhausted = missed.length >= tries;
    advance(exhausted ? 'revealed' : 'retry');
    feedback.wrong();
    onWrong(selected);
    if (exhausted) onOutcome(outcomeOf(missed.length, phase));
  };

  let verdict: Verdict | null = null;
  let button = {
    label: 'Continue',
    onPress: () => {
      if (recover.current) {
        recover.current = false;
        onOutcome('revealed');
      }
      onNext();
    },
  };
  if (status === 'right') verdict = { tone: 'ok', title: 'Correct!', why: screen.why };
  if (status === 'retry') {
    verdict = { tone: 'bad', title: 'Not quite', text: screen.graphs.find((g) => g.id === sel)?.hint ?? 'Look again and try once more.' };
    button = {
      label: 'Try again',
      onPress: () => {
        if (live.current.status !== 'retry') return;
        live.current.selected = null;
        setSel(null);
        advance('answering');
      },
    };
  }
  if (status === 'revealed') verdict = { tone: 'bad', status: 'shown', title: 'Not quite', text: `It is graph ${right.id}.`, why: screen.why };

  if (materialsPlot && shortReview && verdict) {
    if (locked) {
      // The caption identifies the answer and any different selection.
      // Keep the entire argument, including its first line, behind Why.
      const lead = graphKey === 'hooke/lines' ? 'Half a spring is twice as stiff.'
        : graphKey === 'material-graphs/brittle' ? 'There is little plastic strain.'
        : 'Part of the strain remains.';
      verdict = { ...verdict, text: undefined, lead };
    } else if (graphKey === 'material-graphs/brittle' && sel === 'C') {
      verdict = { ...verdict, text: 'Initial slope gives E. What stays after unloading?' };
    }
  }

  if (timeReview && isStick && locked && verdict) {
    verdict = { ...verdict, text: undefined, lead: 'They stick: one final velocity.' };
  }

  if (timeReview && forceGraph && locked && verdict) {
    verdict = { ...verdict, text: undefined, lead: graphKey === 'f-ma/lab-graph'
      ? 'After landing, velocity stays constant.' : 'Friction slows the book to rest.' };
  }

  const segState = (id: string): SegState => {
    if (locked && id === right.id) return 'right';
    if ((status === 'retry' || locked) && id === sel && id !== right.id) return 'wrong';
    if (wrong.includes(id)) return 'dim';
    return id === sel ? 'selected' : id === shownId && !locked ? 'viewing' : 'idle';
  };

  return (
    <Frame
      scrollToTop={locked ? 1 : 0}
      footer={<MainButton label="Check" onPress={check} disabled={!sel || status !== 'answering' || wrong.includes(sel)} />}
      answerFooter={verdict ? <VerdictFooter verdict={verdict} button={button} /> : null}
    >
      {!locked && !review && !timeReview && <View key="graph-question" style={styles.figs}>
        <Prompt>{hangerChoice ? 'Release the trolley and hanger from rest.' : screen.prompt}</Prompt>
        {screen.scene && <Sheet fig={screen.scene} n={figN} compact />}
      </View>}
      {timeReview ? (
        <Sheet key="stick-review" fig={graph} n={figN} still caption={locked
          ? `${sel && sel !== shownId ? 'You: ' + sel + ' · ' : ''}Correct graph ${shownId}`
          : `Your graph ${shownId}`} />
      ) : graphKey === 'viscosity/vt-graph' && review?.kind === 'plot' ? (
        <FluidTimeTrace fig={review} caption={`${locked ? 'Correct' : 'Your'} graph ${shownId}${suffix}`} />
      ) : review ? (
        <Sheet key="graph-review" fig={graph} n={screen.scene ? figN + 1 : figN} still
          caption={`${locked ? 'Correct' : 'Your'} graph ${shownId}${suffix}`} />
      ) : <View key="graph-picker" style={[styles.figs, hangerChoice && styles.hangerPicker]}>
        {hangerChoice && <Prompt compact>Which trolley graph fits the landing?</Prompt>}
        <View style={styles.segments} accessibilityRole="radiogroup" accessibilityLabel="Pick a graph">
          {ids.map((id, i) => (
            <Segment key={id} id={id} checked={id === sel} cue={cues[i]} traceInk={traceInk} state={segState(id)} disabled={status !== 'answering' || wrong.includes(id)} onPress={() => choose(id)} />
          ))}
        </View>
        <GestureDetector gesture={swipe}>
          <View collapsable={false}>
            {graphKey === 'viscosity/vt-graph' && graph.kind === 'plot'
              ? <FluidTimeTrace fig={graph} inspect={status === 'answering'} />
              : <Sheet fig={graph} n={screen.scene ? figN + 1 : figN} />}
          </View>
        </GestureDetector>
      </View>}
    </Frame>
  );
}

type SegState = 'idle' | 'viewing' | 'selected' | 'right' | 'wrong' | 'dim';

function TraceCue({ lines, traceInk }: { lines: GraphCue; traceInk?: string }) {
  const { soft, palette: p } = useTheme();
  return (
    <Svg width={42} height={26} viewBox="0 0 42 26" pointerEvents="none" accessible={false}>
      <Path d="M2 1V24H41" stroke={p.lineStrong} strokeWidth={1.2} fill="none" />
      {lines.map((points, i) => (
        <Path key={i} d={'M' + points.map(({ x, y }) => (2 + 38 * x).toFixed(2) + ',' + (24 - 22 * y).toFixed(2)).join(' L')}
          stroke={i === 0 ? traceInk ?? soft.A.edge : soft.B.edge} strokeWidth={2.2}
          strokeDasharray={i === 1 ? '3 3' : undefined} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      ))}
    </Svg>
  );
}

/** One of the three segments: the graph's letter. Blue lip when chosen; green or red only after Check, with a mark. */
function Segment({ id, checked, cue, traceInk, state, disabled, onPress }: { id: string; checked: boolean; cue?: GraphCue; traceInk?: string; state: SegState; disabled: boolean; onPress: () => void }) {
  const { palette: p } = useTheme();
  const border = state === 'selected' ? p.select : state === 'right' ? p.ok : state === 'wrong' ? p.bad : state === 'viewing' ? p.lineStrong : p.line;
  const bg = state === 'selected' ? p.selectBg : state === 'right' ? p.okBg : state === 'wrong' ? p.badBg : p.page;
  const color = state === 'right' ? p.okText : state === 'wrong' ? p.badText : state === 'dim' ? p.faint : p.ink;
  const said = state === 'right' ? ', correct' : state === 'wrong' ? ', incorrect' : '';
  return (
    <View style={styles.segWrap}>
      <LessonRadio
        accessibilityState={{ checked, disabled }}
        accessibilityLabel={`Graph ${id}${said}`}
        disabled={disabled}
        onPress={onPress}
        style={[styles.seg, cue && styles.withCue, { borderColor: border, backgroundColor: bg, borderBottomWidth: state === 'selected' ? 2 + LIP : 2 },
          cue && state !== 'selected' && { paddingBottom: LIP }]}
      >
        <Text style={[styles.segText, { color }]}>{cue ? id : 'Graph ' + id}</Text>
        {cue && <TraceCue lines={cue} traceInk={traceInk} />}
      </LessonRadio>
      {(state === 'right' || state === 'wrong') && (
        <View style={styles.mark} pointerEvents="none">
          <Mark kind={state === 'right' ? 'ok' : 'bad'} color={state === 'right' ? p.ok : p.bad} size={14} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  figs: { gap: 12 },
  hangerPicker: { gap: 6 },
  segments: { flexDirection: 'row', gap: 8 },
  segWrap: { flex: 1 },
  seg: { minHeight: touch, borderWidth: 2, borderRadius: radius.m, alignItems: 'center', justifyContent: 'center' },
  withCue: { flexDirection: 'row', gap: 7 },
  segText: { fontFamily: font.bodyMedium, fontSize: 16 },
  mark: { position: 'absolute', top: -7, right: -7 },
});
