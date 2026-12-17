import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';
import { useActiveTiming } from './active-timing';
import { keepUnitsIn } from '@/content/units';
import type { LabScreen, VelocityExperiment } from '@/content/types';
import { tripVelocity } from '@/physics/kinematics';
import { signed } from '@/physics/format';
import { brakeGraph, brakeRun, glideTrial, puckFinish, puckRun, shuttleTrace, signedPuckRun } from '@/physics/velocity-puck';
import { mayOfferCompactVelocityAreas } from '@/practice/adaptive-velocity-scene';
import { loadAdaptiveVelocityPilotRaw } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, VerdictButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { TrialRevision } from './TrialRevision';
import { glideCheck, readGlideChoice } from './glide-feedback';
import { PuckStage } from './PuckStage';
import { VelocityPlot } from './VelocityPlot';

type Props = { screen: LabScreen; onNext: () => void; onFastCheck?: () => void; compactAreasOnArrival?: boolean };
type Option = { label: string; value: string };

export function VelocityLab({ experiment, ...props }: Props & { experiment: VelocityExperiment }) {
  if (experiment === 'velocityGlide') return <Glide {...props} />;
  if (experiment === 'velocitySlope') return <ReadTheGraph {...props} />;
  if (experiment === 'velocitySketch') return <Sketch {...props} />;
  return <CompareAreas {...props} />;
}

function Glide({ screen, onNext, onFastCheck }: Props) {
  const shot = usePuckPlayback(0);
  const [stage, setStage] = useState<'ready' | 'observe' | 'guess' | 'verify'>('ready');
  const [selection, setSelection] = useState<string>();
  const [rejected, setRejected] = useState<string>();
  const [from, to] = glideCheck.interval;
  const clue = readGlideChoice(rejected);
  const goal = stage === 'observe' ? from : to;

  function advance() {
    if (shot.playing) return shot.jump(goal);
    if (stage === 'ready') {
      setStage('observe');
      shot.play(0, from);
    } else if (stage === 'observe') {
      setStage('guess');
    } else if (stage === 'guess') {
      if (!selection || selection === rejected) return;
      const checked = readGlideChoice(selection);
      if (checked?.kind === 'retry') {
        feedback.wrong();
        setRejected(selection);
        return;
      }
      if (checked?.kind !== 'verified') return;
      feedback.right();
      setStage('verify');
      shot.play(from, to);
    } else onNext();
  }

  const prompt = stage === 'ready' ? screen.body
    : stage === 'observe' ? shot.playing ? 'Watch the puck reach the first mark.' : null
    : stage === 'guess' ? clue?.kind === 'retry' ? clue.clue : 'At the same speed, how far does the puck go?'
    : 'Correct. The shaded interval gives the extra distance.';
  const label = shot.playing ? 'Show the snapshot' : stage === 'ready' ? 'Glide for one second'
    : stage === 'observe' ? 'Try two more seconds' : stage === 'guess' ? rejected ? 'Check again' : 'Check distance' : screen.action;

  return <Frame footer={<MainButton label={label} resultStatus={stage === 'verify' && !shot.playing ? 'correct' : stage === 'guess' && selection && selection === rejected ? 'incorrect' : undefined}
    disabled={stage === 'guess' && (!selection || selection === rejected)} onPress={advance} />}>
    <View style={styles.stack}>
      <Title>{stage === 'guess' || stage === 'verify' ? 'Two more seconds' : screen.title}</Title>
      {(stage === 'ready' || stage === 'observe') && <PuckStage trip={glideTrial.trip} clock={shot.clock} time={shot.at} running={shot.playing} />}
      {(stage === 'guess' || stage === 'verify') &&
        <VelocityPlot trace={glideTrial} clock={shot.clock} area={stage === 'guess'} compact
          interval={stage === 'verify' ? { from, to, mode: 'verified' } : rejected ? { from, to, mode: 'retry' } : undefined} />}
      {prompt && <TeachingText announce>{prompt}</TeachingText>}
    </View>
    {stage === 'verify' && <View style={styles.stack}>
      {!shot.playing && <Formula>{glideCheck.formula}</Formula>}
      <PuckStage trip={glideTrial.trip} clock={shot.clock} time={shot.at} running={shot.playing}
        measuredFrom={shot.playing ? undefined : from} />
    </View>}
    {stage === 'ready' && onFastCheck && <ToolButton label="Try a fast check" onPress={onFastCheck} />}
    {stage === 'observe' && !shot.playing && <Formula>{`${from} s × ${glideTrial.trip.u} m/s = ${glideCheck.first} m`}</Formula>}
    {stage === 'guess' && <Options selection={selection} setSelection={setSelection}
      options={glideCheck.choices.map(value => ({ value: String(value), label: value + ' m' }))} />}
  </Frame>;
}

