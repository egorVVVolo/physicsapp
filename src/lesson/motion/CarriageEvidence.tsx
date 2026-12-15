import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { shelfExperiment } from '@/physics/projectile-lesson';
import type { MotionFrame } from '@/physics/relative-motion';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { useActiveTiming } from './active-timing';
import { carriageDrop } from './carriage-drop';
import { ToolButton } from './Controls';

const AnimatedGroup = Animated.createAnimatedComponent(G);
const web = Platform.OS === 'web';
const scale = 45;
function x(metres: number) {
  'worklet';
  return 144 + scale * metres;
}
function y(drop: number) {
  'worklet';
  return 19 + scale * drop;
}
function offset(dx: number, dy = 0): { transform?: string; matrix?: number[] } {
  'worklet';
  return web ? { transform: 'translate(' + dx + ' ' + dy + ')' } : { matrix: [1, 0, 0, 1, dx, dy] };
}
const floor = y(shelfExperiment.height) + 8;

export function CarriageEvidence({ landed }: { landed: boolean }) {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const [camera, setCamera] = useState<MotionFrame>('platform');
  const platform = camera === 'platform';
  const instant = landed ? 1 : 0.5;
  const reduced = useReducedMotionPref();
  const [playing, setPlaying] = useState(false);
  const clock = useSharedValue(instant);
  const timing = useActiveTiming(clock);
  const pose = useDerivedValue(() => carriageDrop(camera, clock.get()));
  const ball = useAnimatedProps(() => offset(x(pose.get().ballX), y(pose.get().drop)));
  const carriage = useAnimatedProps(() => offset(x(pose.get().markX)));
  const post = useAnimatedProps(() => offset(x(pose.get().postX)));
  // A replay stops at the observed instant, not at impact after a first miss.
  const frozen = carriageDrop(camera, instant);
  const path = Array.from({ length: 17 }, (_, i) => {
    const sample = carriageDrop(camera, instant * i / 16);
    return (i ? 'L' : 'M') + x(sample.ballX) + ' ' + y(sample.drop);
  }).join(' ');
  const describe = (platform ? 'Platform' : 'Carriage') + ' view, ' +
    (landed ? 'at landing. ' : 'halfway through the fall. ') +
    (platform ? 'The ball curves forward with the train.' : 'The post moves left as the ball falls straight down.') +
    (landed ? ' The ball touches the mark.' : ' The floor mark is directly below the ball.');
  const choose = (next: MotionFrame) => {
    feedback.pick();
    timing.jump(instant);
    setPlaying(false);
    setCamera(next);
  };
  const replay = () => {
    setPlaying(true);
    timing.play(0, instant, 1500 * instant, () => setPlaying(false));
  };

  return <View style={styles.evidence}>
    <View style={[styles.picture, { backgroundColor: p.paper }]} accessible
      accessibilityRole="image" accessibilityLabel={describe}>
      <Svg width="100%" height="100%" viewBox="0 0 288 144" aria-hidden>
        <SvgText x={12} y={26} fill={p.ink} fontFamily={font.bodySemi} fontSize={18}>
          {playing ? 'Falling' : landed ? 'Landing' : 'Halfway'}
        </SvgText>
        <Line x1={12} y1={132} x2={276} y2={132} stroke={p.muted} strokeWidth={2} />
        {/* A fixed platform post and two wheels distinguish the background from the moving floor. */}
        <AnimatedGroup transform={'translate(' + x(frozen.postX) + ' 0)'} animatedProps={post}>
          <Path d="M-6 132h12m-6 0V65" fill="none" stroke={p.muted} strokeWidth={3} />
          <Rect x={-11} y={56} width={22} height={12} rx={3} fill={p.drawFillDark} stroke={p.muted} strokeWidth={2} />
        </AnimatedGroup>
        <AnimatedGroup transform={'translate(' + x(frozen.markX) + ' 0)'} animatedProps={carriage}>
          <Circle cx={-77} cy={124} r={8} fill={p.paper} stroke={p.draw} strokeWidth={3} />
          <Circle cx={12} cy={124} r={8} fill={p.paper} stroke={p.draw} strokeWidth={3} />
          <Rect x={-100} y={floor} width={126} height={10} rx={4} fill={p.drawFillDark} stroke={p.draw} strokeWidth={2} />
          <Path d={'M-7 ' + floor + 'h14l-7 10Z'} fill={teal.edge} stroke={teal.edge} strokeWidth={2} />
        </AnimatedGroup>
        <Path d={path} fill="none" stroke={blue.edge} strokeWidth={3} strokeDasharray="5 4" />
        <Circle cx={x(0)} cy={y(0)} r={5} fill={p.paper} stroke={blue.edge} strokeWidth={2} />
        <AnimatedGroup transform={'translate(' + x(frozen.ballX) + ' ' + y(frozen.drop) + ')'} animatedProps={ball}>
          <Circle r={8} fill={blue.fill} stroke={blue.edge} strokeWidth={2} />
        </AnimatedGroup>
      </Svg>
    </View>
    <View style={styles.cameras}>
      <ToolButton label="Platform" toggle selected={platform} onPress={() => choose('platform')} />
      <ToolButton label="Carriage" toggle selected={!platform} onPress={() => choose('carriage')} />
      {!reduced && <ToolButton label="Replay" onPress={replay} />}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  evidence: { gap: 10 },
  picture: { width: '100%', maxWidth: 384, aspectRatio: 2, alignSelf: 'center', borderRadius: radius.m },
  cameras: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
