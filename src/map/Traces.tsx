// The map's background: pale paths at ±30°, the directions of the edges in the drawings, with a node at the end of
// each, in a tint of their level. They stay quiet and bend with the drum as the map scrolls. Only the ones near the
// screen are drawn.
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedProps, useAnimatedReaction } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { course } from '@/content/course';
import { bendTrace, tracesInView, type Trace } from '@/map/layout';
import type { Drum } from '@/map/rows';
import { useTheme } from '@/theme/ThemeContext';
import { traceTones } from '@/theme/tokens';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

export function Traces({ traces, width, height, drum, start }: { traces: Trace[]; width: number; height: number; drum: Drum; /** the scroll the map opens at */ start: number }) {
  const { dark } = useTheme();
  const [range, setRange] = useState<[number, number]>(() => tracesInView(traces, start, height));
  const show = (first: number, last: number) => setRange([first, last]);
  useAnimatedReaction(
    () => tracesInView(traces, drum.scroll.get(), height).join(),
    (now, before) => {
      if (now === before) return;
      const [first, last] = now.split(',').map(Number);
      scheduleOnRN(show, first, last);
    },
  );
  const tones = traceTones[dark ? 'dark' : 'light'];
  return (
    <Svg width={width} height={height} style={styles.back} pointerEvents="none">
      {traces.slice(range[0], range[1]).map((t, i) => (
        <TraceLine key={range[0] + i} trace={t} color={tones[course.levels[t.level].id]} drum={drum} />
      ))}
    </Svg>
  );
}

function TraceLine({ trace, color, drum }: { trace: Trace; color: string; drum: Drum }) {
  const { points } = trace;
  const { scroll, visible, flat } = drum;
  const path = useAnimatedProps(() => {
    const b = bendTrace(points, scroll.get(), visible, flat);
    return { d: b.d, strokeOpacity: b.opacity };
  });
  const node = useAnimatedProps(() => {
    const b = bendTrace(points, scroll.get(), visible, flat);
    return { cx: b.x, cy: b.y, fillOpacity: b.opacity };
  });
  return (
    <>
      <AnimatedPath fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" animatedProps={path} />
      <AnimatedCircle r={4.5} fill={color} animatedProps={node} />
    </>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', left: 0, top: 0 },
});
