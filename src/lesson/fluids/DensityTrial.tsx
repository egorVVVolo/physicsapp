import { useContext, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedProps, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Option, TankFig } from '@/content/types';
import { PlayerActive, SheetVisible } from '@/figures/anim';
import { HULL } from '@/figures/fluids-layout';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { VerdictButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { ToolButton } from '../motion/Controls';
import { useActiveTiming } from '../motion/active-timing';
import { Body, Title } from '../text';
import { densityDrop, densityExperiment, sampleDensityReplay } from './density-trial';

type Props = { fig: TankFig; forecast: Pick<Option, 'id' | 'label'>; onNext: () => void };
type Mode = 'before' | 'airborne' | 'playing' | 'paused' | 'settled';
type Trial = ReturnType<typeof densityExperiment>;

const W = 324, H = 238, left = 38, floor = 215, k = 8.15;
const web = Platform.OS === 'web';
const Wet = Animated.createAnimatedComponent(Rect);
const Waterline = Animated.createAnimatedComponent(Line);
const BodyGroup = Animated.createAnimatedComponent(G);
function X(cm: number) { 'worklet'; return left + k * cm; }
function Y(cm: number) { 'worklet'; return floor - k * cm; }
type AnimatedPosition = { transform?: string; matrix?: number[] };
function translate(x: number, y: number): AnimatedPosition {
  'worklet';
  return web ? { transform: 'translate(' + x + ' ' + y + ')' } : { matrix: [1, 0, 0, 1, x, y] };
}

export function DensityTrial(props: Props) {
  const player = useContext(PlayerActive);
  const [visible, reportVisibility] = useState(false);
  const active = player !== false && visible;
  return <PlayerActive.Provider value={active}>
    <DensityControls {...props} active={active} reportVisibility={reportVisibility} />
  </PlayerActive.Provider>;
}

function DensityControls({ fig, forecast, onNext, active, reportVisibility }: Props & {
  active: boolean; reportVisibility: (visible: boolean) => void;
}) {
  const reduced = useReducedMotionPref();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const [reviewDiagram, setReviewDiagram] = useState(0);
  const firstRun = useRef(false);
  const trial = useMemo(() => densityExperiment(fig), [fig]);
  const [mode, setMode] = useState<Mode>(reduced ? 'settled' : 'before');
  const clock = useSharedValue(reduced ? densityDrop.end : 0);
  const timing = useActiveTiming(clock);

  function seek(next: 'before' | 'airborne' | 'settled') {
    setReviewDiagram(value => value + 1);
    timing.jump(next === 'before' ? 0 : next === 'airborne' ? densityDrop.liftAt + densityDrop.liftTime : densityDrop.end);
    setMode(next);
  }
  function run(start: number) {
    const end = densityDrop.end;
    setMode('playing');
    timing.play(start, end, (end - start) * 1000, () => setMode('settled'));
  }
  useLayoutEffect(() => {
    if (active && !firstRun.current) {
      firstRun.current = true;
      if (!reduced) run(0);
    }
    if (reduced && (mode === 'playing' || mode === 'paused')) seek('settled');
  }, [active, reduced, mode]);

  function transport() {
    feedback.pick();
    if (mode === 'playing') {
      timing.jump(clock.get());
      setMode('paused');
    } else {
      setReviewDiagram(value => value + 1);
      run(mode === 'paused' ? clock.get() : 0);
    }
  }
  const outcome = 'It settles ' + (trial.relation === 'on' ? 'at' : trial.relation) + ' the mark.';
  const report = mode === 'settled' ? (trial.relation === 'below' && forecast.id === 'rise'
    ? 'Below the mark, not above.' : outcome)
    : mode === 'before' ? 'The lines coincide.'
      : mode === 'airborne' ? 'The lighter boat rises.'
        : 'Watch the two lines.';
  const choice = forecast.id === 'rise' ? 'You expected a rise.'
    : forecast.id === 'fall' ? 'You expected a fall.'
      : forecast.id === 'same' ? 'You expected no change.' : 'You weren’t sure.';
  const controls = (<View style={styles.controls}>
      {reduced ? <>
        <ToolButton toggle selected={mode === 'before'} label="On deck" onPress={() => { feedback.pick(); seek('before'); }} />
        <ToolButton toggle selected={mode === 'airborne'} label="In the air" onPress={() => { feedback.pick(); seek('airborne'); }} />
        <ToolButton toggle selected={mode === 'settled'} label="At bottom" onPress={() => { feedback.pick(); seek('settled'); }} />
      </> : <>
        <ToolButton label={mode === 'playing' ? 'Pause drop' : mode === 'paused' ? 'Resume drop' : 'Replay drop'}
          onPress={transport} />
        <ToolButton toggle selected={mode === 'before'} label="Before drop"
          onPress={() => { feedback.pick(); seek('before'); }} />
      </>}
    </View>);
  const heading = <View key="heading" style={styles.title}>
    <Title>The waterline</Title>
    <Body>{choice}</Body>
  </View>;
  const picture = <DensityInstrument key="apparatus" trial={trial} mode={mode} clock={clock} reportVisibility={reportVisibility} />;
  return <View testID="density-trial" style={styles.trial}>
    <Frame stillContent settleOnOpen scrollToTop={reviewDiagram} footer={null}
      answerFooter={<VerdictButton label="Continue to overflow" onPress={onNext} />}>
      {landscape ? picture : <View key="scene" style={styles.scene}>{heading}{picture}</View>}
      {landscape && heading}
      <View key="controls" style={styles.instrument}>
        {landscape && <Body>Dashed line: the start.</Body>}
        {controls}
      </View>
      <Body key="observation" style={styles.status} accessibilityLiveRegion="polite">{report}</Body>
    </Frame>
  </View>;
}

function DensityInstrument({ trial, mode, clock, reportVisibility }: {
  trial: Trial; mode: Mode; clock: SharedValue<number>; reportVisibility: (visible: boolean) => void;
}) {
  const visible = useContext(SheetVisible);
  useLayoutEffect(() => { reportVisibility(visible); }, [visible, reportVisibility]);
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const { first, last, track, tank } = trial;
  const still = mode === 'settled' ? last : mode === 'airborne' ? sampleDensityReplay(track, densityDrop.liftAt + densityDrop.liftTime) : first;
  const dx = X(tank.span);
  const fromY = Y(first.level);
  const pose = useDerivedValue(() => sampleDensityReplay(track, clock.get()));
  const fill = useAnimatedProps<{ y: number; height: number }>(() => {
    const surface = Y(pose.get().level);
    return { y: surface, height: floor - surface };
  });
  const surface = useAnimatedProps<{ y1: number; y2: number }>(() => {
    const y = Y(pose.get().level);
    return { y1: y, y2: y };
  });
  const boat = useAnimatedProps<AnimatedPosition>(() => translate(X(tank.boatX), Y(pose.get().deck)));
  const steel = useAnimatedProps<AnimatedPosition>(() => {
    const s = pose.get();
    return translate(X(s.blockX), Y(s.blockY + tank.blockH));
  });
  const description = mode === 'settled'
    ? 'The steel sits on the bottom. The solid waterline is ' + trial.relation + ' the dashed starting mark.'
    : mode === 'before' ? 'Steel block on the boat. The current waterline is at the dashed starting mark.'
      : mode === 'airborne' ? 'The block is held clear of the water. The boat rises and the waterline is below the mark.'
        : 'The steel moves from the boat to the water. Compare the solid waterline with the dashed starting mark.';
  return <View testID="density-trial-svg" accessible accessibilityRole="image" accessibilityLabel={description}
      style={[styles.chart, { backgroundColor: p.paper }, landscape && { maxHeight: Math.max(104, height * 0.40) }]}>
      <Svg width="100%" height="100%" viewBox={'0 0 ' + W + ' ' + H} aria-hidden>
        <Wet x={left} width={dx - left} y={Y(still.level)} height={floor - Y(still.level)}
          fill={c.main} opacity={0.18} animatedProps={fill} />
        <Waterline testID="density-water-current" x1={left} x2={dx + 11} y1={Y(still.level)} y2={Y(still.level)}
          stroke={c.text} strokeWidth={3} animatedProps={surface} />
        <BodyGroup testID="density-trial-boat" transform={'translate(' + X(tank.boatX) + ' ' + Y(still.deck) + ')'} animatedProps={boat}>
          <Rect x={-HULL.len * k / 2} y={0} width={HULL.len * k} height={HULL.h * k} rx={2}
            fill={p.drawFillDark} stroke={p.draw} strokeWidth={2} />
          <Path d={'M' + (-HULL.len * k / 2 - 2) + ' 2H' + (HULL.len * k / 2 + 2)} stroke={p.ink} strokeWidth={4} strokeLinecap="round" />
          {[-1, 0, 1].map(i => <Circle key={i} cx={i * 30} cy={20} r={5} fill={p.paper} stroke={p.draw} strokeWidth={1.5} />)}
        </BodyGroup>
        <BodyGroup testID="density-trial-block" transform={'translate(' + X(still.blockX) + ' ' + Y(still.blockY + tank.blockH) + ')'}
          animatedProps={steel}>
          <Rect x={-k * tank.blockW / 2} y={0} width={k * tank.blockW} height={k * tank.blockH}
            rx={2.2} fill={p.drawFill} stroke={p.ink} strokeWidth={2} />
          <Path d={'M' + (-k * tank.blockW / 2 + 5) + ' 6H' + (k * tank.blockW / 2 - 6)}
            stroke={p.muted} strokeWidth={2} strokeLinecap="round" />
        </BodyGroup>
        <Path d={'M' + left + ' ' + Y(20) + 'V' + floor + 'H' + dx + 'V' + Y(20)}
          fill="none" stroke={p.draw} strokeWidth={2.2} />
        <Line testID="density-water-initial" x1={left - 5} x2={dx + 16} y1={fromY} y2={fromY}
          stroke={p.ink} strokeWidth={1.65} strokeDasharray="6 5" />
        {!landscape && <SvgText x={dx + 19} y={fromY - 6} fontFamily={font.bodySemi} fontSize={17} fill={p.ink}>Start</SvgText>}
      </Svg>
  </View>;
}

const styles = StyleSheet.create({
  trial: { flex: 1, minHeight: 0 },
  title: { gap: 4 },
  scene: { gap: 12 },
  status: { minHeight: 28 },
  instrument: { gap: 8 },
  chart: { borderRadius: radius.m, overflow: 'hidden', aspectRatio: W / H, width: '100%' },
  controls: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
