// The drawing of the lesson in focus, rising above its puck: it fades in as it comes up and grows a little, with no
// spring; leaving the focus it fades out quickly. In "Two motions at once" the ball then flies its arc once, by its
// model, and stops where the picture has it. Reduced motion: the drawing is simply there, nothing moves.
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { lessonArt, lessonFlight, type LessonFlight } from '@/art/lessons';
import { flightPoint } from '@/art/lessons/motion';
import { iso } from '@/art/scene';
import { useTheme } from '@/theme/ThemeContext';
import { Art } from '@/ui/Art';
import { useReducedMotionPref } from '@/ui/motion';

/** The box above the puck the drawing fits into. */
export const ART_BOX = { width: 184, height: 164 };
const IN = 340;
const OUT = 140;
const EASE = Easing.bezier(0.2, 0.7, 0.2, 1);

export function ArtRise({ lessonId, shown }: { lessonId: string; shown: boolean }) {
  // the drawing is only built while it is on screen: it stays a moment after leaving the focus, to fade out
  const [mounted, setMounted] = useState(shown);
  if (shown && !mounted) setMounted(true);
  useEffect(() => {
    if (shown) return;
    const t = setTimeout(() => setMounted(false), OUT + 40);
    return () => clearTimeout(t);
  }, [shown]);
  return mounted ? <Drawing lessonId={lessonId} shown={shown} /> : null;
}

function Drawing({ lessonId, shown }: { lessonId: string; shown: boolean }) {
  const { dark } = useTheme();
  const reduced = useReducedMotionPref();
  const fade = useSharedValue(0);
  const up = useSharedValue(0);
  useEffect(() => {
    fade.set(withTiming(shown ? 1 : 0, { duration: shown ? 240 : OUT, easing: EASE }));
    up.set(reduced ? 1 : withTiming(shown ? 1 : 0, { duration: shown ? IN : OUT, easing: EASE }));
  }, [shown, reduced, fade, up]);
  const style = useAnimatedStyle(() => ({ opacity: fade.get(), transform: [{ translateY: 14 * (1 - up.get()) }, { scale: 0.9 + 0.1 * up.get() }] }));

  const art = lessonArt(lessonId, dark);
  if (!art) return null;
  const width = Math.min(ART_BOX.width, (ART_BOX.height * art.width) / art.height);
  const height = (width * art.height) / art.width;
  const flight = reduced ? undefined : lessonFlight(lessonId, dark);
  return (
    <Animated.View style={[styles.art, { width, height }, style]}>
      <Art xml={flight ? flight.still : art.xml} width={width} />
      {flight && <FlyingBall flight={flight} k={width / art.width} />}
    </Animated.View>
  );
}

function FlyingBall({ flight, k }: { flight: LessonFlight; k: number }) {
  const t = useSharedValue(0);
  const { ticks, rate, origin } = flight;
  const size = flight.size * k;
  useEffect(() => {
    // model time: steady ticks, so the ball keeps its sideways speed and gains downward speed
    t.set(withDelay(120, withTiming(ticks, { duration: (ticks / rate) * 1000, easing: Easing.linear })));
  }, [t, ticks, rate]);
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
  art: { transformOrigin: '50% 100%' },
  ball: { position: 'absolute', left: 0, top: 0 },
});
