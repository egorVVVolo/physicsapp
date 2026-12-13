// Screens without a graded answer: intro, text, prediction and the Skill check splash.
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Fig, IntroScreen, PredictScreen, TextScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { useTheme } from '@/theme/ThemeContext';
import { observation } from '../opening';
import { shuffled } from '@/session/shuffle';
import { font, motion, type LevelColor } from '@/theme/tokens';
import { CloseIcon, MainButton, OptionCard, OptionList } from '@/ui/parts';
import { useReducedMotionPref } from '@/ui/motion';
import { feedback } from '@/ui/feedback';
import { CONTENT_MAX, Frame } from '../Frame';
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
const RING_FALL = 160;
const RING_STAGGER = 48; // decoration can finish after the learner has already moved on
const BUTTON_H = 54 + 4; // MainButton height with its lip

/**
 * The Skill check begins: the level colour floods the whole player from the button,
 * the rule and Start button stay readable while the optional rings arrive.
 */
export function CheckIntroView({ count, color, onNext, onClose }: { count: number; color: LevelColor; onNext: () => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotionPref();
  const R = 1.2 * height;
  // the circle grows from the centre of the button at the bottom
  const fromBottom = insets.bottom + 16 + BUTTON_H / 2;
  // A long set does not show rings, so it must not play invisible ring sounds either.
  const rings = count <= 7 ? count : 0;

  const k = useSharedValue(0);
  useEffect(() => {
    feedback.flood();
  }, []);
  useEffect(() => {
    k.set(reduced ? 1 : withTiming(1, { duration: motion.base, easing: FLOOD_EASE }));
  }, [k, reduced]);
  // one rising tick per ring as it lands
  useEffect(() => {
    if (reduced) return;
    const timers = Array.from({ length: rings }, (_, i) => setTimeout(() => feedback.step(i / rings), motion.base + i * RING_STAGGER));
    return () => timers.forEach(clearTimeout);
  }, [rings, reduced]);
  const flood = useAnimatedStyle(() => ({ transform: [{ scale: k.get() }] }));

  return (
    <View style={[styles.splash, { backgroundColor: color.lip }]}>
      <Animated.View pointerEvents="none" style={[styles.flood, { width: 2 * R, height: 2 * R, borderRadius: R, marginLeft: -R, bottom: fromBottom - R, backgroundColor: color.main }, flood]} />
      <Pressable accessibilityRole="button" accessibilityLabel="Close the lesson" onPress={onClose} hitSlop={8} style={[styles.splashClose, { top: insets.top + 6 }]}>
        <CloseIcon color="#FFFFFF" size={20} />
      </Pressable>
      <View style={styles.splashBody}>
        <Text style={styles.splashTitle} accessibilityRole="header">Skill check</Text>
        <Text style={styles.splashLead}>{`${count} questions. One try each.`}</Text>
        {rings > 0 && (
          <View style={styles.rings} accessible accessibilityLabel={`${count} questions`}>
            {Array.from({ length: rings }, (_, i) => (
              <Ring key={i} delay={motion.base + i * RING_STAGGER} />
            ))}
          </View>
        )}
      </View>
      <View style={[styles.splashFooter, { paddingBottom: insets.bottom + 16 }]}>
        <View style={styles.splashColumn}>
          <MainButton label="Start" tone="white" onPress={onNext} />
        </View>
      </View>
    </View>
  );
}

/** One white ring for one question: drops 16 pt into place. */
function Ring({ delay }: { delay: number }) {
  const reduced = useReducedMotionPref();
  const k = useSharedValue(0);
  useEffect(() => {
    k.set(reduced ? 1 : withDelay(delay, withTiming(1, { duration: RING_FALL, easing: Easing.out(Easing.cubic) })));
  }, [k, delay, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: k.get(), transform: [{ translateY: (k.get() - 1) * 16 }] }));
  return <Animated.View style={[styles.ring, style]} />;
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
  flood: { position: 'absolute', left: '50%' },
  splashClose: { position: 'absolute', left: 12, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', zIndex: 1 },
  splashBody: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 24 },
  splashTitle: { fontFamily: font.display, fontSize: 30, lineHeight: 33, color: '#FFFFFF', textAlign: 'center' },
  splashLead: { fontFamily: font.body, fontSize: 16, lineHeight: 24, color: '#FFFFFF', textAlign: 'center' },
  rings: { flexDirection: 'row', gap: 12, marginTop: 18 },
  ring: { width: 16, height: 16, borderRadius: 8, borderWidth: 2.5, borderColor: '#FFFFFF' },
  splashFooter: { paddingHorizontal: 20, paddingTop: 8 },
  splashColumn: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
});
