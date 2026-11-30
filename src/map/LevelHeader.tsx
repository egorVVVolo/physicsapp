// The level you are looking at, always on top of the map. When the lesson in focus belongs to another level, the old
// name rolls out and the new one rolls in (from below going down the course, from above going back up), and the plate's
// border and lip turn to the new level's colour. One shared value moves it all, so a change can turn back half way.
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, interpolateColor, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { course } from '@/content/course';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { darkSolidTones, font, levelColors, solidTones } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

export const HEADER_H = 84;
const CARD_H = 70;
const LIP_H = 5;
const ROLL = 26;
export const CHANGE_MS = 380;

/** How far along the levels the map's chrome is: follows `level` smoothly (at once with reduced motion). */
export function useLevelPosition(level: number): SharedValue<number> {
  const reduced = useReducedMotionPref();
  const position = useSharedValue(level);
  useEffect(() => {
    position.set(reduced ? level : withTiming(level, { duration: CHANGE_MS, easing: Easing.out(Easing.cubic) }));
  }, [level, reduced, position]);
  return position;
}

export function LevelHeader({ level, position }: { level: number; position: SharedValue<number> }) {
  const { palette: p, dark, level: themed } = useTheme();
  const tones = (dark ? darkSolidTones : solidTones).levels;
  const stops = course.levels.map((_, i) => i);
  const borders = course.levels.map((l) => (dark ? tones[l.id].tone.right : tones[l.id].tone.top));
  const lips = course.levels.map((l) => (dark ? tones[l.id].pale.left : tones[l.id].tone.top));
  const border = useAnimatedStyle(() => ({ borderColor: interpolateColor(position.get(), stops, borders) }));
  const lip = useAnimatedStyle(() => ({ backgroundColor: interpolateColor(position.get(), stops, lips) }));
  const now = course.levels[level];
  return (
    <View style={styles.box}>
      <View accessible accessibilityRole="header" accessibilityLabel={`Level ${level + 1}, ${now.title}`} style={styles.column}>
        <Animated.View style={[styles.lip, lip]} />
        <Animated.View style={[styles.card, { backgroundColor: p.page }, border]}>
          {course.levels.map((l, i) => (
            <Name key={l.id} i={i} position={position}>
              <Text style={[styles.number, { color: themed(levelColors[l.id]).text }]} maxFontSizeMultiplier={1.15}>
                LEVEL {i + 1}
              </Text>
              <Text style={[styles.title, { color: p.ink }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.15}>
                {l.title}
              </Text>
            </Name>
          ))}
        </Animated.View>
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
    <Animated.View style={[styles.name, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  box: { height: HEADER_H, paddingHorizontal: 20, paddingTop: 2 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', height: CARD_H + LIP_H },
  lip: { position: 'absolute', left: 0, right: 0, top: LIP_H, height: CARD_H, borderRadius: 22 },
  card: { height: CARD_H, borderRadius: 22, borderWidth: 2.5, overflow: 'hidden' },
  name: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  number: { fontFamily: font.bodyBold, fontSize: 13, lineHeight: 17, letterSpacing: 0.8 },
  title: { fontFamily: font.display, fontSize: 23, lineHeight: 29 },
});
