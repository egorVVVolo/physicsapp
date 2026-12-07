// "Leave the lesson?" — slides up over the lesson when × (or Android back) is pressed mid-lesson.
// Staying is the dark main button; leaving is the quiet text button. Tapping the dimmed lesson also stays.
// Progress is already saved after every step, so leaving loses nothing.
import { useEffect, useId } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useTheme } from '@/theme/ThemeContext';
import { font, touch } from '@/theme/tokens';
import { MainButton, useReducedMotionPref } from '@/ui/parts';
import { CONTENT_MAX } from './Frame';
import { LeaveDialogBoundary, LeaveDialogDismissArea } from './LeaveDialogBoundary';

/** How long the sheet takes to slide away before it is removed (ms). */
export const LEAVE_SHEET_OUT = 200;

export type LeaveCopy = { title: string; description: string; leaveLabel: string; stayLabel: string };
const lessonCopy: LeaveCopy = {
  title: 'Leave the lesson?', description: "Your progress is saved. Next time you'll pick up on this screen.",
  leaveLabel: 'Leave', stayLabel: 'Keep going with the lesson',
};
type Props = { closing: boolean; onStay: () => void; onLeave: () => void; copy?: LeaveCopy };

export function LeaveSheet({ closing, onStay, onLeave, copy = lessonCopy }: Props) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const titleId = useId();
  const descriptionId = useId();
  const web = Platform.OS === 'web';
  const k = useSharedValue(reduced ? 1 : 0); // 0 hidden, 1 shown

  useEffect(() => {
    if (reduced) k.set(closing ? 0 : 1);
    else if (closing) k.set(withTiming(0, { duration: LEAVE_SHEET_OUT, easing: Easing.in(Easing.cubic) }));
    else k.set(withTiming(1, { duration: 300, easing: Easing.out(Easing.cubic) }));
  }, [closing, reduced, k]);

  useEffect(() => {
    if (!web) AccessibilityInfo.announceForAccessibility(`${copy.title} ${copy.description}`);
  }, [web, copy]);

  const scrim = useAnimatedStyle(() => ({ opacity: reduced ? (closing ? 0 : 1) : Math.min(1, k.get()) }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: reduced ? (closing ? 320 : 0) : (1 - k.get()) * 320 }] }));

  return (
    <LeaveDialogBoundary titleId={titleId} descriptionId={descriptionId} onStay={onStay}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }, scrim]}>
        <LeaveDialogDismissArea onStay={onStay} label={copy.stayLabel} />
      </Animated.View>
      <Animated.View accessibilityViewIsModal={!web} style={[styles.sheet, { backgroundColor: p.page, paddingBottom: insets.bottom + 16 }, sheet]}>
        <View style={styles.inner}>
          <Text nativeID={titleId} style={[styles.title, { color: p.ink }]} accessibilityRole="header">
            {copy.title}
          </Text>
          <Text nativeID={descriptionId} style={[styles.text, { color: p.muted }]}>{copy.description}</Text>
          <View style={styles.buttons}>
            <MainButton label="Keep going" onPress={onStay} />
            <Pressable accessibilityRole="button" onPress={onLeave} style={({ pressed }) => [styles.leave, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={[styles.leaveText, { color: p.ink }]}>{copy.leaveLabel}</Text>
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </LeaveDialogBoundary>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 24, paddingHorizontal: 20 },
  inner: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  title: { fontSize: 24, fontFamily: font.display },
  text: { fontSize: 16, lineHeight: 23, fontFamily: font.bodyMedium, marginTop: 8 },
  buttons: { marginTop: 22, gap: 6 },
  leave: { minHeight: touch + 4, alignItems: 'center', justifyContent: 'center' },
  leaveText: { fontSize: 17, fontFamily: font.displaySemi },
});
