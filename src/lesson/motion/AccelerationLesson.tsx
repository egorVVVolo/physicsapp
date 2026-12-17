import { useEffect, useId, useRef, useState } from 'react';
import { Platform, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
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
import { CONTENT_MAX, Frame } from '../Frame';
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
  const { width } = useWindowDimensions();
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
    : 'Start with ut. The triangle has base t and signed height at. Here a is negative, so its area is subtracted.';
  const math = stage === 'reference' ? `${initialVelocity} m/s × ${duration} s = ${finish.initialRectangle} m`
    : stage === 'subtract' ? `${finish.initialRectangle} m − ${Math.abs(finish.signedTriangle)} m = ${finish.displacement} m`
    : stage === 'rule' ? 'Δx = ut + ½at²' : undefined;

  // Keep the lane still when the answer swaps into a moving trace. Reserve
  // precisely the graph's aspect-scaled height plus two lines of narration.
  const sceneHeight = Math.min(CONTENT_MAX, width - 32) * traceHeight / traceWidth + 12 + 48;
  return <Frame center={showVoyage} scrollToTop={stage === 'predict' ? 0 : 1}
    footer={<MainButton label={button} resultStatus={stage === 'observe' && !running ? 'correct' : stage === 'predict' && missed ? 'incorrect' : undefined} disabled={stage === 'predict' && !choice} onPress={next} />}>
    <Title>{stage === 'predict' ? screen.title : stage === 'observe' ? 'Follow the tug'
      : stage === 'reference' ? 'Start with a rectangle'
        : stage === 'subtract' ? 'Trim the triangle' : 'A rule for the area'}</Title>
    {showVoyage && <TugLane clock={clock} stage={stage} running={running} />}
    {stage === 'predict' ? (
      <View style={[styles.stack, { minHeight: sceneHeight, justifyContent: 'space-evenly' }]}>
        <Body style={styles.reading}>{keepUnitsIn(screen.body)}</Body>
        <Body style={styles.prompt}>{keepUnitsIn('Will it pass the 20 m buoy in 3 s?')}</Body>
        <View style={styles.options}>
          <ToolButton label="Yes, it passes" selected={choice === 'yes'} onPress={() => pick('yes')} />
          <ToolButton label="No, it falls short" selected={choice === 'no'} onPress={() => pick('no')} />
        </View>
        {missed && <Body style={[styles.reading, { color: p.badText }]} accessibilityLiveRegion="polite">
          In each second the tug slows below its starting speed: 8, 6, then 4 m/s. Even 8 + 6 + 4 is only 18 m.
        </Body>}
      </View>
    ) : stage === 'observe' ? (
      <View style={styles.stack}>
        <AreaPlot clock={clock} stage={stage} />
        <Body style={[styles.reading, { minHeight: 48 }]} accessibilityLiveRegion="polite">{keepUnitsIn(reading)}</Body>
      </View>
    ) : <>
      <AreaPlot clock={clock} stage={stage} />
      <View style={styles.stack}>
        <Body style={styles.reading} accessibilityLiveRegion="polite">{keepUnitsIn(reading)}</Body>
        {math && <Text style={[styles.math, { color: p.ink }]}>{keepUnitsIn(math)}</Text>}
        {stage === 'rule' && <Body style={styles.reading}>{keepUnitsIn(
          `Here a = ${String(acceleration).replace('-', '−')} m/s², so Δx = ${finish.initialRectangle} m − ${Math.abs(finish.signedTriangle)} m = ${finish.displacement} m.`,
        )}</Body>}
      </View>
    </>}
  </Frame>;
}

