// The level picker sits in front of "More past work", not a separate navigation step.
import { useEffect, useId, useRef, useState } from 'react';
import { AccessibilityInfo, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { uiIcon } from '@/art/uiIcons';
import { CONTENT_MAX } from '@/lesson/Frame';
import { LeaveDialogBoundary, LeaveDialogDismissArea } from '@/lesson/LeaveDialogBoundary';
import { TopicDisc } from '@/map/TopicDisc';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';
import { Art } from '@/ui/Art';
import { PageTurn, useLeafSize } from '@/ui/Folio';
import { MainButton, useReducedMotionPref } from '@/ui/parts';
import { levelLine, levelRows } from './reviseRows';

const IN = 300;
const OUT = 220;
const title = 'Practise a level';

export function LevelSheet({ finished, onClose }: { finished: Set<string>; onClose: () => void }) {
  const { palette: p, level } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { rows: size } = useLeafSize();
  const levels = levelRows(finished);
  const [offset, setOffset] = useState(0);
  const pages = Math.ceil(levels.length / size);
  const page = Math.min(pages - 1, Math.floor(offset / size));
  const reduced = useReducedMotionPref();
  const k = useSharedValue(reduced ? 1 : 0);
  const titleId = useId();
  const descriptionId = useId();
  const closing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const web = Platform.OS === 'web';

  useEffect(() => {
    if (!closing.current) k.set(reduced ? 1 : withTiming(1, { duration: IN, easing: Easing.out(Easing.cubic) }));
  }, [k, reduced]);
  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  const close = (then?: () => void) => {
    // Don't launch two practice sets on a fast double tap, or launch one after leaving.
    if (closing.current) return;
    closing.current = true;
    const finish = () => {
      onClose();
      then?.();
    };
    if (reduced) return finish();
    k.set(withTiming(0, { duration: OUT, easing: Easing.in(Easing.cubic) }));
    timer.current = setTimeout(finish, OUT);
  };
  const cancel = () => close();
  const scrim = useAnimatedStyle(() => ({ opacity: k.get() }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - k.get()) * 520 }] }));

  const content = <>
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: p.scrim }, scrim]}>
      {web ? <LeaveDialogDismissArea onStay={cancel} label="Close" />
        : <Pressable onPress={cancel} style={StyleSheet.absoluteFill} accessible={false} importantForAccessibility="no-hide-descendants" />}
    </Animated.View>
    <Animated.View accessibilityViewIsModal={!web} onAccessibilityEscape={cancel}
      style={[styles.sheet, { backgroundColor: p.page, maxHeight: height - insets.top, paddingBottom: insets.bottom + 16 }, sheet]}>
      <View style={styles.inner}>
        <ScrollView key={page} bounces={false} style={styles.list}>
          <Text nativeID={titleId} accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text>
          <Text nativeID={descriptionId} style={[styles.hint, { color: p.muted }]}>Up to six questions. Finish one lesson to unlock its level.</Text>
          {levels.slice(page * size, (page + 1) * size).map(r => (
            <Pressable
              key={r.levelId}
              accessibilityRole="button"
              accessibilityState={{ disabled: !r.open }}
              disabled={!r.open}
              accessibilityLabel={`${r.title}. ${levelLine(r)}`}
              onPress={() => close(() => router.push(`/practice/level-${r.levelId}` as Href))}
              style={({ pressed }) => [styles.level, { borderBottomColor: p.line, opacity: pressed ? 0.7 : 1 }]}
            >
              <TopicDisc tone={level(levelColors[r.levelId])} />
              <View style={styles.copy}>
                <Text style={[styles.levelTitle, { color: r.open ? p.ink : p.muted }]}>{r.title}</Text>
                {r.open && <Text style={[styles.levelLine, { color: p.muted }]}>{levelLine(r)}</Text>}
              </View>
              <Art xml={uiIcon(r.open ? 'forward' : 'lock')} width={r.open ? 20 : 18} color={p.muted} />
            </Pressable>
          ))}
        </ScrollView>
        <PageTurn index={page} count={pages} onChange={i => setOffset(i * size)} />
        <View style={styles.button}>
          <MainButton label="Close" onPress={cancel} />
        </View>
      </View>
    </Animated.View>
  </>;

  if (web) return <LeaveDialogBoundary titleId={titleId} descriptionId={descriptionId} onStay={cancel}>{content}</LeaveDialogBoundary>;
  return <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none"
    presentationStyle="overFullScreen" onRequestClose={cancel} onShow={() => AccessibilityInfo.announceForAccessibility(title)}>
    <View style={styles.modal}>{content}</View>
  </Modal>;
}

const styles = StyleSheet.create({
  modal: { flex: 1 },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 20, paddingHorizontal: 20 },
  inner: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center', flexShrink: 1 },
  list: { flexGrow: 0, flexShrink: 1 },
  copy: { flex: 1, minWidth: 0 },
  title: { fontFamily: font.display, fontSize: 24, lineHeight: 30 },
  hint: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, marginTop: 4, marginBottom: 8 },
  level: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  levelTitle: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 22 },
  levelLine: { fontFamily: font.body, fontSize: 15, lineHeight: 20, marginTop: 2 },
  button: { marginTop: 16 },
});
