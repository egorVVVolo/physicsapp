// Small entrance animations shared by lesson screens. All run on the UI thread (Reanimated) and once only;
// with reduced motion everything is simply shown.
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { motion } from '@/theme/tokens';

const MotionPref = createContext<boolean | null>(null);

/** One live system preference for all screens, available before an entrance's first paint. */
export function MotionProvider({ children }: { children: ReactNode }) {
  const startup = useReducedMotion();
  const [reduced, setReduced] = useState(startup);
  useEffect(() => {
    let useInitialRead = true;
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', next => {
      useInitialRead = false;
      setReduced(next);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(next => {
      if (useInitialRead) setReduced(next);
    }).catch(() => {});
    return () => { useInitialRead = false; sub?.remove(); };
  }, []);
  return <MotionPref.Provider value={reduced}>{children}</MotionPref.Provider>;
}

export function useReducedMotionPref(): boolean {
  const startup = useReducedMotion();
  return useContext(MotionPref) ?? startup;
}

const out = Easing.out(Easing.cubic);

/**
 * A short directional handoff, readable on the first frame. The outgoing page is not kept for a crossfade.
 * `still`: shown as it is, without moving (decided when it mounts).
 */
export function ScreenEnter({ children, still = false, from = 16, axis = 'x', style }: {
  children: ReactNode; still?: boolean; from?: number; axis?: 'x' | 'y'; style?: StyleProp<ViewStyle>;
}) {
  const reduced = useReducedMotionPref();
  const k = useSharedValue(still || reduced ? 1 : 0);
  useEffect(() => {
    k.set(still || reduced ? 1 : withTiming(1, { duration: motion.base, easing: out }));
  }, [k, reduced, still]);
  const anim = useAnimatedStyle(() => {
    const progress = still || reduced ? 1 : k.get();
    const offset = (1 - progress) * from;
    return { opacity: 0.72 + progress * 0.28, transform: axis === 'y' ? [{ translateY: offset }] : [{ translateX: offset }] };
  });
  const panel = <Animated.View style={[style ?? styles.fill, anim]}>{children}</Animated.View>;
  // A full-width web panel translated by 16px can enlarge the *document* scroll area
  // even after it settles. Clip only the horizontal spill at a stationary viewport.
  // Leave native and inset block layouts unchanged. Do not remount on motion preference changes.
  return Platform.OS === 'web' && style === undefined ? <View style={webPanelViewport}>{panel}</View> : panel;
}

/** Further than this the block was off the screen anyway: it glides in from just above the edge. */
const GLIDE_MAX = 320;

/**
 * A block that was already on the screen before (the figure sheet kept from the screen before) glides back
 * from where it was, `fromY` pt higher, into its place: it moves, so it eases in and out.
 */
export function Glide({ children, fromY }: { children: ReactNode; fromY: number }) {
  const reduced = useReducedMotionPref();
  const y = useSharedValue(reduced ? 0 : -Math.min(Math.max(0, fromY), GLIDE_MAX));
  useEffect(() => {
    y.set(reduced ? 0 : withTiming(0, { duration: motion.screen, easing: Easing.inOut(Easing.cubic) }));
  }, [y, reduced]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: reduced ? 0 : y.get() }] }));
  return <Animated.View style={anim}>{children}</Animated.View>;
}

/** One block of a screen rises into place after `delay` ms. */
export function Rise({ children, delay = 0, style }: { children: ReactNode; delay?: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotionPref();
  const k = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    k.set(reduced ? 1 : withDelay(delay, withTiming(1, { duration: 380, easing: out })));
  }, [k, delay, reduced]);
  const anim = useAnimatedStyle(() => {
    const progress = reduced ? 1 : k.get();
    return { opacity: progress, transform: [{ translateY: (1 - progress) * 12 }] };
  });
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** A quick "pop": scale up a little and ease back (no overshoot), each time `trigger` becomes true. */
export function Pop({ children, trigger, style }: { children: ReactNode; trigger: boolean; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotionPref();
  const s = useSharedValue(1);
  useEffect(() => {
    if (!trigger || reduced) return;
    s.set(withSequence(withTiming(1.05, { duration: 140, easing: out }), withTiming(1, { duration: 260, easing: Easing.inOut(Easing.cubic) })));
  }, [trigger, reduced, s]);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

/** A "no" shake of the head: a short sideways wobble, each time `trigger` becomes true (a wrong card). */
export function Shake({ children, trigger, style }: { children: ReactNode; trigger: boolean; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotionPref();
  const x = useSharedValue(0);
  useEffect(() => {
    if (!trigger || reduced) return;
    const step = (to: number) => withTiming(to, { duration: 95, easing: out }); // 4 × 95 = 380 ms
    x.set(withSequence(step(-7), step(6), step(-4), step(0)));
  }, [trigger, reduced, x]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  return <Animated.View style={[style, anim]}>{children}</Animated.View>;
}

const SPARKS = 8;

/** Short strokes shooting out from a point once (a right answer). Place it over the spot it bursts from. */
export function Sparks({ color, size = 64 }: { color: string; size?: number }) {
  const reduced = useReducedMotionPref();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!reduced) t.set(withTiming(1, { duration: 620, easing: Easing.out(Easing.quad) }));
  }, [t, reduced]);
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={[styles.sparks, { width: size, height: size, marginLeft: -size / 2, marginTop: -size / 2 }]}>
      {Array.from({ length: SPARKS }, (_, i) => (
        <Spark key={i} i={i} t={t} color={color} reach={size / 2} />
      ))}
    </View>
  );
}

function Spark({ i, t, color, reach }: { i: number; t: { get: () => number }; color: string; reach: number }) {
  const angle = (i / SPARKS) * 2 * Math.PI - Math.PI / 2;
  const len = i % 2 ? 7 : 10;
  const style = useAnimatedStyle(() => {
    const k = t.get();
    const r = reach * (0.35 + 0.65 * k);
    return {
      opacity: k < 0.1 ? k * 10 : Math.max(0, 1 - (k - 0.4) / 0.6),
      transform: [{ translateX: Math.cos(angle) * r }, { translateY: Math.sin(angle) * r }, { rotate: `${angle + Math.PI / 2}rad` }, { scaleY: 1 - 0.5 * k }],
    };
  });
  return <Animated.View style={[styles.spark, { height: len, marginTop: -len / 2, backgroundColor: color }, style]} />;
}

// CSS `clip` doesn't create a competing scroll container for the controls within.
const webPanelViewport = { flex: 1, overflowX: 'clip' } as const;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  sparks: { position: 'absolute', left: '50%', top: '50%' },
  spark: { position: 'absolute', left: '50%', top: '50%', width: 2.6, marginLeft: -1.3, borderRadius: 1.3 },
});
