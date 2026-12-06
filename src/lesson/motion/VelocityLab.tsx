import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { cancelAnimation, Easing, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { keepUnitsIn } from '@/content/units';
import type { LabScreen, VelocityExperiment } from '@/content/types';
import { tripDisplacement, tripVelocity } from '@/physics/kinematics';
import { brakeRun, glideTrial, puckFinish, puckRun, shuttleTrace, signedPuckRun } from '@/physics/velocity-puck';
import { mayOfferCompactVelocityAreas } from '@/practice/adaptive-velocity-scene';
import { loadAdaptiveVelocityPilotRaw } from '@/session/storage';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { Rise, useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';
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
  const [missed, setMissed] = useState(false);
  const firstStep = tripDisplacement(0, 1, glideTrial.trip);
  const extra = tripDisplacement(1, 3, glideTrial.trip);
  const goal = stage === 'observe' ? 1 : 3;

  function advance() {
    if (shot.playing) return shot.jump(goal);
    if (stage === 'ready') {
      setStage('observe');
      shot.play(0, 1);
    } else if (stage === 'observe') {
      setStage('guess');
    } else if (stage === 'guess') {
      if (selection !== String(extra)) {
        feedback.wrong();
        setSelection(undefined);
        setMissed(true);
        return;
      }
      feedback.right();
      setMissed(false);
      setStage('verify');
      shot.play(1, 3);
    } else onNext();
  }

  const prompt = stage === 'ready' ? screen.body
    : stage === 'observe' ? shot.playing ? 'Watch the puck reach the first mark.' : `In one second it went ${firstStep} m right.`
    : stage === 'guess' ? missed ? 'Look only at the two extra seconds. Each one adds the same distance.' : 'It keeps the same speed. How much farther in two more seconds?'
    : shot.playing ? 'Watch the extra area build as the puck moves.' : `The extra area gives the extra ${extra} m.`;
  const label = shot.playing ? 'Show the snapshot' : stage === 'ready' ? 'Glide for one second'
    : stage === 'observe' ? 'Try two more seconds' : stage === 'guess' ? 'Check distance' : screen.action;

  return <Frame footer={<MainButton label={label} disabled={stage === 'guess' && !selection} onPress={advance} />}>
    <View style={styles.stack}>
      <Title>{screen.title}</Title>
      <PuckStage trip={glideTrial.trip} clock={shot.clock} time={shot.at} running={shot.playing} />
      <TeachingText>{prompt}</TeachingText>
      {stage !== 'ready' && (stage !== 'observe' || !shot.playing) && <Rise>
        <VelocityPlot trace={glideTrial} clock={shot.clock} area compact />
      </Rise>}
    </View>
    {stage === 'ready' && onFastCheck && <ToolButton label="Try a fast check" onPress={onFastCheck} />}
    {stage === 'observe' && !shot.playing && <Formula>{`1 s × 2 m/s = ${firstStep} m`}</Formula>}
    {stage === 'guess' && <Options selection={selection} setSelection={value => { setSelection(value); setMissed(false); }}
      options={[2, 4, 6].map(value => ({ value: String(value), label: value + ' m' }))} />}
    {stage === 'verify' && !shot.playing && <Formula>{`2 s × 2 m/s = ${extra} m`}</Formula>}
  </Frame>;
}

function ReadTheGraph({ screen, onNext }: Props) {
  const shot = usePuckPlayback(3);
  const [step, setStep] = useState<'height' | 'slope' | 'area'>('height');
  const label = step === 'height' ? 'Read the slope' : step === 'slope' ? 'See the area build'
    : shot.playing ? 'Show the finish' : screen.action;
  function advance() {
    if (step === 'height') setStep('slope');
    else if (step === 'slope') {
      setStep('area');
      shot.play(0, 4);
    } else if (shot.playing) shot.jump(4);
    else onNext();
  }

  return <Frame footer={<MainButton label={label} onPress={advance} />}>
    <View style={styles.stack}>
      <Title>{screen.title}</Title>
      <PuckStage trip={brakeRun.trip} clock={shot.clock} time={shot.at} running={shot.playing} />
      <VelocityPlot trace={brakeRun} clock={shot.clock} heightGuide={step === 'height'} slope={step === 'slope'} area={step === 'area'} />
      <Rise key={step}>
        <View style={styles.stack}>
          <Formula>{step === 'height' ? 'Height gives velocity' : step === 'slope' ? 'Slope gives acceleration' : 'Area gives displacement'}</Formula>
          <TeachingText>{step === 'height' ? 'At 3 s the trace is at +2 m/s. The puck is moving right.'
            : step === 'slope' ? 'From 2 to 4 s the velocity falls by 4 m/s. The slope is −2 m/s². The puck still moves right.'
            : shot.playing ? 'The area grows as the puck covers more ground.' : 'The triangle gives 8 m to the right. Area below zero would count in the opposite direction.'}</TeachingText>
        </View>
      </Rise>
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
    disabled={drawing ? selected === undefined || wrong : !turn || turnWrong} onPress={check} />}>
    <View style={styles.stack}>
      <Title>{screen.title}</Title>
      <TeachingText>{screen.body}</TeachingText>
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
  const [eligible, setEligible] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [compact, setCompact] = useState(false);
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
    if (shot.playing) return shot.jump(puckFinish);
    if (showTotals) return onNext();
    if (answered) return setCompared(true);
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

  return <Frame footer={<MainButton label={shot.playing ? 'Show the finish' : showTotals ? screen.action : answered ? 'Compare the totals' : 'Check prediction'}
    disabled={!selection} onPress={advance} />}>
    <View style={styles.stack}>
      <Title>{screen.title}</Title>
      <PuckStage trip={puckRun.trip} clock={shot.clock} time={shot.at} running={shot.playing} />
      <TeachingText>{answered ? shot.playing ? 'Follow the two areas as the puck moves.' : `It went ${run.outward} m right and ${Math.abs(run.backward)} m back.`
        : missed ? 'The two parts take the same time. Compare how tall they are on each side of zero.' : screen.body}</TeachingText>
      <VelocityPlot trace={puckRun} clock={shot.clock} area={answered} compact />
    </View>
    {!answered ? <View style={styles.stack}>
      <Options options={[{ value: 'left', label: 'Left of start' }, { value: 'zero', label: 'At start' }, { value: 'right', label: 'Right of start' }]}
        selection={selection} setSelection={value => { setSelection(value); setMissed(false); }} />
      {eligible && !usedHint && <View style={styles.stack}>
        {compact && <TeachingText>Keep the prediction and watch the run, then compare the two totals.</TeachingText>}
        <ToolButton label={compact ? 'Keep the worked areas' : 'Skip the worked areas'} selected={compact} onPress={() => setCompact(value => !value)} />
      </View>}
    </View>
      : !shot.playing && (showTotals ? <View style={styles.stack}>
        <View><TeachingText>Displacement</TeachingText><Formula>{`${run.outward} − ${Math.abs(run.backward)} = +${run.displacement} m`}</Formula></View>
        <View><TeachingText>Distance</TeachingText><Formula>{`${run.outward} + ${Math.abs(run.backward)} = ${run.distance} m`}</Formula></View>
        {compact && <ToolButton label="Show the worked areas" onPress={() => { setCompact(false); setCompared(false); }} />}
      </View> : <View style={styles.stack}>
        <TeachingText>Each triangle is half its base times its height.</TeachingText>
        <Formula>{`Right: ½ × 4 s × 4 m/s = ${run.outward} m`}</Formula>
        <Formula>{`Left: ½ × 4 s × 2 m/s = ${Math.abs(run.backward)} m`}</Formula>
      </View>)}
  </Frame>;
}

