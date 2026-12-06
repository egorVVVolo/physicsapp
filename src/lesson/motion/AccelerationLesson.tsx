import { useEffect, useId, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Defs, G, Line, Path, Pattern, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { keepUnitsIn } from '@/content/units';
import { accelerationAreas, accelerationSample, tugExample } from '@/physics/acceleration-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Stage = 'predict' | 'observe' | 'reference' | 'subtract' | 'rule';
const { duration, initialVelocity, acceleration } = tugExample;
const finish = accelerationAreas(duration);
const buoy = 20;
const traceX = 45;
const traceRight = 306;
const traceTop = 34;
const traceBottom = 148;
const traceWidth = 340;
const traceHeight = 188;
const laneStart = 43;
const laneScale = 12.5;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedGroup = Animated.createAnimatedComponent(G);
const AnimatedLine = Animated.createAnimatedComponent(Line);
const web = Platform.OS === 'web';

export function AccelerationLesson({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(0);
  const request = useRef(0);
  const [stage, setStage] = useState<Stage>('predict');
  const [choice, setChoice] = useState<'yes' | 'no'>();
  const [missed, setMissed] = useState(false);
  const [running, setRunning] = useState(false);

  useEffect(() => () => {
    request.current++;
    cancelAnimation(clock);
  }, [clock]);

  function arrive(id: number) {
    if (request.current === id) setRunning(false);
  }

  function showFinish() {
    request.current++;
    cancelAnimation(clock);
    clock.set(duration);
    setRunning(false);
  }

  function next() {
    if (stage === 'predict') {
      if (!choice) return;
      if (choice === 'yes') {
        feedback.wrong();
        setChoice(undefined);
        setMissed(true);
        return;
      }
      feedback.right();
      setStage('observe');
      if (reduced) return showFinish();
      const id = ++request.current;
      setRunning(true);
      clock.set(withTiming(duration, { duration: 1420, easing: Easing.linear },
        done => { if (done) scheduleOnRN(arrive, id); }));
    } else if (running) showFinish();
    else if (stage === 'observe') setStage('reference');
    else if (stage === 'reference') setStage('subtract');
    else if (stage === 'subtract') setStage('rule');
    else onNext();
  }

  function pick(value: 'yes' | 'no') {
    feedback.pick();
    setChoice(value);
    setMissed(false);
  }

  const button = stage === 'predict' ? 'Check prediction' : running ? 'Show the finish' : stage === 'observe' ? screen.action
    : stage === 'reference' ? 'Remove the extra area' : stage === 'subtract' ? 'Write the rule' : 'Continue';
  const showVoyage = stage === 'predict' || stage === 'observe';
  const reading = running ? 'Watch the tug and its falling velocity.' : stage === 'observe'
    ? `The tug travels ${finish.displacement} m and is still moving at ${finish.velocity} m/s.`
    : stage === 'reference' ? 'If it kept its initial velocity, the whole rectangle would count. That is a reference, not the actual motion.'
    : stage === 'subtract' ? 'The striped triangle is above the trace, not below zero. Its area is ½ × 3 s × 6 m/s = 9 m, which doesn’t count towards the trip.'
    : 'The rectangle is ut. The signed change in velocity is at, so the triangle contributes ½ × t × at. Here a is negative, so we subtract.';
  const math = stage === 'reference' ? `${initialVelocity} m/s × ${duration} s = ${finish.initialRectangle} m`
    : stage === 'subtract' ? `${finish.initialRectangle} m − ${Math.abs(finish.signedTriangle)} m = ${finish.displacement} m`
    : stage === 'rule' ? 'Δx = ut + ½at²' : undefined;

  return <Frame footer={<MainButton label={button} disabled={stage === 'predict' && !choice} onPress={next} />}>
    <View style={styles.stack}>
      <Title>{stage === 'predict' ? screen.title : stage === 'observe' ? 'Follow the tug'
        : stage === 'reference' ? 'Start with a rectangle'
          : stage === 'subtract' ? 'Trim the triangle' : 'A rule for the area'}</Title>
      {showVoyage && <TugLane clock={clock} stage={stage} running={running} />}
      {stage === 'predict' ? <>
        <Body style={styles.reading}>{keepUnitsIn(screen.body)}</Body>
        <Body style={styles.prompt}>Will it pass the 20 m buoy in 3 s?</Body>
        <View style={styles.options}>
          <ToolButton label="Yes, it passes" selected={choice === 'yes'} onPress={() => pick('yes')} />
          <ToolButton label="No, it falls short" selected={choice === 'no'} onPress={() => pick('no')} />
        </View>
        {missed && <Body style={[styles.reading, { color: p.badText }]} accessibilityLiveRegion="polite">
          Each second starts slower than the last: at 8, 6, then 4 m/s. It cannot cover even 8 + 6 + 4 = 18 m.
        </Body>}
      </> : <>
        <AreaPlot clock={clock} stage={stage} />
        <Body style={styles.reading} accessibilityLiveRegion="polite">{keepUnitsIn(reading)}</Body>
        {math && <Text style={[styles.math, { color: p.ink }]}>{keepUnitsIn(math)}</Text>}
        {stage === 'rule' && <Body style={styles.reading}>{keepUnitsIn(
          `Here a = ${String(acceleration).replace('-', '−')} m/s². Using the final-velocity rectangle instead gives the same area: ${finish.finalRectangle} + ${finish.differenceTriangle} = ${finish.displacement} m.`,
        )}</Body>}
      </>}
    </View>
  </Frame>;
}

function TugLane({ clock, stage, running }: { clock: SharedValue<number>; stage: Stage; running: boolean }) {
  const { dark, palette: p } = useTheme();
  const { teal } = dark ? motionTrace.dark : motionTrace.light;
  const water = dark ? '#173448' : '#CFEAF1';
  const hull = dark ? '#F4B781' : '#AF4A26';
  const hullLight = dark ? '#FFDBA9' : '#F3BC7F';
  const moving = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const x = laneStart + accelerationSample(clock.get()).displacement * laneScale;
    return web ? { transform: 'translate(' + x + ' 0)' } : { matrix: [1, 0, 0, 1, x, 0] };
  });
  const markerX = laneStart + buoy * laneScale;
  const alt = running ? 'The tug is travelling towards the 20 metre buoy.'
    : stage === 'predict' ? 'The tug starts at zero metres, to the left of the 20 metre buoy.'
      : `The tug is at ${finish.displacement} metres after ${duration} seconds. The 20 metre buoy is still ahead.`;
  return <View style={[styles.lane, { backgroundColor: water }]} accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Svg width="100%" height="100%" viewBox="0 0 340 96" aria-hidden>
      <Path d="M0 67H340M0 76H340" fill="none" stroke={teal.edge} strokeWidth={0.75} opacity={0.37} />
      <Path d={`M${laneStart} 67V76M${markerX} 20V77`} fill="none" stroke={teal.edge} strokeWidth={1.6} strokeDasharray="4 4" />
      <Path d={`M${markerX - 6} 57H${markerX + 6}L${markerX + 10} 67H${markerX - 10}Z`} fill={teal.fill} stroke={teal.edge} strokeWidth={1.6} />
      <SvgText x={laneStart} y={87} fill={p.ink} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17}>0 m</SvgText>
      <SvgText x={markerX} y={87} fill={p.ink} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17}>20 m</SvgText>
      <SvgText x={318} y={25} fill={p.ink} textAnchor="end" fontFamily={font.bodyBold} fontSize={20}>
        {running ? '…' : stage === 'predict' ? '0 s' : duration + ' s'}
      </SvgText>
      <AnimatedGroup transform={`translate(${laneStart} 0)`} animatedProps={moving}>
        <Path d="M-25 53H29L20 65H-18Z" fill={hull} stroke={p.ink} strokeWidth={1.45} strokeLinejoin="round" />
        <Path d="M-17 53V44H6L13 53Z" fill={hullLight} stroke={p.ink} strokeWidth={1.45} />
        <Path d="M-11 44V33H3L7 44ZM-6 33V25H-1V33" fill={hullLight} stroke={p.ink} strokeWidth={1.45} />
        <Path d="M-7 37H1V41H-7Z" fill={dark ? '#173448' : '#8AC4D5'} stroke={p.ink} strokeWidth={0.8} />
        <Path d="M-23 56H24M0 66V74" stroke={p.ink} strokeWidth={1.35} />
      </AnimatedGroup>
    </Svg>
  </View>;
}

