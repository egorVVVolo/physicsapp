import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { keepUnitsIn } from '@/content/units';
import { sampleShelf, shelfExperiment } from '@/physics/projectile-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

const size = { width: 340, height: 202 };
const floor = 157;
const sphere = 7.5;
const scale = 58;
const droppedX = 72;
const launchedX = 160;
const shelfSurface = floor - shelfExperiment.height * scale;
const halfTime = shelfExperiment.landingTime / 2;
const halfReading = sampleShelf(halfTime);
const finishReading = sampleShelf(shelfExperiment.landingTime);
const AnimatedBall = Animated.createAnimatedComponent(Circle);
const AnimatedGuide = Animated.createAnimatedComponent(Line);

type Stage = 'predict' | 'half' | 'land';
const options = [
  { id: 'dropped', label: 'Dropped' },
  { id: 'launched', label: 'Launched' },
  { id: 'together', label: 'Together' },
] as const;
type Option = typeof options[number]['id'];

export function SharedClockLaunch({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(0);
  const token = useRef(0);
  const [picked, setPicked] = useState<Option>();
  const [stage, setStage] = useState<Stage>('predict');
  const [running, setRunning] = useState(false);

  useEffect(() => () => {
    token.current++;
    cancelAnimation(clock);
  }, [clock]);

  function arrive(id: number) {
    if (token.current === id) setRunning(false);
  }

  function showSnapshot(at: number) {
    token.current++;
    cancelAnimation(clock);
    clock.set(at);
    setRunning(false);
  }

  function runTo(at: number) {
    if (reduced) return showSnapshot(at);
    const id = ++token.current;
    setRunning(true);
    clock.set(withTiming(at, { duration: 720, easing: Easing.linear },
      done => { if (done) scheduleOnRN(arrive, id); }));
  }

  function advance() {
    if (stage === 'predict') {
      if (!picked) return;
      feedback.pick();
      setStage('half');
      runTo(halfTime);
    } else if (running) showSnapshot(stage === 'half' ? halfTime : shelfExperiment.landingTime);
    else if (stage === 'half') {
      setStage('land');
      runTo(shelfExperiment.landingTime);
    } else onNext();
  }

  const time = stage === 'half' ? halfTime : stage === 'land' ? shelfExperiment.landingTime : 0;
  const title = stage === 'predict' ? screen.title : stage === 'half' ? 'One clock, two paths' : 'They land together';
  const action = stage === 'predict' ? 'Check prediction' : stage === 'half' ? running ? 'Show snapshot' : 'Run to the floor'
    : running ? 'Show landing' : screen.action;
  return <Frame footer={<MainButton label={action} disabled={stage === 'predict' && !picked} onPress={advance} />}>
    <View style={styles.stack}>
      <Title>{stage === 'land' && running ? 'Follow both balls' : title}</Title>
      <ShelfScene clock={clock} stage={stage} running={running} />
      {stage === 'predict' ? <>
        <Body style={styles.copy}>{keepUnitsIn(screen.body)}</Body>
        <View style={styles.options}>
          {options.map(option => <ToolButton key={option.id} label={option.label} selected={picked === option.id}
            onPress={() => { feedback.pick(); setPicked(option.id); }} />)}
        </View>
      </> : running ? <Body style={styles.copy} accessibilityLiveRegion="polite">Follow the dashed line. It marks the same vertical level across the two paths.</Body>
        : <>
          <Text style={[styles.time, { color: p.ink }]}>{keepUnitsIn(`At ${time.toFixed(2)} s`)}</Text>
          <Body style={styles.copy} accessibilityLiveRegion="polite">{keepUnitsIn(stage === 'half'
            ? `Both have fallen ${Math.abs(halfReading.dropped.y).toFixed(2)} m. The launched ball has also moved ${halfReading.launched.x.toFixed(2)} m sideways.`
            : `${picked === 'together' ? 'Your prediction was right. ' : ''}Both reach the floor at the same time. The dropped ball lands directly below its shelf; the launched ball lands ${finishReading.launched.x.toFixed(2)} m from its release line.`)}</Body>
          {stage === 'land' && <Body style={[styles.copy, { color: p.muted }]}>Both start with zero vertical speed and have the same downward acceleration. The launch adds only horizontal speed.</Body>}
        </>}
    </View>
  </Frame>;
}

function ShelfScene({ clock, stage, running }: { clock: SharedValue<number>; stage: Stage; running: boolean }) {
  const { palette: p, dark } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const guide = dark ? '#D8A97A' : '#985326';
  const rail = dark ? '#708999' : '#7B95A3';
  const terrain = dark ? '#24384A' : '#D9E7ED';
  const paper = dark ? '#1A2A3A' : '#EDF4F7';
  const dropped = useAnimatedProps<{ cy: number }>(() => ({
    cy: shelfSurface - sphere - sampleShelf(clock.get()).dropped.y * scale,
  }));
  const launched = useAnimatedProps<{ cx: number; cy: number }>(() => {
    const { x, y } = sampleShelf(clock.get()).launched;
    return { cx: launchedX + x * scale, cy: shelfSurface - sphere - y * scale };
  });
  const guideProps = useAnimatedProps<{ x2: number; y1: number; y2: number }>(() => {
    const { x, y } = sampleShelf(clock.get()).launched;
    const level = shelfSurface - sphere - y * scale;
    return { x2: launchedX + x * scale, y1: level, y2: level };
  });
  const midX = launchedX + halfReading.launched.x * scale;
  const endX = launchedX + finishReading.launched.x * scale;
  const labelledX = stage === 'half' ? midX : endX;
  const description = stage === 'predict'
    ? `Both balls start ${shelfExperiment.height} metres above the floor. The dropped ball has no sideways motion. The launched ball starts at ${shelfExperiment.horizontalSpeed} metres per second horizontally.`
    : running ? 'Both balls are moving on one timer.'
      : stage === 'half' ? `At ${halfTime.toFixed(2)} seconds, both balls are at the same height. Only the launched ball has moved sideways.`
        : `Both balls touch the floor at ${shelfExperiment.landingTime.toFixed(2)} seconds. The launched ball lands ${shelfExperiment.range.toFixed(1)} metres from its release line.`;
  return <View style={[styles.scene, { backgroundColor: paper }]} accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden>
      <Rect x={0} y={floor} width={size.width} height={size.height - floor} fill={terrain} />
      <Line x1={0} y1={floor} x2={size.width} y2={floor} stroke={rail} strokeWidth={1.7} />
      <Line x1={113} x2={113} y1={51} y2={floor - 6} stroke={rail} strokeDasharray="3 5" opacity={0.65} />
      <Path d={`M21 ${shelfSurface}H${droppedX}v6H21ZM124 ${shelfSurface}H160v6H124Z`}
        fill={terrain} stroke={rail} strokeWidth={1.2} />
      <Path d={`M16 ${shelfSurface}V${floor}M12 ${shelfSurface}h8M12 ${floor}h8`}
        stroke={rail} strokeWidth={1.2} fill="none" />
      <SvgText x={droppedX} y={27} fill={p.ink} textAnchor="middle" fontFamily={font.bodyBold} fontSize={18}>Dropped</SvgText>
      <SvgText x={launchedX + 16} y={27} fill={p.ink} textAnchor="middle" fontFamily={font.bodyBold} fontSize={18}>Launched</SvgText>
      <SvgText x={23} y={(floor + shelfSurface) / 2 + 5} fill={p.muted} fontFamily={font.bodySemi} fontSize={16}>{shelfExperiment.height} m</SvgText>
      <Path d={`M174 ${shelfSurface - sphere}h36m-6 -4 6 4-6 4`} stroke={teal.edge} strokeWidth={1.8} fill="none" />
      <SvgText x={217} y={shelfSurface - 3} fill={teal.edge} fontFamily={font.bodyBold} fontSize={17}>{shelfExperiment.horizontalSpeed} m/s</SvgText>
      {stage !== 'predict' && <>
        <Line x1={droppedX} x2={droppedX} y1={shelfSurface} y2={floor} stroke={blue.edge} strokeDasharray="3 5" opacity={0.55} />
        <Line x1={launchedX} x2={launchedX} y1={shelfSurface} y2={floor} stroke={teal.edge} strokeDasharray="3 5" opacity={0.55} />
        <AnimatedGuide x1={droppedX} x2={launchedX} y1={shelfSurface - sphere} y2={shelfSurface - sphere}
          animatedProps={guideProps} stroke={guide} strokeWidth={1.7} strokeDasharray="5 5" />
      </>}
      <AnimatedBall cx={droppedX} cy={shelfSurface - sphere} animatedProps={dropped} r={sphere} fill={blue.fill} stroke={blue.edge} strokeWidth={2} />
      <AnimatedBall cx={launchedX} cy={shelfSurface - sphere} animatedProps={launched} r={sphere} fill={teal.fill} stroke={teal.edge} strokeWidth={2} />
      {stage !== 'predict' && !running && <>
        <Path d={`M${launchedX} 174H${labelledX}m-${labelledX - launchedX} -4v8M${labelledX} 170v8`}
          stroke={teal.edge} fill="none" strokeWidth={1.4} />
        <SvgText x={(launchedX + labelledX) / 2} y={195} fill={teal.edge} textAnchor="middle" fontFamily={font.bodyBold} fontSize={17}>
          {(stage === 'half' ? halfReading.launched.x : finishReading.launched.x).toFixed(2)} m
        </SvgText>
      </>}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  copy: { fontSize: 17, lineHeight: 24 },
  scene: { width: '100%', aspectRatio: size.width / size.height, overflow: 'hidden', borderRadius: radius.m },
  time: { fontFamily: font.displaySemi, fontSize: 26, lineHeight: 33 },
});
