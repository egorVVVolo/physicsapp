import { useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import { Circle, G, Path } from 'react-native-svg';
import { useReducedMotionPref } from '@/ui/motion';

const AnimatedG = Animated.createAnimatedComponent(G);
const web = Platform.OS === 'web';

// A single approach, never a loop. A shared distance ratio is meaningful
// for the two trolleys. Start is available before the first frame.
export function Travel({ dx = 0, dy = 0, children }: { dx?: number; dy?: number; children: ReactNode }) {
  const reduced = useReducedMotionPref();
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    t.set(reduced ? 1 : withTiming(1, { duration: 840, easing: Easing.linear }));
    return () => cancelAnimation(t);
  }, [reduced, t]);
  const move = useAnimatedProps<{ matrix?: number[]; transform?: string }>(() => {
    const x = dx * (t.get() - 1);
    const y = dy * (t.get() - 1);
    return web ? { transform: 'translate(' + x + ' ' + y + ')' } : { matrix: [1, 0, 0, 1, x, y] };
  });
  return reduced ? <G>{children}</G> : <AnimatedG animatedProps={move}>{children}</AnimatedG>;
}

export function Wheel({ x, y, r = 16 }: { x: number; y: number; r?: number }) {
  return <G transform={'translate(' + x + ' ' + y + ') scale(' + r / 16 + ')'}>
    <Circle cx={4} cy={-2} r={16} fill="#131A2B" />
    <Circle r={16} fill="#303B53" />
    <Path d="M-12 -3A12.4 12.4 0 0 1 4 -11.8" stroke="#647189" strokeWidth={2} fill="none" />
    <Circle r={8.5} fill="#C5D1E4" />
    <Circle r={4} fill="#576982" />
  </G>;
}