function traceTime(time: number) {
  'worklet';
  return traceX + time / duration * (traceRight - traceX);
}

function traceVelocity(velocity: number) {
  'worklet';
  return traceBottom - velocity / initialVelocity * (traceBottom - traceTop);
}

function AreaPlot({ clock, stage }: { clock: SharedValue<number>; stage: Stage }) {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const removed = 'removed-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const remove = stage === 'subtract' || stage === 'rule';
  const x = traceTime(duration);
  const y = traceVelocity(finish.velocity);
  const line = useAnimatedProps<{ x2: number; y2: number }>(() => {
    const sample = accelerationSample(clock.get());
    return { x2: traceTime(sample.time), y2: traceVelocity(sample.velocity) };
  });
  const cursor = useAnimatedProps<{ cx: number; cy: number }>(() => {
    const sample = accelerationSample(clock.get());
    return { cx: traceTime(sample.time), cy: traceVelocity(sample.velocity) };
  });
  const graphAlt = 'Velocity against time: a straight line from 8 metres per second at zero seconds to 2 metres per second at 3 seconds.';
  const alt = graphAlt + (remove ? ' The stripe above the trace is 9 metres short of the reference. The area under the trace is 15 metres.'
    : stage === 'reference' ? ' The initial-velocity reference is the whole 8 by 3 rectangle, 24 metres.' : '');

  return <View style={[styles.plot, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${traceWidth} ${traceHeight}`} aria-hidden>
      {remove && <Defs><Pattern id={removed} patternUnits="userSpaceOnUse" width={7} height={7}>
        <Path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" fill="none" stroke={teal.edge} strokeWidth={1} />
      </Pattern></Defs>}
      {stage === 'reference' && <Rect x={traceX} y={traceTop} width={x - traceX} height={traceBottom - traceTop} fill={blue.fill} />}
      {remove && <>
        <Path d={`M${traceX} ${traceTop}L${x} ${y}V${traceBottom}H${traceX}Z`} fill={blue.fill} />
        <Path d={`M${traceX} ${traceTop}H${x}V${y}Z`} fill={`url(#${removed})`} />
      </>}
      {[0, 2, 4, 6, 8].map(tick => <G key={tick}>
        <Line x1={traceX} x2={x} y1={traceVelocity(tick)} y2={traceVelocity(tick)} stroke={p.paperLine} strokeWidth={0.75} />
        <SvgText x={traceX - 12} y={traceVelocity(tick) + 5} fill={p.muted} textAnchor="end" fontFamily={font.bodySemi} fontSize={17}>{tick}</SvgText>
      </G>)}
      {[0, 1, 2, 3].map(tick => <G key={tick}>
        <Line x1={traceTime(tick)} x2={traceTime(tick)} y1={traceTop} y2={traceBottom} stroke={p.paperLine} strokeWidth={0.75} />
        <SvgText x={traceTime(tick)} y={traceBottom + 21} fill={p.muted} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17}>{tick}</SvgText>
      </G>)}
      <Path d={`M${traceX} ${traceTop}V${traceBottom}H${x}`} stroke={p.ink} fill="none" strokeWidth={1.5} />
      <SvgText x={traceX} y={22} fill={p.ink} fontFamily={font.bodySemi} fontSize={18}>Velocity (m/s)</SvgText>
      <SvgText x={x} y={184} fill={p.ink} textAnchor="end" fontFamily={font.bodySemi} fontSize={18}>Time (s)</SvgText>
      {(stage === 'reference' || remove) && <Path d={`M${traceX} ${traceTop}H${x}V${traceBottom}`}
        fill="none" stroke={teal.edge} strokeWidth={1.7} strokeDasharray="4 5" />}
      {stage === 'observe' ? <>
        <AnimatedLine x1={traceX} y1={traceTop} x2={traceX} y2={traceTop} animatedProps={line} stroke={blue.edge} strokeWidth={3} />
        <AnimatedCircle cx={traceX} cy={traceTop} animatedProps={cursor} r={5} fill={p.paper} stroke={blue.edge} strokeWidth={2} />
      </> : <Line x1={traceX} y1={traceTop} x2={x} y2={y} stroke={blue.edge} strokeWidth={3} />}
      {stage === 'reference' && <SvgText x={190} y={105} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={19}>24 m reference</SvgText>}
      {remove && <SvgText x={160} y={115} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={21}>15 m travelled</SvgText>}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  reading: { fontSize: 17, lineHeight: 24 },
  prompt: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 25 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  lane: { width: '100%', aspectRatio: 340 / 96, overflow: 'hidden', borderRadius: radius.m },
  plot: { width: '100%', aspectRatio: traceWidth / traceHeight, overflow: 'hidden', borderRadius: radius.m },
  math: { fontFamily: font.displaySemi, fontSize: 29, lineHeight: 35 },
});
