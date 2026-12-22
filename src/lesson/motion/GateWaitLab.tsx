import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedReaction, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { PlayerActive } from '@/figures/anim';
import { isGatePick, type GateDraft, type GatePick } from '@/session/average-rule-draft';
import { keepUnitsIn } from '@/content/units';
import { cartWait, cartWaitCue, sampleCartWait } from '@/physics/cart-wait';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, useVerdictLock } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { useActiveTiming } from './active-timing';
import { trialComparison } from './compare-trials';
import { ToolButton } from './Controls';

const trial = trialComparison('speed');
const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedLine = Animated.createAnimatedComponent(Line);
const web = Platform.OS === 'web';
const playbackMsPerSecond = 400;
const startX = 43;
const finishX = 317;
const gateX = startX + (finishX - startX) * cartWait.original.change / cartWait.original.length;
const clockStart = 101;
const clockEnd = 269;
const ticks = Array.from({ length: cartWait.finish + 1 }, (_, s) => s);
type Phase = 'predict' | 'running' | 'paused' | 'result';
const clockReading = (n: number) => String(Number(n.toFixed(2)));

type GateProps = { onNext: () => void; nextLabel: string; saved: GateDraft; onDraft: (d: GateDraft) => void };

export function GateWaitLab({ onNext, nextLabel, saved, onDraft }: GateProps) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const { height } = useWindowDimensions();
  const active = useContext(PlayerActive) !== false;
  const initialTime = saved.phase === 'result' ? (saved.original ? cartWait.original.total : cartWait.finish)
    : saved.phase === 'paused' ? saved.at : 0;
  const clock = useSharedValue(initialTime);
  // A timing completion may run after several renders. Use the current parent
  // writer, never the older render that started the experiment.
  const writer = useRef(onDraft);
  useLayoutEffect(() => { writer.current = onDraft; }, [onDraft]);
  const [cue, setCue] = useState(() => cartWaitCue(0));
  useAnimatedReaction(() => cartWaitCue(clock.get()), (observed, previous) => {
    if (observed !== previous) scheduleOnRN(setCue, observed);
  });
  const timing = useActiveTiming(clock);
  const [picked, setPicked] = useState<GatePick | undefined>(saved.picked);
  const [phase, setPhase] = useState<Phase>(saved.phase);
  const [original, setOriginal] = useState(saved.phase === 'result' && saved.original);
  const [pausedAt, setPausedAt] = useState(initialTime);
  const current = useRef<Phase>(saved.phase);
  const advanced = useRef(false);

  function enter(next: Phase) {
    current.current = next;
    setPhase(next);
  }
  function finish() {
    if (current.current !== 'running' && current.current !== 'paused') return;
    timing.jump(cartWait.finish);
    enter('result');
    if (picked) writer.current({ phase: 'result', picked, original: false });
  }
  function play(from: number) {
    setCue(cartWaitCue(from));
    setOriginal(false);
    enter('running');
    if (reduced) finish();
    else {
      // A hard reload during playback returns to a playable snapshot, not an
      // unseen result. Backgrounding or opening Leave captures the later clock.
      if (picked) writer.current({ phase: 'paused', picked, at: from });
      timing.play(from, cartWait.finish, (cartWait.finish - from) * playbackMsPerSecond, finish);
    }
  }
  function pause() {
    if (current.current !== 'running') return;
    stillAt(clock.get());
  }
  function stillAt(time: number) {
    timing.jump(time);
    setPausedAt(time);
    enter('paused');
    if (picked) writer.current({ phase: 'paused', picked, at: time });
  }
  function resume() {
    if (current.current !== 'paused') return;
    if (!reduced) return play(pausedAt);
    if (pausedAt < cartWait.gateOpens) stillAt(cartWait.gateOpens);
    else finish();
  }

  useLayoutEffect(() => {
    if (reduced && current.current === 'running') finish();
  }, [reduced]);

  useLayoutEffect(() => {
    if (!active && current.current === 'running' && picked)
      writer.current({ phase: 'paused', picked, at: clock.get() });
  }, [active, clock, picked]);

  const ready = phase === 'result';
  const skipLocked = useVerdictLock(phase === 'running');
  const nextLocked = useVerdictLock(ready);
  const selection = trial.choices.find(([id]) => id === picked);
  const trip = cartWait.original;
  const result = original ? 'At 8 s the gate opens. One cart has finished.' : trial.explain(picked ?? '');
  const readings = trip.length + ' m ÷ ' + trip.total + ' s = ' + trip.mean + ' m/s\n'
    + trip.length + ' m ÷ ' + cartWait.finish + ' s = ' + cartWait.mean + ' m/s';
  const photo = sampleCartWait(pausedAt);
  const label = phase === 'predict' || (ready && original) ? 'Original run. 8 s'
    : ready ? '4 s at the gate. 12 s'
    : phase === 'paused' ? 'Clock at ' + clockReading(photo.t) + ' s. Original cart at ' + clockReading(photo.original)
      + ' m. Delayed cart at ' + clockReading(photo.delayed) + ' m.'
    : 'Both carts, one clock. The second cart waits at the gate.';

  const advance = () => {
    // A second tap on the old primary button is not a request to skip or advance.
    if (phase !== current.current) return;
    if (phase === 'predict' && picked) {
      feedback.reveal();
      play(0);
    } else if (phase === 'running' || phase === 'paused') {
      finish();
    } else if (phase === 'result' && !advanced.current) {
      advanced.current = true;
      onNext();
    }
  };
  return <Frame center stillContent settleOnOpen footer={<MainButton label={phase === 'predict' ? trial.action : ready ? nextLabel : 'Show result'}
    disabled={(phase === 'predict' && !picked) || skipLocked || nextLocked}
    resultStatus={ready && picked ? picked === trial.answer ? 'correct' : 'incorrect' : undefined}
    keepToneWhenDisabled={skipLocked || nextLocked} onPress={advance}/>}>
    {height > 700 && <Title key="title">{trial.title}</Title>}
    <Tracks key="tracks" clock={clock} label={label} preview={phase === 'predict'}
      pausedAt={phase === 'paused' ? pausedAt : undefined} />
    {phase === 'predict' ? <View key="prediction" style={styles.group}>
      <Body accessibilityRole="header">{keepUnitsIn(trial.prompt)}</Body>
      <View style={styles.tools}>
        {trial.choices.map(([id, choice]) => <ToolButton key={id} label={choice} selected={id === picked} toggle
          onPress={() => { if (current.current === 'predict' && isGatePick(id)) {
            feedback.pick(); setPicked(id); writer.current({ phase: 'predict', picked: id });
          } }}/>)}
      </View>
    </View> : ready ? <>
      <View key="result" style={styles.group}>
        <Text accessibilityLiveRegion="polite" style={[styles.verdict, { color: p.ink }]}>
          {picked === trial.answer ? 'Your prediction fits' : 'You chose: ' + selection?.[1]}
        </Text>
        <Body style={styles.readings} accessibilityLabel={'Original run: ' + readings.replace('\n', '. With the wait: ')}>
          {keepUnitsIn(readings)}
        </Body>
        <Body style={styles.reason} accessibilityLiveRegion="polite">{keepUnitsIn(result)}</Body>
      </View>
      <View key="result-tools" style={styles.tools}>
        <ToolButton label="Replay" onPress={() => {
          if (current.current !== 'result') return;
          feedback.pick();
          setOriginal(false);
          if (reduced) stillAt(cartWait.original.first);
          else play(0);
        }}/>
        <ToolButton label={original ? 'Show change' : 'Show original'} onPress={() => {
          if (current.current !== 'result') return;
          feedback.pick();
          timing.jump(original ? cartWait.finish : cartWait.original.total);
          setOriginal(!original);
          if (picked) writer.current({ phase: 'result', picked, original: !original });
        }}/>
      </View>
    </> : <View key="playback" style={styles.group}>
      <Body testID="gate-wait-cue" accessibilityLiveRegion="polite" style={styles.reason}>
        {keepUnitsIn(phase === 'paused' ? cartWaitCue(pausedAt) : cue)}
      </Body>
      <View style={styles.tools}>
        {phase === 'paused'
          ? <ToolButton label={reduced ? 'Next snapshot' : 'Resume'} onPress={resume}/>
          : <ToolButton label="Pause" onPress={pause}/>}
      </View>
    </View>}
  </Frame>;
}

