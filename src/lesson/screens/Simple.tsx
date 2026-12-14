// Screens without a graded answer: intro, text, prediction and the Skill check splash.
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions, type TextStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { Fig, IntroScreen, Lesson, PredictScreen, TextScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { useTheme } from '@/theme/ThemeContext';
import { observation } from '../opening';
import { shuffled } from '@/session/shuffle';
import { font, motion, type LevelColor } from '@/theme/tokens';
import { CloseIcon, MainButton, OptionCard, OptionList } from '@/ui/parts';
import { useReducedMotionPref } from '@/ui/motion';
import { feedback } from '@/ui/feedback';
import { CONTENT_GUTTER, CONTENT_MAX, Frame } from '../Frame';
import { openingInstrumentRoom, openingInstrumentWidth } from '../opening-width';
import { Body, Prompt, TermCard, Title } from '../text';
import { ReadingNav, useReadingPages } from './ReadingNav';

const APPARATUS_OVERHANG = 8;
const balancedHeading = Platform.OS === 'web' ? { textWrap: 'balance' } as TextStyle : undefined;

/** Distinguish an action on the apparatus from a label for its current state. */
function ObservationIcon({ kind, reset, color }: { kind: Fig['kind']; reset: boolean; color: string }) {
  const path = reset ? 'M9 5 4 10l5 5 M4 10h10a5 5 0 0 1 0 10h-3'
    : kind === 'wall' ? 'M5 5v14 M19 5 9 12l10 7Z'
    : kind === 'collide' ? 'M3 8h8 M7 4v8 M13 16h8'
    : 'M3 9V5a2 2 0 0 1 2-2h4 M15 3h4a2 2 0 0 1 2 2v4 M21 15v4a2 2 0 0 1-2 2h-4 M9 21H5a2 2 0 0 1-2-2v-4 M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0';
  return <Svg width={21} height={21} viewBox="0 0 24 24" aria-hidden>
    <Path d={path} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} />
  </Svg>;
}

export function IntroView({ screen, figN, color, onNext }: {
  screen: IntroScreen; figN: number; color: LevelColor; onNext: () => void;
}) {
  const { palette: p, level } = useTheme();
  const c = level(color);
  const { width, height, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const short = width <= 520 && (height - safe.top - safe.bottom) / Math.max(1, fontScale) <= 680;
  const [focused, setFocused] = useState(false);
  const scene = useMemo(() => observation(screen.fig), [screen.fig]);
  if (!scene) return <Frame fig={<Sheet fig={screen.fig} n={figN} />} footer={<MainButton label="Continue" onPress={onNext} />}>
    <Title>{screen.title}</Title>
    <Body>{screen.body}</Body>
  </Frame>;

  const label = focused ? 'Back to setup' : scene.label;
  const control = <Pressable testID="opening-observation" accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{ selected: focused }} aria-pressed={focused}
    onPress={() => { feedback.pick(); setFocused(value => !value); }}
    style={({ pressed }) => [styles.focus, { backgroundColor: c.soft, opacity: pressed ? 0.75 : 1 }]}>
    <ObservationIcon kind={screen.fig.kind} reset={focused} color={c.text} />
    <Text style={[styles.focusLabel, { color: c.text }]}>{label}</Text>
  </Pressable>;
  const caption = focused ? scene.note : scene.setup ?? screen.body;
  // When the caption needs its own part, keep at least 188 pt of track plus
  // the Sheet's 62 pt control row. Each mass must still fit inside its trolley.
  const track = screen.fig.kind === 'wall' || screen.fig.kind === 'collide';
  const room = openingInstrumentRoom(height - safe.top - safe.bottom, fontScale, short, !screen.title.includes(' '));
  const advance = <View style={styles.advance}>
    <MainButton label="Make a prediction" tone="level" color={c} onPress={onNext} />
  </View>;
  return (
    <Frame center figAfterHeading footer={advance}
      figAfter={() => <View style={styles.apparatus}>
        <Sheet fig={focused ? scene.fig : screen.fig} n={figN}
          opening={{ control, widthHint: openingInstrumentWidth(width, CONTENT_MAX, CONTENT_GUTTER, APPARATUS_OVERHANG), room: track ? Math.max(room, 250) : room, description: focused ? scene.after : scene.before }} />
      </View>}>
      <Text accessibilityRole="header" textBreakStrategy="balanced" lineBreakStrategyIOS="standard"
        style={[styles.openingTitle, balancedHeading, short && styles.shortTitle,
          short && !screen.title.includes(' ') && styles.singleTitle, { color: p.ink }]}>{screen.title}</Text>
      <Body testID="opening-caption" style={[styles.lead, short && styles.shortLead]} accessibilityLiveRegion="polite">{caption}</Body>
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
  openingTitle: { fontFamily: font.display, fontSize: 42, lineHeight: 47, letterSpacing: -1.2, textAlign: 'center', marginBottom: 8 },
  shortTitle: { fontSize: 29, lineHeight: 32, letterSpacing: -0.7, marginBottom: 0 },
  singleTitle: { fontSize: 36, lineHeight: 40, letterSpacing: -1 },
  apparatus: { marginHorizontal: -APPARATUS_OVERHANG },
  advance: { marginHorizontal: -4 },
  // Reserve four lines for the two readings so the controls stay under the finger.
  lead: { minHeight: 4 * 28 + 6, paddingTop: 6, fontSize: 20, lineHeight: 28 },
  shortLead: { minHeight: 4 * 23, paddingTop: 0, fontSize: 17, lineHeight: 23 },
  focus: { flexDirection: 'row', gap: 8, flexGrow: 1, flexShrink: 1, minHeight: 48,
    alignItems: 'center', justifyContent: 'center', borderRadius: 24, paddingHorizontal: 10, paddingVertical: 4 },
  focusLabel: { flexShrink: 1, fontFamily: font.bodySemi, fontSize: 16, lineHeight: 20, textAlign: 'center' },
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