const directions = ['Left', 'Stopped', 'Right'] as const;
type Direction = typeof directions[number];

function ReadTheGraph({ screen, onNext }: Props) {
  const { height: probe, slope, area } = brakeGraph;
  const shot = usePuckPlayback(probe.time);
  const { height } = useWindowDimensions();
  const [step, setStep] = useState<'height' | 'slope' | 'area'>('height');
  const [picked, setPicked] = useState<Direction>();
  const [checked, setChecked] = useState(false);
  const right: Direction = probe.velocity > 0 ? 'Right' : probe.velocity < 0 ? 'Left' : 'Stopped';
  const solved = checked && picked === right;
  const checking = step === 'height';
  const answerStatus = checking && checked ? solved ? 'correct' : 'incorrect' : undefined;

  function advance() {
    if (checking) {
      if (!picked) return;
      if (!checked) {
        if (picked === right) feedback.right(); else feedback.wrong();
        setChecked(true);
      } else if (solved) {
        setStep('slope');
      } else {
        setPicked(undefined);
        setChecked(false);
      }
    } else if (step === 'slope') {
      setStep('area');
      shot.play(area.from, area.to);
    } else if (shot.playing) shot.jump(area.to);
    else onNext();
  }

  const prompt = checking ? solved ? 'Still moving right.' : checked ? 'Read the dot against zero.'
    : `At ${probe.time} s, which way?`
    : step === 'slope' ? 'Slope gives acceleration.' : 'Area gives displacement.';
  const cue = checking
    ? solved ? `${signed(probe.velocity, 0)} m/s is above zero.`
      : checked ? picked === 'Left' ? 'Downhill is not left. Is the dot below zero?'
        : 'A stop needs v = 0. Is the dot on the axis?'
      : 'Right is positive.'
    : step === 'slope' ? `${slope.from}–${slope.to} s: velocity falls by ${Math.abs(slope.rise)} m/s in ${slope.run} s.
Acceleration is ${signed(slope.acceleration, 0)} m/s².`
    : shot.playing ? 'Watch the space fill between the trace and zero.'
      : `${area.from}–${area.to} s: the triangle gives ${area.displacement} m to the right.`;
  const label = checking ? checked ? solved ? 'Why?' : 'Try again' : 'Check direction'
    : step === 'slope' ? 'See the area build' : shot.playing ? 'Show the finish' : screen.action;
  return <Frame stillContent settleOnOpen scrollToTop={checking ? 0 : step === 'slope' ? 1 : 2}
    footer={answerStatus
      ? <VerdictButton label={label} resultStatus={answerStatus} onPress={advance} />
      : <MainButton label={label} disabled={checking && !picked} onPress={advance} />}>
    <View key="graph-reading" style={styles.trace}>
      <Prompt compact>{prompt}</Prompt>
      {shot.playing && height >= 720 && <PuckStage trip={brakeRun.trip} clock={shot.clock} time={shot.at} running />}
      <VelocityPlot trace={brakeRun} clock={shot.clock} compact
        heightGuide={checking ? { time: probe.time, highlight: checked } : undefined}
        slope={step === 'slope' ? slope : undefined} area={step === 'area'}
        areaGuide={step === 'area' ? area : undefined} />
      <TeachingText announce>{cue}</TeachingText>
      {checking && !checked && <View style={styles.options}>
        {directions.map(option => <ToolButton key={option} label={option} selected={picked === option} toggle
          onPress={() => {
            if (picked === option) return;
            feedback.pick();
            setPicked(option);
          }} />)}
      </View>}
    </View>
  </Frame>;
}

const sketchTimes = [4, 6];
const initialPoint = { time: 0, speed: shuttleTrace.trip.u };

