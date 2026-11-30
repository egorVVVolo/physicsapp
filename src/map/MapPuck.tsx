// A puck of the map: no icon. Done in its level's colour with a check (a gold rim when every Skill check answer was
// right on your own), the next one with a ring pulsing out of it, a locked one grey.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';
import type { PuckState } from '@/map/states';
import { useTheme } from '@/theme/ThemeContext';
import { lockedPuck, puckTones, reward } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

export const PUCK_W = 100;
export const PUCK_H = 62;
/** The centre of the top face, from the puck's top edge. */
export const PUCK_FACE = 24;

export function MapPuck({ levelId, state }: { levelId: string; state: PuckState }) {
  const { dark } = useTheme();
  const { face, side } = state === 'locked' ? lockedPuck[dark ? 'dark' : 'light'] : puckTones(levelId, dark);
  const checked = state === 'gold' || state === 'done';
  return (
    <View style={styles.box}>
      {state === 'next' && <Pulse color={face} />}
      <Svg width={PUCK_W} height={PUCK_H} viewBox="0 0 100 62">
        <Ellipse cx={50} cy={37} rx={46} ry={24} fill={side} />
        <Rect x={4} y={24} width={92} height={13} fill={side} />
        <Ellipse cx={50} cy={24} rx={46} ry={24} fill={face} />
        {state === 'gold' && <Ellipse cx={50} cy={24} rx={44} ry={22} fill="none" stroke={reward.face} strokeWidth={4} />}
        {checked && <Path d="M39 24.5l7.5 5 15-10" fill="none" stroke="#FFFFFF" strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" />}
      </Svg>
    </View>
  );
}

/** A ring leaving the top face, again and again (1.8 s). Still and hidden with reduced motion. */
function Pulse({ color }: { color: string }) {
  const reduced = useReducedMotionPref();
  const k = useSharedValue(0);
  useEffect(() => {
    if (!reduced) k.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1, false));
  }, [k, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: 0.55 * (1 - k.get()), transform: [{ scale: 1 + 0.32 * k.get() }] }));
  if (reduced) return null;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.pulse, style]}>
      <Svg width={PUCK_W} height={PUCK_H} viewBox="0 0 100 62">
        <Ellipse cx={50} cy={24} rx={46} ry={23} fill="none" stroke={color} strokeWidth={3} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { width: PUCK_W, height: PUCK_H },
  pulse: { transformOrigin: `${PUCK_W / 2}px ${PUCK_FACE}px` },
});
