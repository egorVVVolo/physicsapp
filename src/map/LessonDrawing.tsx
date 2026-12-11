// A lesson's drawing above its puck. It is always there; the row it stands in makes it bigger and stronger on the focus
// line. In "Two motions, one clock" the two balls land together. The static
// artwork uses exactly the same geometry and final time as the moving pair.
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming, type SharedValue } from 'react-native-reanimated';
import { lessonArt, lessonFlight, type LessonFlight } from '@/art/lessons';
import { flightScreenPoint } from '@/art/lessons/motion';
import { useTheme } from '@/theme/ThemeContext';
import { Art } from '@/ui/Art';
import { useReducedMotionPref } from '@/ui/motion';

type Props = { lessonId: string; width: number; height: number; focused: boolean };

export const LessonDrawing = memo(function LessonDrawing({ lessonId, width: boxW, height: boxH, focused }: Props) {
  const { dark } = useTheme();
  const reduced = useReducedMotionPref();
  const art = useMemo(() => lessonArt(lessonId, dark), [lessonId, dark]);
  const flight = focused && !reduced ? lessonFlight(lessonId, dark) : undefined;
  if (!art) return null;
  // as big as the box allows, whatever the drawing's shape
  const width = Math.min(boxW, (boxH * art.width) / art.height);
  const height = (width * art.height) / art.width;
  return (
    <View style={{ width, height }} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Art xml={flight ? flight.still : art.xml} width={width} />
      {flight && <Flight flight={flight} k={width / art.width} />}
    </View>
  );
});

type FlightProps = { flight: LessonFlight; k: number };

function Flight({ flight, k }: FlightProps) {
  const { ticks, rate } = flight;
  const t = useSharedValue(0);
  useEffect(() => {
    // Don't launch while passing through a row. Leaving it unmounts this
    // pair and cancels both the dwell and any running animation.
    t.set(withDelay(250, withTiming(ticks, { duration: (ticks / rate) * 1000, easing: Easing.linear })));
    return () => cancelAnimation(t);
  }, [t, ticks, rate]);
  return <>
    <FlyingBall flight={flight} k={k} t={t} dropped />
    <FlyingBall flight={flight} k={k} t={t} dropped={false} />
  </>;
}

function FlyingBall({ flight, k, t, dropped }: FlightProps & { t: SharedValue<number>; dropped: boolean }) {
  const { origin } = flight;
  const size = flight.size * k;
  const style = useAnimatedStyle(() => {
    const [x, y] = flightScreenPoint(t.get(), dropped);
    return { transform: [{ translateX: (x - origin.x) * k - size / 2 }, { translateY: (y - origin.y) * k - size / 2 }] };
  });
  return (
    <Animated.View style={[styles.ball, style]}>
      <View style={{ width: size, height: size }}>
        <Art xml={flight.ball} width={size} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  ball: { position: 'absolute', left: 0, top: 0 },
});