function Sketch({ screen, onNext }: Props) {
  const [points, setPoints] = useState([initialPoint]);
  const [selected, setSelected] = useState<number>();
  const [wrong, setWrong] = useState(false);
  const [turn, setTurn] = useState<string>();
  const [turnWrong, setTurnWrong] = useState(false);
  const [solved, setSolved] = useState(false);
  const time = sketchTimes[points.length - 1];
  const drawing = time !== undefined;

  function check() {
    if (solved) return onNext();
    if (drawing) {
      if (selected === undefined) return;
      if (selected !== tripVelocity(time, shuttleTrace.trip)) {
        feedback.wrong();
        setWrong(true);
        return;
      }
      setPoints([...points, { time, speed: selected }]);
      setSelected(undefined);
      setWrong(false);
      feedback.right();
    } else if (turn === '2') {
      setSolved(true);
      feedback.right();
    } else {
      setTurnWrong(true);
      feedback.wrong();
    }
  }

  return <Frame footer={<MainButton label={solved ? screen.action : drawing ? 'Check point' : 'Check reversal'}
    resultStatus={solved ? 'correct' : (drawing ? wrong : turnWrong) ? 'incorrect' : undefined}
    disabled={drawing ? selected === undefined || wrong : !turn || turnWrong} onPress={check} />}>
    <View style={styles.stack}>
      <Title>{drawing ? screen.title : 'Find the turn'}</Title>
      {drawing && <TeachingText>{screen.body}</TeachingText>}
    </View>
    <View style={styles.stack}>
      <VelocityPlot trace={shuttleTrace} sketch={drawing ? { points, time, selected, wrong, onPick: speed => {
        feedback.pick();
        setSelected(speed);
        setWrong(false);
      } } : undefined} />
      <TeachingText>{solved ? 'At 2 s the trace crosses zero and velocity changes from negative to positive.'
        : drawing ? wrong ? time === 4 ? 'Add 1 m/s each second, starting from −2 m/s.' : 'Acceleration is zero here. Keep the same height.'
          : `Plot the velocity at ${time} s.`
        : turnWrong ? 'Find where the trace crosses zero and changes sign.' : 'At what time does the shuttle reverse?'}</TeachingText>
    </View>
    {!drawing && !solved && <Options selection={turn} setSelection={value => { setTurn(value); setTurnWrong(false); }}
      options={[1, 2, 4].map(value => ({ value: String(value), label: value + ' s' }))} />}
  </Frame>;
}