function TugLane({ clock, stage, running }: { clock: SharedValue<number>; stage: Stage; running: boolean }) {
  const { dark, palette: p } = useTheme();
  const { teal } = dark ? motionTrace.dark : motionTrace.light;
  const { height, width } = useWindowDimensions();
  // On taller phones, extend the sky above the same calibrated waterline.
  // Never rescale the boat independently of the buoy or its 20 m baseline.
  const tall = height >= 720 && width <= 500;
  const sky = dark ? '#162638' : '#DBF0FB';
  const water = dark ? '#20475D' : '#9ED6E3';
  const ridge = dark ? '#29465D' : '#B3DAE6';
  const shore = dark ? '#355D70' : '#84B8C6';
  const hull = dark ? '#FFA26C' : '#D85A25';
  const ink = '#182F43';
  const cream = '#FFF1C8';
  const glint = dark ? '#89D6EF' : '#F0FCFF';
  const moving = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const x = laneStart + accelerationSample(clock.get()).displacement * laneScale;
    return web ? { transform: 'translate(' + x + ' 0)' } : { matrix: [1, 0, 0, 1, x, 0] };
  });
  const markerX = laneStart + buoy * laneScale;
  const alt = running ? 'The tug is travelling towards the 20 metre buoy.'
    : stage === 'predict' ? 'The tug starts at zero metres, to the left of the 20 metre buoy.'
      : `The tug is at ${finish.displacement} metres after ${duration} seconds. The 20 metre buoy is still ahead.`;
  return <View style={[styles.lane, { backgroundColor: sky, aspectRatio: 340 / (tall ? 158 : 96) }]}
    accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Svg width="100%" height="100%" viewBox={tall ? '0 -62 340 158' : '0 0 340 96'} aria-hidden>
      {tall && <G>
        <Circle cx={95} cy={-20} r={20} fill={dark ? '#FFF3D6' : '#FFD675'} />
        {dark && <Circle cx={103} cy={-25} r={18} fill={sky} />}
        <Path d="M0 11L30 -5L46 3L65 -9L114 3L147 -9L170 -1L198 -14L232 7L253 -3L307 19L340 8V37H0Z"
          fill={ridge} />
        <Path d="M0 19L36 8L88 18L139 9L162 17L208 0L260 14L295 17L340 11V37H0Z" fill={shore} />
        <Path d="M145 -30q5 -3 9 2q4 -5 9 -3M169 -20q4 -2 7 2q3 -4 7 -3"
          fill="none" stroke={p.muted} strokeWidth={1.6} strokeLinecap="round" />
        <G x={-82}>
          <Path d="M232 26L236 -7H246L250 26Z" fill={cream} />
          <Path d="M235 1H247L248 9H234ZM233 16H249L250 24H232Z" fill="#D95C35" />
          <Path d="M234 -8V-17H248V-8ZM231 -8H251M232 -17L241 -23L250 -17Z" fill={ink} stroke={ink} strokeWidth={2} />
          <Rect x={237} y={-15} width={8} height={5} fill="#FFE481" />
        </G>
      </G>}
      <Path d="M0 34Q45 21 86 31Q126 35 150 24H170L210 31L277 30L340 26V43H0Z" fill={shore} />
      <Rect x={0} y={35} width={340} height={42} fill={water} />
      <Path d="M0 43H28M70 53H104M118 43H144M154 59H190M185 46H219M243 53H269M311 45H340M99 62H110M145 50H152"
        stroke={glint} strokeWidth={1.7} strokeLinecap="round" opacity={0.78} />
      <Path d="M0 67H340M0 76H340" fill="none" stroke={teal.edge} strokeWidth={0.75} opacity={0.45} />
      <Path d={`M${laneStart} 67V77M${markerX} 32V77`} fill="none" stroke={p.ink} strokeWidth={1.6} strokeDasharray="4 4" />
      <G x={markerX}>
        <Path d="M-9 58H9L12 63L9 67H-9L-12 63ZM-5 58L-2 44H2L5 58Z" stroke={ink} strokeWidth={1.4} fill="#FFC248" />
        <Circle cy={43} r={3.5} fill="#F8753B" stroke={ink} strokeWidth={1.5} />
        <Path d="M-10 63H10" stroke={ink} strokeWidth={2} />
      </G>
      <SvgText x={laneStart} y={91} fill={p.ink} textAnchor="middle" fontFamily={font.bodySemi} fontSize={21}>0 m</SvgText>
      <SvgText x={markerX} y={91} fill={p.ink} textAnchor="middle" fontFamily={font.bodySemi} fontSize={21}>20 m</SvgText>
      <SvgText x={318} y={tall ? -31 : 23} fill={p.ink} textAnchor="end" fontFamily={font.bodyBold} fontSize={24}>
        {running ? '…' : stage === 'predict' ? '0 s' : duration + ' s'}
      </SvgText>
      <AnimatedGroup transform={`translate(${laneStart} 0)`} animatedProps={moving}>
        <Path d="M-32 52H12L18 48H34L29 59L20 66H-21Z" fill={hull} stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />
        <Path d="M-30 54H14L20 50H32M-23 63H23" fill="none" stroke={ink} strokeWidth={3} />
        <Path d="M-19 52V40H9L15 52ZM-9 40V26H8L12 40Z" fill={cream} stroke={ink} strokeWidth={1.6} />
        <Path d="M-6 29H0V36H-6ZM3 29H7L9 36H3Z" fill={ink} />
        <Path d="M-12 25H11M-17 45H-6M-1 25V14" stroke={ink} strokeWidth={2} strokeLinecap="round" />
        <Path d="M-1 14h10l-3 3 3 3H-1Z" fill={hull} />
        <Path d="M-23 52V32H-16V40H-19V52Z" fill={ink} />
        <Circle cx={-12} cy={55} r={4.5} fill={hull} stroke={ink} strokeWidth={3} />
        <Circle cx={12} cy={55} r={4.5} fill={hull} stroke={ink} strokeWidth={3} />
        <Path d="M-34 66Q-29 63 -23 66M22 66Q27 62 34 66" fill="none" stroke={glint} strokeWidth={2} />
        <Path d="M0 66V73" stroke={p.ink} strokeWidth={1.5} />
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

