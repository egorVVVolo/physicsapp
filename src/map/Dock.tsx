// The one lesson action. Its label changes with the selected puck, not its position.
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { course } from '@/content/course';
import { CONTENT_MAX } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, type LevelColor } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';

/** The room the card takes at the bottom of the map: the focus line is measured against what is above it. */
export const DOCK_H = 92;
/** How far the wash reaches above the card. */
const REACH = 130;
export const WASH_H = DOCK_H + REACH;

type Props = { testID?: string; height?: number; wide?: boolean; bottomPadding?: number; label: string; locked: boolean; settling?: boolean; color: LevelColor; position: SharedValue<number>; onPress: () => void };

export function Dock({ testID, height = DOCK_H, bottomPadding = 16, wide = false, label, locked, settling, color, position, onPress }: Props) {
  const { palette: p } = useTheme();
  return (
    <View pointerEvents="box-none" style={[styles.dock, { height, paddingBottom: bottomPadding }]}>
      {/* covers what scrolls on under the card, in the same colour as the wash behind */}
      <Wash position={position} name="cover" full={0} />
      <View style={styles.column}>
        {locked ? (
          <View accessible accessibilityRole="button" accessibilityState={{ disabled: true }} aria-disabled style={[styles.locked, { backgroundColor: p.disabled }]}>
            <Text style={[styles.lockedText, wide && styles.lockedWide, { color: p.onDisabled }]} maxFontSizeMultiplier={1.5}>
              {label}
            </Text>
          </View>
        ) : (
          <MainButton testID={testID} label={label} onPress={onPress} tone="level" color={color} disabled={settling} keepToneWhenDisabled />
        )}
      </View>
    </View>
  );
}

/**
 * The soft colour at the bottom of the map, in the colour of the level in view: it fades in from the top of its box and
 * is full from `full` of the way down. One lies behind the map's rows; a shorter one covers them under the card.
 */
export function Wash({ position, name, full }: { position: SharedValue<number>; name: string; full: number }) {
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      {course.levels.map((l, i) => (
        <LevelWash key={l.id} i={i} position={position} id={`wash-${name}-${l.id}`} full={full} />
      ))}
    </View>
  );
}

/** One level's wash. All six lie on top of each other; only their strength changes, so nothing is drawn again. */
function LevelWash({ i, position, id, full }: { i: number; position: SharedValue<number>; id: string; full: number }) {
  const { level } = useTheme();
  const soft = level(levelColors[course.levels[i].id]).soft;
  const style = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - Math.abs(i - position.get())) }));
  if (full === 0) return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: soft }, style]} />;
  return (
    <Animated.View style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={soft} stopOpacity={0} />
            <Stop offset={full} stopColor={soft} stopOpacity={1} />
            <Stop offset="1" stopColor={soft} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0, justifyContent: 'flex-end', paddingHorizontal: 16 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  // as tall as the main button with its lip, so the card does not jump
  locked: { minHeight: 58, borderRadius: 999, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  lockedText: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 22, textAlign: 'center' },
  lockedWide: { fontSize: 20, lineHeight: 26 },
});