function Tracks({ clock, label, preview, pausedAt }: {
  clock: SharedValue<number>; label: string; preview: boolean; pausedAt?: number;
}) {
  const { palette: p, dark } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const clockMotion = useAnimatedProps(() => {
    const x = clockStart + (clockEnd - clockStart) * sampleCartWait(clock.get()).t / cartWait.finish;
    return { x1: x, x2: x };
  });
  const gateMotion = useAnimatedProps(() => ({ opacity: sampleCartWait(clock.get()).atGate ? 1 : 0 }));
  const waitStart = clockStart + (clockEnd - clockStart) * cartWait.original.first / cartWait.finish;
  const waitMotion = useAnimatedProps(() => {
    const t = Math.min(cartWait.gateOpens, Math.max(cartWait.original.first, clock.get()));
    return { x2: clockStart + (clockEnd - clockStart) * t / cartWait.finish };
  });
  const labels = { fontFamily: font.bodySemi, fontSize: 19, fill: p.ink };
  return <View testID="gate-wait-scene" accessible accessibilityRole="image" accessibilityLabel={label}
    style={[styles.paper, { backgroundColor: p.paper }]}>
    <Svg width="100%" height="100%" viewBox="0 0 360 160" aria-hidden>
      <SvgText x={14} y={22} {...labels}>Original</SvgText>
      <SvgText x={14} y={80} {...labels}>With wait</SvgText>
      <SvgText x={gateX} y={22} textAnchor="middle" {...labels}>Gate</SvgText>
      <SvgText x={finishX} y={22} textAnchor="middle" {...labels}>36 m</SvgText>
      {[47, 105].map(y => <G key={y}>
        <Rect x={22} y={y - 15} width={317} height={30} rx={11} fill={p.page} />
        <Line x1={startX} x2={finishX} y1={y} y2={y} stroke={p.lineStrong} strokeWidth={2} strokeDasharray="3 5"/>
      </G>)}
      <Line testID="gate-wait-finish" x1={finishX} x2={finishX} y1={31} y2={120} stroke={p.lineStrong} strokeWidth={2} strokeDasharray="3 4" />
      <Line testID="gate-wait-gate" x1={gateX} x2={gateX} y1={31} y2={120} stroke={p.lineStrong} strokeWidth={2} strokeDasharray="3 4" />
      <AnimatedLine x1={gateX + 15} x2={gateX + 15} y1={91} y2={118}
        animatedProps={gateMotion} stroke={teal.edge} strokeWidth={4} strokeLinecap="round" />
      <Cart clock={clock} y={47} color={blue.edge} light={blue.fill} />
      <Cart clock={clock} y={105} color={teal.edge} light={teal.fill} delayed />
      <SvgText x={14} y={148} {...labels}>{preview ? 'Original run' : 'Clock'}</SvgText>
      {!preview && <>
        <Line x1={clockStart} x2={clockEnd} y1={142} y2={142} stroke={p.lineStrong} strokeWidth={2} strokeLinecap="round"/>
        <AnimatedLine testID="gate-wait-elapsed" x1={waitStart} x2={waitStart} y1={142} y2={142}
          animatedProps={waitMotion} stroke={teal.edge} strokeWidth={5} />
        <AnimatedLine testID="gate-wait-clock-hand" x1={clockStart} x2={clockStart} y1={134} y2={150}
          animatedProps={clockMotion} stroke={p.ink} strokeWidth={3} strokeLinecap="round"/>
      </>}
      {preview || pausedAt !== undefined ? <SvgText testID={preview ? undefined : 'gate-wait-paused-clock'}
        x={312} y={148} textAnchor="middle" {...labels} fontSize={23}>{preview ? cartWait.original.total + ' s' : clockReading(pausedAt!) + ' s'}</SvgText>
        : ticks.map(seconds => <Digit key={seconds} clock={clock} second={seconds} color={p.ink}/>)}
    </Svg>
  </View>;
}

