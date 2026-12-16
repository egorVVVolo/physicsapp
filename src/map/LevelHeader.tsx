import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { course } from '@/content/course';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

export function headerHeight(width: number, fontScale: number, wide = false) {
  const scale = Math.max(1, Math.min(1.5, fontScale));
  const line = wide ? 30 : 26;
  // Reserve two lines before the longest section can wrap. The header must leave the
  // same room for every section so the drum does not jump when it rotates.
  const lines = !wide && (width < 345 || width / scale < 360) ? 2 : 1;
  return Math.max(wide ? 48 : 44, Math.ceil(lines * line * scale) + 6);
}
const ROLL = 13;
export const CHANGE_MS = 220;

/** How far along the levels the map's chrome is: follows `level` smoothly (at once with reduced motion). */
export function useLevelPosition(level: number): SharedValue<number> {
  const reduced = useReducedMotionPref();
  const position = useSharedValue(level);
  useEffect(() => {
    position.set(reduced ? level : withTiming(level, { duration: CHANGE_MS, easing: Easing.out(Easing.cubic) }));
  }, [level, reduced, position]);
  return position;
}

export function LevelHeader({ level, position, height, wide = false }: { level: number; position: SharedValue<number>; height: number; wide?: boolean }) {
  const { palette: p } = useTheme();
  const now = course.levels[level];
  return (
    <View style={[styles.box, { height }]}>
      <View accessible accessibilityRole="header" accessibilityLabel={`Section ${level + 1}, ${now.title}`} style={[styles.column, { borderTopColor: p.line }]}>
        {course.levels.map((l, i) => (
          <Name key={l.id} i={i} position={position}>
            <Text style={[styles.title, wide && styles.wideTitle, { color: p.ink }]} maxFontSizeMultiplier={1.5}>
              {l.title}
            </Text>
          </Name>
        ))}
      </View>
    </View>
  );
}

function Name({ i, position, children }: { i: number; position: SharedValue<number>; children: React.ReactNode }) {
  const style = useAnimatedStyle(() => {
    const d = Math.max(-1, Math.min(1, i - position.get()));
    return { opacity: Math.max(0, 1 - Math.abs(d) * 1.7), transform: [{ translateY: d * ROLL }] };
  });
  return (
    <Animated.View style={[styles.name, style]} aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { paddingHorizontal: 20 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', flex: 1, overflow: 'hidden', borderTopWidth: StyleSheet.hairlineWidth },
  name: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  title: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 26, textAlign: 'center' },
  wideTitle: { fontSize: 24, lineHeight: 30 },
});
