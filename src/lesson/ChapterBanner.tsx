// The chapter name briefly borrows the progress rail. It must not hide a
// question, an axis, or the first available answer while the learner reads.
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeContext';
import { font, motion, type LevelColor } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

export const BANNER_HOLD = 1400;

export function ChapterBanner({ n, title, color }: { n: number; title: string; color: LevelColor }) {
  const { palette: p, level } = useTheme();
  const c = level(color);
  const reduced = useReducedMotionPref();
  const k = useSharedValue(reduced ? 1 : 0);
  const [shown, setShown] = useState(true);
  useEffect(() => {
    const d = reduced ? 0 : motion.base;
    if (reduced) k.set(1);
    else k.set(withSequence(
      withTiming(1, { duration: d, easing: Easing.out(Easing.cubic) }),
      withDelay(BANNER_HOLD, withTiming(0, { duration: d, easing: Easing.in(Easing.cubic) })),
    ));
    // A hidden announcement must leave the accessibility tree as well.
    const expiry = setTimeout(() => setShown(false), BANNER_HOLD + 2 * d);
    return () => clearTimeout(expiry);
  }, [k, reduced]);
  const anim = useAnimatedStyle(() => ({ opacity: k.get() }));
  if (!shown) return null;
  return (
    <Animated.View style={[styles.wrap, { backgroundColor: p.page }, anim]} pointerEvents="none"
      testID="chapter-announcement" accessible accessibilityLiveRegion="polite" accessibilityLabel={`Chapter ${n + 1}: ${title}`}>
      <View style={[styles.step, { backgroundColor: c.soft }]}>
        <Text style={[styles.index, { color: c.text }]} maxFontSizeMultiplier={1.2}>{n + 1}</Text>
      </View>
      <Text style={[styles.text, { color: p.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.88}>{title}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, bottom: 0, left: 64, right: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  step: { minWidth: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  index: { fontFamily: font.displaySemi, fontSize: 16, lineHeight: 20 },
  text: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, flexShrink: 1 },
});
