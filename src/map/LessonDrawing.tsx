// A lesson's drawing above its puck. It is always there; the row it stands in makes it bigger and stronger on the focus
// line. In "Two motions at once" the ball flies its arc once, by its model, each time the lesson comes into focus, and
// stops where the picture has it. Reduced motion: nothing moves.
import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { lessonArt, lessonFlight, type LessonFlight } from '@/art/lessons';
import { flightPoint } from '@/art/lessons/motion';
import { iso } from '@/art/scene';
import { useTheme } from '@/theme/ThemeContext';
import { Art } from '@/ui/Art';
import { useReducedMotionPref } from '@/ui/motion';

type Props = { lessonId: string; width: number; height: number; focused: boolean };

export const LessonDrawing = memo(function LessonDrawing({ lessonId, width: boxW, height: boxH, focused }: Props) {
  const { dark } = useTheme();
  const reduced = useReducedMotionPref();
  const art = useMemo(() => lessonArt(lessonId, dark), [lessonId, dark]);
  const flight = useMemo(() => (reduced ? undefined : lessonFlight(lessonId, dark)), [lessonId, dark, reduced]);
  if (!art) return null;
  // as big as the box allows, whatever the drawing's shape
  const width = Math.min(boxW, (boxH * art.width) / art.height);
  const height = (width * art.height) / art.width;
  return (
    <View style={{ width, height }}>
      <Art xml={flight ? flight.still : art.xml} width={width} />
      {flight && <FlyingBall flight={flight} k={width / art.width} focused={focused} />}
    </View>
  );
});

function FlyingBall({ flight, k, focused }: { flight: LessonFlight; k: number; focused: boolean }) {
  const { ticks, rate, origin } = flight;
  const t = useSharedValue(ticks);
  const size = flight.size * k;
  useEffect(() => {
    // model time: steady ticks, so the ball keeps its sideways speed and gains downward speed
    if (focused) t.set(withDelay(250, withSequence(withTiming(0, { duration: 0 }), withTiming(ticks, { duration: (ticks / rate) * 1000, easing: Easing.linear }))));
  }, [focused, t, ticks, rate]);
  const style = useAnimatedStyle(() => {
    const [x, y] = iso(flightPoint(t.get()));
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
