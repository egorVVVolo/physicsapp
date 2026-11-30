// A puck of the map (src/art/puck.ts) in its level's colour. The next lesson's one also has a small ball going round it
// on an orbit, as in the app's mark: behind the disc on the far side, in front of it on the near one.
import { useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { PUCK_H, PUCK_W, puckArt } from '@/art/puck';
import type { PuckState } from '@/map/states';
import { useTheme } from '@/theme/ThemeContext';
import { puckTones } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { useReducedMotionPref } from '@/ui/motion';

/** The orbit: an ellipse round the disc, a little wider than the puck's own box. */
const ORBIT = { cx: PUCK_W / 2, cy: 50, rx: 74, ry: 36 };
const BALL = 11;
/** How far the orbit's canvas reaches past the puck on each side. */
const SPILL = 14;
const TURN_MS = 5200;

export function MapPuck({ levelId, state, chaptersDone, chapters }: { levelId: string; state: PuckState; chaptersDone: number; chapters: number }) {
  const { dark } = useTheme();
  const xml = useMemo(() => puckArt(state, puckTones(levelId, dark, state), { done: chaptersDone, total: chapters }), [levelId, dark, state, chaptersDone, chapters]);
  const orbit = state === 'next';
  const color = puckTones(levelId, dark, state).rim;
  return (
    <View style={styles.box}>
      {orbit && <Ring half="far" color={color} />}
      {orbit && <Ball near={false} color={color} />}
      <Art xml={xml} width={PUCK_W} />
      {orbit && <Ring half="near" color={color} />}
      {orbit && <Ball near color={color} />}
    </View>
  );
}

/**
 * Half of the orbit's line: the far half is drawn under the disc, the near half over it. Its canvas is wider than the
 * puck: a phone cuts a drawing at the edge of its canvas.
 */
function Ring({ half, color }: { half: 'far' | 'near'; color: string }) {
  const { cx, cy, rx, ry } = ORBIT;
  const d = `M${cx - rx} ${cy}A${rx} ${ry} 0 0 ${half === 'far' ? 1 : 0} ${cx + rx} ${cy}`;
  return (
    <Svg width={PUCK_W + SPILL * 2} height={PUCK_H} viewBox={`${-SPILL} 0 ${PUCK_W + SPILL * 2} ${PUCK_H}`} style={styles.ring} pointerEvents="none">
      <Path d={d} fill="none" stroke={color} strokeOpacity={half === 'far' ? 0.22 : 0.4} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

/** The ball on its orbit. It is drawn twice, under and over the disc, and each copy shows on its own half. */
function Ball({ near, color }: { near: boolean; color: string }) {
  const reduced = useReducedMotionPref();
  const turn = useSharedValue(0.13);
  useEffect(() => {
    if (!reduced) turn.set(withRepeat(withTiming(1.13, { duration: TURN_MS, easing: Easing.linear }), -1, false));
  }, [turn, reduced]);
  const style = useAnimatedStyle(() => {
    const a = turn.get() * Math.PI * 2;
    const y = Math.sin(a); // positive: the near half
    return {
      opacity: y >= 0 === near ? 1 : 0,
      transform: [{ translateX: ORBIT.cx + ORBIT.rx * Math.cos(a) - BALL / 2 }, { translateY: ORBIT.cy + ORBIT.ry * y - BALL / 2 }, { scale: 0.92 + 0.18 * y }],
    };
  });
  return <Animated.View pointerEvents="none" style={[styles.ball, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  box: { width: PUCK_W, height: PUCK_H },
  ring: { position: 'absolute', left: -SPILL, top: 0 },
  ball: { position: 'absolute', left: 0, top: 0, width: BALL, height: BALL, borderRadius: BALL / 2 },
});
