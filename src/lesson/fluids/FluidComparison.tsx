import { useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg from 'react-native-svg';
import type { ExploreScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { useFrame } from '@/figures/anim';
import { DunkFigure, DUNK_VB } from '@/figures/DunkFigure';
import { TubeFigure, TUBE_VB } from '@/figures/TubeFigure';
import { fixed, sig } from '@/physics/format';
import { shuffled } from '@/session/shuffle';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { Slider } from '@/ui/Slider';
import { feedback } from '@/ui/feedback';
import { OptionCard, OptionList, useReducedMotionPref, VerdictButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { ToolButton } from '../motion/Controls';
import { Body, Prompt } from '../text';
import { depthTrial, distance, warmTrial, WARM_REPLAY_SPEED, type FluidComparison as Trial } from './comparison-trial';

const stages = ['observe', 'reference-run', 'reference', 'predict', 'test-run', 'result', 'why', 'free'] as const;
type Stage = typeof stages[number];

export function FluidComparison({ trial, screen, onNext }: { trial: Trial; screen: ExploreScreen; onNext: () => void }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const { width, height } = useWindowDimensions();
  const short = width <= 520 && height <= 680;
  const reduced = useReducedMotionPref();
  const [stage, setStage] = useState<Stage>('observe');
  const [setting, setSetting] = useState(screen.slider.start ?? trial.first);
  const [picked, setPicked] = useState<string | null>(null);
  const [misses, setMisses] = useState<string[]>([]);
  const [fraction, setFraction] = useState(0);
  const current = useRef(0);
  const prediction = useRef<ComponentRef<typeof View>>(null);
  const depth = trial.kind === 'depth';
  const options = useMemo(() => shuffled(screen.question.options, screen.id), [screen]);
  const pick = options.find(o => o.id === picked);
  const running = stage === 'reference-run' || stage === 'test-run';
  const checked = stage === 'result' || stage === 'why' || stage === 'free';
  const right = checked && !!pick?.correct;
  const status = checked ? (right ? 'correct' : 'incorrect') : undefined;
  const reference = stage === 'observe' || stage === 'reference' || stage === 'reference-run';
  const isFree = stage === 'free';
  const from = reference ? trial.first : trial.second;
  const to = trial.kind === 'warm' ? warmTrial(trial.fig, from, 1).replaySeconds : 0.58;
  const figureSize = short ? (stage === 'result' ? 143 : depth ? 154 : 174) : width <= 520 ? 188 : 248;

  function finish(which: 'reference-run' | 'test-run') {
    setFraction(1);
    if (which === 'reference-run') {
      setStage('reference');
    } else {
      if (pick?.correct) feedback.right();
      else if (pick) {
        feedback.wrong();
        setMisses(prev => [...prev, pick.id]);
      }
      setStage('result');
    }
  }

  function run(which: 'reference-run' | 'test-run') {
    if (reduced) { finish(which); return; }
    current.current = 0;
    setFraction(0);
    setStage(which);
  }

  useFrame(running, dt => {
    current.current = Math.min(1, current.current + dt / to);
    if (current.current === 1) {
      finish(stage === 'reference-run' ? 'reference-run' : 'test-run');
      return false;
    }
    setFraction(current.current);
  }, stage);
  // A preference change mid-test should settle the same run rather than
  // leaving the student with a disabled footer until another gesture.
  useLayoutEffect(() => {
    if (reduced && running) finish(stage === 'reference-run' ? 'reference-run' : 'test-run');
  }, [reduced, stage]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || stage !== 'predict' || !(prediction.current instanceof HTMLElement)) return;
    const container = prediction.current;
    const frame = requestAnimationFrame(() => {
      if (document.activeElement?.matches(':focus-visible') || document.activeElement === document.body) {
        container.querySelector<HTMLElement>('[role="radio"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [stage]);

  const formattedDepth = (v: number) => keepUnits(`${fixed(v, 1)} cm`);
  const formattedTemp = (v: number) => keepUnits(`${fixed(v, 0)} °C`);
  const measure = depth ? formattedDepth : formattedTemp;
  const depthEvidence = trial.kind === 'depth' ? depthTrial(trial.fig, trial.first) : undefined;
  const referenceText = trial.kind === 'depth' && depthEvidence
    ? `At ${trial.first} cm: ${sig(depthEvidence.overflow)} cm³ spilled · meter ${sig(depthEvidence.meter)} N.`
    : trial.kind === 'warm' ? `At ${trial.first} °C: ${fixed(warmTrial(trial.fig, trial.first, 1).total, 2)} s over ${distance} cm.` : '';
  const resultText = trial.kind === 'depth' ? 'Same readings at 6 cm'
    : `At ${trial.second} °C: ${fixed(warmTrial(trial.fig, trial.second, 1).total, 2)} s over ${distance} cm.`;

  const rig = trial.kind === 'depth' ? (
    <Svg width="100%" height={figureSize} viewBox={`0 0 ${DUNK_VB.w} ${DUNK_VB.h}`}>
      <DunkFigure fig={stage === 'test-run' ? { ...trial.fig, reading: 'afterCheck', overflow: 'afterCheck' } : trial.fig} guided={!isFree} focusWaterline={reference}
        live={isFree || stage === 'observe' ? setting : stage === 'test-run'
          ? trial.first + (trial.second - trial.first) * fraction : from} />
    </Svg>
  ) : (
    <Svg width="100%" height={figureSize} viewBox={`0 0 ${TUBE_VB.w} ${TUBE_VB.h}`}>
      {isFree ? <TubeFigure fig={trial.fig} live={setting} playing={false} still />
        : <TubeFigure guidedTimer={WARM_REPLAY_SPEED} fig={{ ...trial.fig, panel: 'timing', T: from,
          at: warmTrial(trial.fig, from, stage === 'observe' ? 0 : running ? fraction : 1).at }}
          playing={false} />}
    </Svg>
  );

  const ruler = (cap: number) => (
    <View style={s.ruler}>
      <View style={s.track}><Slider {...screen.slider} max={cap} compact
        value={setting} format={measure} onChange={(v: number) => {
          feedback.step((v - screen.slider.min) / (cap - screen.slider.min));
          setSetting(v);
        }} /></View>
      <Text style={[s.measurement, { color: p.ink }]}>{measure(setting)}</Text>
    </View>
  );

  const liveRig = (label: string, withRuler = false, detail?: string) => (
    <View style={s.focus}>
      <Prompt>{keepUnits(label)}</Prompt>
      <View style={[s.rig, { backgroundColor: p.paper }]}>{rig}</View>
      {withRuler && ruler(isFree ? screen.slider.max : trial.first)}
      {detail && <Body accessibilityLiveRegion="polite" style={s.cue}>{keepUnits(detail)}</Body>}
    </View>
  );

  const footer = <VerdictButton key={stage}
    label={stage === 'observe' ? (depth ? 'Predict at 6 cm' : 'Time it at 20 °C')
      : running ? 'Measuring…' : stage === 'reference' ? 'Predict at 30 °C'
      : stage === 'predict' ? 'Test my prediction' : stage === 'result' ? (right ? 'Why?' : 'Try again')
      : isFree ? 'Back to the explanation' : 'Continue'}
    disabled={running || (stage === 'observe' && depth && setting !== trial.first) || (stage === 'predict' && !picked)}
    resultStatus={status}
    onPress={() => {
      if (stage === 'observe') {
        if (depth && setting === trial.first) setStage('predict');
        else if (!depth) run('reference-run');
      } else if (stage === 'reference') setStage('predict');
      else if (stage === 'predict' && picked) run('test-run');
      else if (stage === 'result') {
        if (right) setStage('why');
        else { setPicked(null); setStage('predict'); }
      } else if (stage === 'free') setStage('why');
      else if (stage === 'why') onNext();
    }} />;

  return <Frame footer={footer} scrollToTop={stages.indexOf(stage)}
    nextPartStatus={status} settleOnOpen stillContent>
    {stage === 'observe' && liveRig(depth ? 'Match the block’s top to the waterline.' : 'Watch the ball’s centre cross both bands.', depth)}
    {running && liveRig(depth ? 'Lowering to 6 cm…' : `Timing the ${distance} cm gap…`)}
    {stage === 'reference' && liveRig(referenceText)}
    {stage === 'predict' && <View ref={prediction} style={s.question}>
      <Prompt>{keepUnits(depth ? 'At 6 cm, what will the two readings be?' : 'At 30 °C, how long will the same 10 cm take?')}</Prompt>
      <Body style={[s.cue, { color: c.text }]}>{keepUnits(referenceText)}</Body>
      <OptionList>
        {options.map(o => <OptionCard key={o.id} label={keepUnits(o.label)} checked={picked === o.id}
          state={misses.includes(o.id) ? 'wrong' : picked === o.id ? 'selected' : 'idle'}
          disabled={misses.includes(o.id)} onPress={() => { feedback.pick(); setPicked(o.id); }} />)}
      </OptionList>
    </View>}
    {stage === 'result' && liveRig(resultText, false, right ? referenceText : depth
      ? 'The whole block was already under at 4 cm.'
      : referenceText)}
    {stage === 'why' && <Prompt>{depth ? 'Fully submerged' : 'Same gap, shorter time'}</Prompt>}
    {stage === 'why' && (depthEvidence ? <>
      <Body style={s.cue}>{keepUnits(`The block displaces **${sig(depthEvidence.overflow)} cm³** at both depths. Both water pushes grow equally: upthrust stays **${fixed(depthEvidence.upthrust, 3)} N**.`)}</Body>
      <Body style={s.cue}>{keepUnits(`The string supports the other **${sig(depthEvidence.meter)} N**. Next: what supports a floating box with no string?`)}</Body>
    </> : <Body style={s.cue}>Warmer glycerol is less viscous. The ball must fall faster to get the same drag, so it crosses the gap in less time.</Body>)}
    {stage === 'why' && <ToolButton label={depth ? 'Explore other depths' : 'Explore other temperatures'}
      onPress={() => { setSetting(trial.second); setStage('free'); }} />}
    {isFree && liveRig(depth ? 'Compare partial and full submersion.' : 'Compare the bead with the 20 °C ring.', true)}
  </Frame>;
}

const s = StyleSheet.create({
  focus: { gap: 8 },
  question: { gap: 12 },
  rig: { overflow: 'hidden', borderRadius: 16 },
  ruler: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  track: { flex: 1, minWidth: 0 },
  measurement: { fontFamily: font.bodySemi, fontVariant: ['tabular-nums'], fontSize: 17, lineHeight: 24 },
  cue: { fontSize: 17, lineHeight: 23 },
});