export function AreaPlot({ clock, stage }: { clock?: SharedValue<number>; stage: Stage | 'split' }) {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const removed = 'removed-' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const remove = stage === 'subtract' || stage === 'rule';
  const x = traceTime(duration);
  const y = traceVelocity(finish.velocity);
  const line = useAnimatedProps<{ x2: number; y2: number }>(() => {
    const sample = accelerationSample(clock?.get() ?? duration);
    return { x2: traceTime(sample.time), y2: traceVelocity(sample.velocity) };
  });
  const cursor = useAnimatedProps<{ cx: number; cy: number }>(() => {
    const sample = accelerationSample(clock?.get() ?? duration);
    return { cx: traceTime(sample.time), cy: traceVelocity(sample.velocity) };
  });
  const graphAlt = 'Velocity against time: a straight line from 8 metres per second at zero seconds to 2 metres per second at 3 seconds.';
  const alt = graphAlt + (remove ? ' The stripe above the trace is 9 metres short of the reference. The area under the trace is 15 metres.'
    : stage === 'reference' ? ' The initial-velocity reference is the whole 8 by 3 rectangle, 24 metres.'
    : stage === 'split' ? ` A rectangle covers ${finish.finalRectangle} metres. The triangle above adds ${finish.differenceTriangle} metres.` : '');

  return <View style={[styles.plot, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${traceWidth} ${traceHeight}`} aria-hidden>
      {remove && <Defs><Pattern id={removed} patternUnits="userSpaceOnUse" width={7} height={7}>
        <Path d="M-1 1L1 -1M0 7L7 0M6 8L8 6" fill="none" stroke={teal.edge} strokeWidth={1} />
      </Pattern></Defs>}
      {stage === 'reference' && <Rect x={traceX} y={traceTop} width={x - traceX} height={traceBottom - traceTop} fill={blue.fill} />}
      {stage === 'split' && <>
        <Rect x={traceX} y={y} width={x - traceX} height={traceBottom - y} fill={blue.fill} />
        <Path d={`M${traceX} ${traceTop}L${x} ${y}H${traceX}Z`} fill={teal.fill} />
      </>}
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
      <SvgText x={traceX} y={22} fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>Velocity (m/s)</SvgText>
      <SvgText x={x} y={184} fill={p.ink} textAnchor="end" fontFamily={font.bodyBold} fontSize={23}>Time (s)</SvgText>
      {(stage === 'reference' || remove) && <Path d={`M${traceX} ${traceTop}H${x}V${traceBottom}`}
        fill="none" stroke={teal.edge} strokeWidth={1.7} strokeDasharray="4 5" />}
      {stage === 'observe' ? <>
        <AnimatedLine x1={traceX} y1={traceTop} x2={traceX} y2={traceTop} animatedProps={line} stroke={blue.edge} strokeWidth={4.5} />
        <AnimatedCircle cx={traceX} cy={traceTop} animatedProps={cursor} r={5} fill={p.paper} stroke={blue.edge} strokeWidth={2} />
      </> : <Line x1={traceX} y1={traceTop} x2={x} y2={y} stroke={blue.edge} strokeWidth={4.5} />}
      {stage === 'reference' && <SvgText x={190} y={105} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={24}>24 m reference</SvgText>}
      {remove && <SvgText x={150} y={115} textAnchor="middle" fill={p.ink} fontFamily={font.bodyBold} fontSize={24}>{finish.displacement + ' m'}</SvgText>}
      {stage === 'split' && <>
        <Line x1={traceX} x2={x} y1={y} y2={y} stroke={teal.edge} strokeWidth={2} strokeDasharray="5 4" />
        <SvgText x={traceX + (x - traceX) / 3} y={y - (y - traceTop) / 3 + 6} textAnchor="middle"
          fill={p.ink} fontFamily={font.bodyBold} fontSize={21}>{finish.differenceTriangle + ' m'}</SvgText>
        <SvgText x={(traceX + x) / 2} y={(y + traceBottom) / 2 + 7} textAnchor="middle"
          fill={p.ink} fontFamily={font.bodyBold} fontSize={21}>{finish.finalRectangle + ' m'}</SvgText>
      </>}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  reading: { fontSize: 17, lineHeight: 24 },
  prompt: { fontFamily: font.bodySemi, fontSize: 19, lineHeight: 25 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  lane: { width: '100%', overflow: 'hidden', borderRadius: radius.m },
  plot: { width: '100%', aspectRatio: traceWidth / traceHeight, overflow: 'hidden', borderRadius: radius.m },
  math: { fontFamily: font.displaySemi, fontSize: 29, lineHeight: 35 },
});
