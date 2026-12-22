import { memo, useEffect, useId } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { useReducedMotionPref } from '@/ui/motion';

// Let the light change behind the sample. Moving the SVG itself would
// also move the reference marks the learner needs for a comparison.
export const ObservationLight = memo(function ObservationLight({ accent, focused }: {
  accent: string; focused: boolean;
}) {
  const { dark } = useTheme();
  const id = 'light' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduced = useReducedMotionPref();
  const focus = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    const target = focused ? 1 : 0;
    focus.set(reduced ? target : withTiming(target, { duration: 360, easing: Easing.inOut(Easing.cubic) }));
  }, [focus, focused, reduced]);
  const light = useAnimatedStyle(() => ({
    transform: [{ scale: 1 - .24 * focus.get() }],
    opacity: (dark ? .17 : .11) + focus.get() * (dark ? .09 : .06),
  }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, light]} aria-hidden>
    <Svg width="100%" height="100%" viewBox="0 0 340 230" preserveAspectRatio="none">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={accent} />
          <Stop offset=".54" stopColor={accent} stopOpacity={.65} />
          <Stop offset="1" stopColor={accent} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={340} height={230} fill={'url(#' + id + ')'} />
    </Svg>
  </Animated.View>;
});