function CompareAreas({ screen, onNext, compactAreasOnArrival }: Props) {
  const shot = usePuckPlayback(0);
  const [selection, setSelection] = useState<string>();
  const [answered, setAnswered] = useState(false);
  const [missed, setMissed] = useState(false);
  const [compared, setCompared] = useState(false);
  const [workedPart, setWorkedPart] = useState<'outward' | 'return'>('outward');
  const [finishPosition, setFinishPosition] = useState(false);
  const [eligible, setEligible] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [compact, setCompact] = useState(false);
  const [testing, setTesting] = useState(false);
  const run = signedPuckRun;
  const showTotals = compared || (compact && answered && !shot.playing);

  useEffect(() => {
    let active = true;
    // This is a read of the optional pilot only. Normal play never waits for it or writes to it.
    if (screen.id === 'turn' && compactAreasOnArrival) void loadAdaptiveVelocityPilotRaw()
      .then(raw => { if (active) setEligible(mayOfferCompactVelocityAreas(raw)); })
      .catch(() => { /* Keep the ordinary explanation if the pilot record cannot be read. */ });
    return () => { active = false; };
  }, [compactAreasOnArrival, screen.id]);

  function advance() {
    if (finishPosition) return setFinishPosition(false);
    if (shot.playing) return shot.jump(puckFinish);
    if (showTotals) return setTesting(true);
    if (answered) return workedPart === 'outward' ? setWorkedPart('return') : setCompared(true);
    if (selection !== 'right') {
      feedback.wrong();
      setSelection(undefined);
      setMissed(true);
      setUsedHint(true);
      setCompact(false);
      return;
    }
    feedback.right();
    setAnswered(true);
    shot.play(0, puckFinish);
  }

  if (testing) return <TrialRevision kind="areas" onNext={onNext} nextLabel={screen.action} />;

  const footer = finishPosition ? 'Back to the graph' : shot.playing ? 'Show the finish' : showTotals ? 'Try a stronger return' : !answered ? 'Check prediction'
    : workedPart === 'outward' ? 'Find the return area' : 'Compare the totals';

  return <Frame footer={<MainButton label={footer} resultStatus={shot.playing ? undefined : answered ? 'correct' : missed ? 'incorrect' : undefined}
    disabled={!selection} onPress={advance} />}>
    {finishPosition ? <View style={styles.stack}>
      <Title>Finish position</Title>
      <PuckStage trip={puckRun.trip} clock={shot.clock} time={shot.at} running={false} />
      <TeachingText>{`The puck finishes ${run.displacement} m to the right of its start.`}</TeachingText>
    </View> : <>
    <View style={styles.trace}>
      <Title>{!answered ? screen.title : shot.playing ? 'Follow the puck' : showTotals ? 'Compare the totals'
        : workedPart === 'outward' ? 'Area above zero' : 'Area below zero'}</Title>
      {shot.playing && <PuckStage trip={puckRun.trip} clock={shot.clock} time={shot.at} running />}
      <VelocityPlot trace={puckRun} clock={shot.clock} area={answered} compact />
    </View>
    {!answered ? <View style={styles.trace}>
      <TeachingText>{missed ? 'Compare the areas on each side of zero.' : screen.body}</TeachingText>
      <Options options={[{ value: 'left', label: 'Left of start' }, { value: 'zero', label: 'At start' }, { value: 'right', label: 'Right of start' }]}
        selection={selection} setSelection={value => { setSelection(value); setMissed(false); }} />
      {eligible && !usedHint && <View style={styles.stack}>
        {compact && <TeachingText>Keep the prediction and watch the run, then compare the two totals.</TeachingText>}
        <ToolButton label={compact ? 'Keep the worked areas' : 'Skip the worked areas'} selected={compact} onPress={() => setCompact(value => !value)} />
      </View>}
    </View>
      : !shot.playing && (showTotals ? <View style={styles.stack}>
        <TeachingText>{`Displacement: ${run.outward} − ${Math.abs(run.backward)} = +${run.displacement} m`}</TeachingText>
        <TeachingText>{`Distance: ${run.outward} + ${Math.abs(run.backward)} = ${run.distance} m`}</TeachingText>
        {compact && <ToolButton label="Show the worked areas" onPress={() => { setCompact(false); setCompared(false); setWorkedPart('outward'); }} />}
      </View> : <View style={styles.stack}>
        <TeachingText>{workedPart === 'outward' ? 'Use half the base times the height.' : 'Below zero counts towards the left.'}</TeachingText>
        <Formula>{workedPart === 'outward' ? `½ × 4 s × 4 m/s = ${run.outward} m` : `−(½ × 4 s × 2 m/s) = −${Math.abs(run.backward)} m`}</Formula>
      </View>)}
    {shot.reduced && answered && !shot.playing && (compact || (!compared && workedPart === 'outward')) &&
      <ToolButton label="See the puck at the finish" onPress={() => setFinishPosition(true)} />}
    </>}
  </Frame>;
}

function usePuckPlayback(start: number) {
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(start);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(start);
  const timing = useActiveTiming(clock);
  function jump(end: number) {
    timing.jump(end);
    setAt(end);
    setPlaying(false);
  }

  function play(from: number, to: number) {
    if (reduced) return jump(to);
    setPlaying(true);
    timing.play(from,to,Math.max(850,(to - from) * 395),() => {
      setAt(to);
      setPlaying(false);
    });
  }

  return { clock, playing, at, play, jump, reduced };
}

function Options({ selection, setSelection, options }: { selection?: string; setSelection: (value: string) => void; options: Option[] }) {
  return <View style={styles.options}>
    {options.map(option => <ToolButton key={option.value} label={option.label} selected={option.value === selection}
      onPress={() => { feedback.pick(); setSelection(option.value); }} />)}
  </View>;
}

function TeachingText({ children, announce = false }: { children: string; announce?: boolean }) {
  const { palette: p } = useTheme();
  return <Body accessibilityLiveRegion="polite" aria-live={announce ? 'polite' : undefined} style={[styles.copy, { color: p.ink }]}>{keepUnitsIn(children)}</Body>;
}

function Formula({ children }: { children: string }) {
  return <Body accessibilityLiveRegion="polite" style={styles.formula}>{keepUnitsIn(children)}</Body>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  trace: { gap: 8 },
  copy: { fontSize: 18, lineHeight: 26 },
  formula: { fontFamily: font.displaySemi, fontSize: 24, lineHeight: 31 },
  options: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
