// Screens without a graded answer: intro, text, prediction and the Skill check splash.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Fig, IntroScreen, Lesson, PredictScreen, TextScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { useTheme } from '@/theme/ThemeContext';
import { observation } from '../opening';
import { shuffled } from '@/session/shuffle';
import { font, motion, type LevelColor } from '@/theme/tokens';
import { CloseIcon, MainButton, OptionCard, OptionList } from '@/ui/parts';
import { useReducedMotionPref } from '@/ui/motion';
import { feedback } from '@/ui/feedback';
import { Frame } from '../Frame';
import { Body, Prompt, TermCard, Title } from '../text';
import { ReadingNav, useReadingPages } from './ReadingNav';

export function IntroView({ screen, figN, onNext }: { screen: IntroScreen; figN: number; onNext: () => void }) {
  const { palette: p } = useTheme();
  const { width, height } = useWindowDimensions();
  const short = width <= 520 && height <= 680;
  const [focused, setFocused] = useState(false);
  const scene = useMemo(() => observation(screen.fig), [screen.fig]);
  const start = <MainButton label="Start" onPress={onNext} />;
  if (!scene) return <Frame fig={<Sheet fig={screen.fig} n={figN} />} footer={start}>
    <Title>{screen.title}</Title>
    <Body>{screen.body}</Body>
  </Frame>;

  const control = <Pressable testID="opening-observation" accessibilityRole="button"
    accessibilityState={{ selected: focused }} aria-pressed={focused}
    onPress={() => { feedback.pick(); setFocused(!focused); }}
    style={({ pressed }) => [styles.focus, { backgroundColor: pressed || focused ? p.selectBg : p.pillBg }]}>
    <Text style={[styles.focusLabel, { color: p.ink }]}>{focused ? 'Back to setup' : scene.label}</Text>
  </Pressable>;
  const caption = focused ? scene.note : scene.setup ?? screen.body;
  return (
    <Frame center footer={start} figAfter={room => <Sheet fig={focused ? scene.fig : screen.fig} n={figN}
      opening={{ control, room, description: focused ? scene.after : scene.before }} />}>
      <Text accessibilityRole="header" style={[styles.openingTitle, short && styles.shortTitle, { color: p.ink }]}>{screen.title}</Text>
      <Body style={short && styles.shortLead} accessibilityLiveRegion="polite">{caption}</Body>
    </Frame>
  );
}

/**
 * A phone keeps one new idea in focus. An authored figure stays with its explanation;
 * an inherited still only sets up the first part. Moving Back does not change run state.
 */
export function TextView({ screen, figN, carried, onNext, sequential = false }: { screen: TextScreen; figN: number; carried?: Fig; onNext: () => void; sequential?: boolean }) {
  const paged = useReadingPages();
  const total = screen.body.length;
  const [part, setPart] = useState(0);
  const staged = sequential || total === 2 || (paged && total > 1);
  const shown = staged ? Math.min(part + 1, total) : total;
  const from = paged && staged ? shown - 1 : 0;
  const sheet = screen.fig
    ? <Sheet fig={screen.fig} n={figN} />
    : carried && (!paged || part === 0) ? <Sheet fig={carried} n={figN} compact /> : undefined;
  const more = () => {
    if (shown >= total) return onNext();
    feedback.step(shown / total);
    setPart(part + 1);
  };
  return (
    <Frame fig={sheet} follow={paged ? undefined : shown} scrollToTop={paged ? part : undefined} footer={
      <ReadingNav back={paged && part > 0 ? () => setPart(part - 1) : undefined}>
        <MainButton label="Continue" onPress={more} />
      </ReadingNav>
    }>
      {screen.title && <Title>{screen.title}</Title>}
      {screen.body.slice(from, shown).map((para, i) => <Body key={from + i}>{para}</Body>)}
      {screen.card && shown >= total && <TermCard key="card" term={screen.card.term} text={screen.card.text} />}
    </Frame>
  );
}

/** A prediction: any pick is fine. Once picked, the button says what comes next ("Let's find out").
 * The pick is kept and shown again when the story comes back to it. */
export function PredictView({ screen, figN, picked, onPick, onNext }: { screen: PredictScreen; figN: number; picked?: string; onPick: (id: string) => void; onNext: () => void }) {
  const [sel, setSel] = useState<string | null>(picked ?? null);
  const options = useMemo(() => shuffled(screen.options, screen.id), [screen]);
  return (
    <Frame fig={screen.fig && <Sheet fig={screen.fig} n={figN} />} footer={<MainButton label={sel ? screen.after : 'Continue'} onPress={onNext} disabled={!sel} />}>
      <Prompt>{screen.prompt}</Prompt>
      <OptionList grid>
        {options.map((o) => (
          <View key={o.id} style={styles.half}>
            <OptionCard
              compact
              label={o.label}
              state={sel === o.id ? 'selected' : 'idle'}
              onPress={() => {
                feedback.pick();
                setSel(o.id);
                onPick(o.id);
              }}
            />
          </View>
        ))}
      </OptionList>
    </Frame>
  );
}

const FLOOD_EASE = Easing.inOut(Easing.cubic);
const MARK_STAGGER = 70;

