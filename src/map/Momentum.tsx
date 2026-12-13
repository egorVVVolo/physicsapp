// One Home target for the current streak and a seven-day history. Viewing it
// never earns a day; the lesson and practice finish paths own that decision.
import { useEffect, useId, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { object } from '@/art/objects';
import { CONTENT_MAX } from '@/lesson/Frame';
import { LeaveDialogBoundary, LeaveDialogDismissArea } from '@/lesson/LeaveDialogBoundary';
import { currentRun, dayKey, longestRun, type Streak } from '@/session/streak';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue, font, reward } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { MainButton, Mark } from '@/ui/parts';
import { useReducedMotionPref } from '@/ui/motion';

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/** What the streak looks like today. */
export function momentumOf(s: Streak, today = dayKey(new Date())) {
  const { count, spinning } = currentRun(s, today);
  const paused = count === 0 && s.days.length > 0;
  return { count, spinning, paused, longest: longestRun(s) };
}

type MomentumProps = { streak: Streak; now?: Date };

function Top({ resting, width }: { resting: boolean; width: number }) {
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Art xml={object(resting ? 'topResting' : 'top', courseBlue, reward)} width={width} />
    </View>
  );
}

export function MomentumChip({ streak, now = new Date(), onPress }: MomentumProps & { onPress: () => void }) {
  const { palette: p } = useTheme();
  const { count, paused } = momentumOf(streak, dayKey(now));
  const trigger = useRef<ComponentRef<typeof Pressable>>(null);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Study streak: ${days(count)}`}
      ref={trigger}
      onPress={() => {
        if (Platform.OS === 'web' && trigger.current instanceof HTMLElement) trigger.current.focus({ preventScroll: true });
        onPress();
      }}
      style={({ pressed }) => [styles.chip, { borderColor: p.chipLine, backgroundColor: p.page, transform: [{ translateY: pressed ? 2 : 0 }] }]}
    >
      <Top resting={paused} width={28} />
      <Text style={[styles.chipText, { color: p.ink }]}>{count}</Text>
    </Pressable>
  );
}

const OUT = 200;
const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function MomentumSheet({ streak, now = new Date(), onClose }: MomentumProps & { onClose: () => void }) {
  const { palette: p } = useTheme();
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const k = useSharedValue(reduced ? 1 : 0);
  const titleId = useId();
  const captionId = useId();
  const web = Platform.OS === 'web';
  const closing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const { count, spinning, longest } = momentumOf(streak, dayKey(now));
  const title = `${count}-day streak`;
  const caption = spinning
    ? 'Today counts. Come back tomorrow to add another day.'
    : 'Finish a lesson or a full practice set to count today.';

  useEffect(() => {
    if (!closing.current) k.set(reduced ? 1 : withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) }));
  }, [k, reduced]);
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    if (!web) AccessibilityInfo.announceForAccessibility(`${title}. ${caption}`);
  }, [title, caption, web]);

  const close = () => {
    if (closing.current) return;
    closing.current = true;
    if (reduced) return onClose();
    k.set(withTiming(0, { duration: OUT, easing: Easing.in(Easing.cubic) }));
    timer.current = setTimeout(onClose, OUT);
  };

  // Calendar arithmetic, not 24-hour intervals: the last day is always local today.
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (6 - i));
    const key = dayKey(date);
    return { key, name: weekdays[date.getDay()], today: i === 6, done: streak.days.includes(key) };
  });
  const weekCount = week.filter(d => d.done).length;
  const history = week.map(d => `${d.today ? 'Today' : d.name}: ${d.done ? 'counted' : 'not counted'}`).join('. ');
  const scrim = useAnimatedStyle(() => ({ opacity: k.get() }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - k.get()) * 420 }] }));

  const content = <>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }, scrim]}>
      {web ? <LeaveDialogDismissArea onStay={close} label="Close" />
        : <Pressable style={StyleSheet.absoluteFill} onPress={close} accessible={false} importantForAccessibility="no-hide-descendants" />}
    </Animated.View>
    <Animated.View accessibilityViewIsModal={!web} style={[styles.sheet, { backgroundColor: p.page, maxHeight: '100%', paddingTop: 20 }, sheet]}>
      <ScrollView bounces={false} alwaysBounceVertical={false} contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}>
        <View style={styles.inner}>
          <Top resting={!count} width={84} />
          <Text nativeID={titleId} style={[styles.title, { color: p.ink }]} accessibilityRole="header">{title}</Text>
          <Text nativeID={captionId} style={[styles.caption, { color: p.muted }]}>{caption}</Text>
          <Text style={[styles.period, { color: p.ink }]}>Last 7 days</Text>
          <View style={styles.week} accessible accessibilityRole="image" accessibilityLabel={`${weekCount} of 7 days. ${history}`}>
            {week.map(d => (
              <View key={d.key} style={styles.day}>
                <View style={[
                  styles.dot,
                  d.done ? { backgroundColor: reward.face, borderColor: reward.side } : { borderColor: p.lineStrong },
                  d.today && { borderColor: p.ink },
                ]}>
                  {d.done && <Mark kind="ok" color={reward.on} />}
                </View>
                <Text style={[styles.letter, { color: d.today ? p.ink : p.muted }]}>{d.name[0]}</Text>
              </View>
            ))}
          </View>
          {longest > 0 && <Text style={[styles.longest, { color: p.muted }]}>Longest: {days(longest)}</Text>}
          <View style={styles.button}>
            <MainButton label="Got it" onPress={close} />
          </View>
        </View>
      </ScrollView>
    </Animated.View>
  </>;
  if (web) return (
    <LeaveDialogBoundary titleId={titleId} descriptionId={captionId} onStay={close}>{content}</LeaveDialogBoundary>
  );
  return <Modal transparent visible onRequestClose={close}>{content}</Modal>;
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, minWidth: 44, paddingHorizontal: 10, borderWidth: 2, borderBottomWidth: 4, borderRadius: 999, justifyContent: 'center' },
  chipText: { fontFamily: font.displaySemi, fontSize: 18, fontVariant: ['tabular-nums'] },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20 },
  inner: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', alignItems: 'center' },
  title: { fontFamily: font.display, fontSize: 26, lineHeight: 32, marginTop: 6, textAlign: 'center' },
  caption: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, marginTop: 6, textAlign: 'center', maxWidth: 330 },
  period: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, marginTop: 20 },
  week: { flexDirection: 'row', justifyContent: 'space-between', width: '100%', maxWidth: 300, marginTop: 12 },
  day: { alignItems: 'center', gap: 4 },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 2.5, justifyContent: 'center', alignItems: 'center' },
  letter: { fontFamily: font.bodySemi, fontSize: 15, lineHeight: 20 },
  longest: { fontFamily: font.bodyMedium, fontSize: 16, marginTop: 12, textAlign: 'center' },
  button: { alignSelf: 'stretch', marginTop: 20 },
});