function Cart({ clock, y, color, light, delayed = false }:
  { clock: SharedValue<number>; y: number; color: string; light: string; delayed?: boolean }) {
  const motion = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const frame = sampleCartWait(clock.get());
    const x = startX + (finishX - startX) * (delayed ? frame.delayed : frame.original) / cartWait.original.length;
    return web ? { transform: 'translate(' + x + ' ' + y + ')' } : { matrix: [1, 0, 0, 1, x, y] };
  });
  return <AnimatedG testID={delayed ? 'gate-wait-delayed-cart' : 'gate-wait-original-cart'} animatedProps={motion}
    transform={'translate(' + startX + ' ' + y + ')'}>
    <Path d="M-14 3V-5Q-14-8-10-8H4L12-3L14 1V6H-14Z" fill={color}/>
    <Path d="M-3-6H4L10-2H-3Z" fill={light}/>
    <Circle cx={-8} cy={7} r={3.1} fill={color}/><Circle cx={8} cy={7} r={3.1} fill={color}/>
  </AnimatedG>;
}

function Digit({ clock, second, color }: { clock: SharedValue<number>; second: number; color: string }) {
  const opacity = useAnimatedProps(() => ({ opacity: Math.floor(clock.get() + 0.0001) === second ? 1 : 0 }));
  return <AnimatedG testID={'gate-wait-clock-' + second} opacity={second === 0 ? 1 : 0} animatedProps={opacity}>
    <SvgText x={317} y={148} textAnchor="middle" fill={color} fontFamily={font.bodyBold} fontSize={23}>{second + ' s'}</SvgText>
  </AnimatedG>;
}

const styles = StyleSheet.create({
  paper: { width: '100%', aspectRatio: 360 / 160, maxHeight: 180, borderRadius: radius.m, overflow: 'hidden' },
  group: { gap: 7 },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  verdict: { fontFamily: font.bodyBold, fontSize: 18, lineHeight: 23 },
  reason: { fontSize: 18, lineHeight: 24 },
  readings: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 25 },
});