/**
 * One station per answer, linked in the order the learner will encounter
 * them. A two-part final problem is visibly 4a → 4b, not a surprise fifth
 * submission. The workout has just had its own brief; don't repeat it.
 */
export function CheckIntroView({ lesson, color, onNext, onClose }: {
  lesson: Lesson; color: LevelColor; onNext: () => void; onClose: () => void;
}) {
  const { palette: p, level } = useTheme();
  const c = level(color);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotionPref();
  const R = Math.hypot(width / 2, height);
  const count = lesson.skillCheck.length;
  const last = lesson.skillCheck[count - 1];
  const parts = last?.kind === 'examCard' ? last.parts.length : 1;
  const workout = lesson.id === 'motion-workout';
  const labels = lesson.skillCheck.flatMap((s, i) => s.kind === 'examCard'
    ? s.parts.map((_, j) => `${i + 1}${String.fromCharCode(97 + j)}`) : [String(i + 1)]);
  const showSequence = !workout && labels.length <= 6;
  const k = useSharedValue(reduced ? 1 : 0);
  useEffect(() => { feedback.flood(); }, []);
  useEffect(() => {
    k.set(reduced ? 1 : withTiming(1, { duration: motion.base, easing: FLOOD_EASE }));
  }, [k, reduced]);
  // One quiet cue per question, not per mark.
  useEffect(() => {
    if (reduced || !showSequence) return;
    const timers = Array.from({ length: count }, (_, i) =>
      setTimeout(() => feedback.step(i / count), motion.base + i * MARK_STAGGER));
    return () => timers.forEach(clearTimeout);
  }, [count, reduced, showSequence]);
  const flood = useAnimatedStyle(() => ({ transform: [{ scale: k.get() }] }));
  const rule = workout ? 'Your first answer counts. Open **Why?** after checking it to review your method.'
    : parts > 1 ? 'One try per part. Open **Why?** after each answer to see the method.'
    : 'One try per question. Open **Why?** after each answer to see the method.';

  return (
    <View style={[styles.splash, { backgroundColor: p.page, paddingTop: insets.top + 6, paddingBottom: insets.bottom }]}>
      <Animated.View pointerEvents="none" style={[styles.flood, { width: 2 * R, height: 2 * R,
        borderRadius: R, marginLeft: -R, bottom: insets.bottom + 44 - R, backgroundColor: c.soft }, flood]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Close the lesson" onPress={onClose} hitSlop={8} style={styles.splashClose}>
        <CloseIcon color={p.muted} size={20} />
      </Pressable>
      <Frame center stillContent footer={<MainButton label="Start" onPress={onNext} />}>
        <View style={styles.introTitle}>
          <Text style={[styles.context, { color: c.text }]}>{lesson.title}</Text>
          <Text style={[styles.splashTitle, { color: p.ink }]} accessibilityRole="header">Skill check</Text>
        </View>
        {showSequence && <View style={styles.strip} accessible accessibilityLabel={`Answer order: ${labels.join(', ')}`}>
          <View style={[styles.rail, { backgroundColor: c.text }]} />
          {labels.map((label, i) => <Station key={label} label={label} color={c}
            delay={motion.base + i * MARK_STAGGER} />)}
        </View>}
        {!workout && <Body>{`**${count} questions.**${parts > 1 ? ' The last has ' + parts + ' parts.' : ''}`}</Body>}
        <Body style={[styles.rule, { color: p.muted }]}>{rule}</Body>
      </Frame>
    </View>
  );
}

function Station({ label, delay, color }: { label: string; delay: number; color: LevelColor }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const k = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    k.set(reduced ? 1 : withDelay(delay, withTiming(1, { duration: 180, easing: Easing.out(Easing.cubic) })));
  }, [k, delay, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: k.get(), transform: [{ translateY: (k.get() - 1) * 10 }] }));
  return <Animated.View style={[styles.station, { backgroundColor: p.page, borderColor: color.text }, style]}>
    <Text style={[styles.stationLabel, { color: color.text }]} maxFontSizeMultiplier={1.2}>{label}</Text>
  </Animated.View>;
}

const styles = StyleSheet.create({
  openingTitle: { fontFamily: font.display, fontSize: 36, lineHeight: 40, letterSpacing: -0.75 },
  shortTitle: { fontSize: 29, lineHeight: 33, letterSpacing: -0.5 },
  shortLead: { fontSize: 17, lineHeight: 23 },
  focus: { flexGrow: 1, flexShrink: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center',
    borderRadius: 24, paddingHorizontal: 12, paddingVertical: 4 },
  focusLabel: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 20, textAlign: 'center' },
  half: { flexBasis: '47%', flexGrow: 1 },
  splash: { flex: 1, overflow: 'hidden' },
  flood: { position: 'absolute', left: '50%', opacity: 0.46 },
  splashClose: { marginLeft: 12, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  introTitle: { gap: 6 },
  context: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  splashTitle: { fontFamily: font.display, fontSize: 40, lineHeight: 45, letterSpacing: -1 },
  strip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 10, maxWidth: 350 },
  rail: { height: 2, opacity: 0.48, position: 'absolute', left: 18, right: 18 },
  station: { paddingHorizontal: 4, minWidth: 38, minHeight: 38, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stationLabel: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 22 },
  rule: { fontSize: 18, lineHeight: 25 },
});