function usePuckPlayback(start: number) {
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(start);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState(start);
  const request = useRef(0);

  useEffect(() => () => {
    request.current++;
    cancelAnimation(clock);
  }, [clock]);

  function arrive(end: number, id: number) {
    if (id !== request.current) return;
    setAt(end);
    setPlaying(false);
  }

  function jump(end: number) {
    request.current++;
    cancelAnimation(clock);
    clock.set(end);
    setAt(end);
    setPlaying(false);
  }

  function play(from: number, to: number) {
    if (reduced) return jump(to);
    const id = ++request.current;
    setPlaying(true);
    clock.set(from);
    clock.set(withTiming(to, { duration: Math.max(850, (to - from) * 395), easing: Easing.linear },
      done => { if (done) scheduleOnRN(arrive, to, id); }));
  }

  return { clock, playing, at, play, jump };
}

function Options({ selection, setSelection, options }: { selection?: string; setSelection: (value: string) => void; options: Option[] }) {
  return <View style={styles.options}>
    {options.map(option => <ToolButton key={option.value} label={option.label} selected={option.value === selection}
      onPress={() => { feedback.pick(); setSelection(option.value); }} />)}
  </View>;
}

function TeachingText({ children }: { children: string }) {
  const { palette: p } = useTheme();
  return <Body accessibilityLiveRegion="polite" style={[styles.copy, { color: p.ink }]}>{keepUnitsIn(children)}</Body>;
}

function Formula({ children }: { children: string }) {
  return <Body accessibilityLiveRegion="polite" style={styles.formula}>{keepUnitsIn(children)}</Body>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  copy: { fontSize: 18, lineHeight: 26 },
  formula: { fontFamily: font.displaySemi, fontSize: 24, lineHeight: 31 },
  options: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
