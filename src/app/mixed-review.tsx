import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MixCase, MixOutcome } from '@/content/mixed/types';
import { CONTENT_MAX } from '@/lesson/Frame';
import { MixedIllustration } from '@/practice/MixedIllustration';
import { useMixedReview } from '@/practice/useMixedReview';
import { usePracticeEscape } from '@/practice/usePracticeEscape';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { immediatePress } from '@/ui/motion';
import { CloseIcon, MainButton, Mark, VerdictButton, VerdictFooter } from '@/ui/parts';
import { RadioGroup } from '@/ui/RadioGroup';
import { verdictActivation } from '@/ui/verdict-activation';

type Review = ReturnType<typeof useMixedReview>;
type Playing = Extract<Review, { status: 'playing' }>;
type Complete = Extract<Review, { status: 'complete' }>;
type Row = Complete['results'][number];
const phases = ['method', 'solve'] as const;
const phaseNames = { method: 'Method', solve: 'Solve' };
const outcomes: Record<MixOutcome, string> = { independent: 'First try', corrected: 'Corrected', revealed: 'Shown' };
const exit = () => router.canGoBack() ? router.back() : router.replace('/revise');

export default function MixedReview() {
  const review = useMixedReview();
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const [detail, show] = useState<number>();
  const lastResult = useRef(0);
  const reviewPane = useRef<ComponentRef<typeof View>>(null);
  const completed = review.status === 'complete';
  const row = review.status === 'complete' && detail !== undefined ? review.results[detail] : undefined;
  const back = useCallback(() => row ? show(undefined) : exit(), [row]);
  useEffect(() => {
    if (!completed) { lastResult.current = 0; return; }
    if (Platform.OS !== 'web') return;
    // Keep keyboard users on the solution they opened, then return to the same row.
    const frame = requestAnimationFrame(() => {
      const pane = reviewPane.current;
      if (!(pane instanceof HTMLElement) || document.activeElement !== document.body || pane.closest('[inert], [aria-hidden=true]')) return;
      const buttons = pane.querySelectorAll<HTMLElement>('[role="button"], button');
      const target = detail === undefined ? buttons[lastResult.current]
        : pane.querySelector<HTMLElement>('[role="radio"][aria-checked="true"]') ?? buttons[0];
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [completed, detail]);
  usePracticeEscape(back);
  useFocusEffect(useCallback(() => {
    if (Platform.OS !== 'android' || !row) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { back(); return true; });
    return () => sub.remove();
  }, [back, row]));

  const playing = review.status === 'playing' ? review : null;
  const stage = playing ? phaseNames[playing.phase] : row ? 'Worked solution' : review.status === 'complete' ? 'Results' : 'Mixed review';
  return (
    <View style={[s.flex, { backgroundColor: p.page, paddingTop: safe.top + 4, paddingBottom: safe.bottom,
      paddingLeft: safe.left, paddingRight: safe.right }]}>
      <View style={[s.column, s.nav]}>
        <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel="Close mixed review" onPress={exit}
          style={({ pressed }) => [s.close, pressed && { backgroundColor: p.pillBg }]}>
          <CloseIcon color={p.ink} />
        </Pressable>
        <Text accessibilityLiveRegion="polite" style={[s.navLabel, playing && s.stage, { color: p.ink }]}>{stage}</Text>
        {playing && <>
          <View style={s.progress} aria-hidden>
            {Array.from({ length: playing.total }, (_, i) =>
              <View key={i} style={s.pair}>
                <View style={[s.stroke, { backgroundColor: i <= playing.index ? p.select : p.line }]} />
                <View style={[s.stroke, { backgroundColor: i < playing.index || (i === playing.index && playing.phase === 'solve') ? p.select : p.line }]} />
              </View>)}
          </View>
          <Text style={[s.note, { color: p.muted }]}>{playing.index + 1} of {playing.total}</Text>
        </>}
      </View>
      {'saveFailed' in review && review.saveFailed &&
        <Text accessibilityRole="alert" style={[s.column, s.note, s.inset, { color: p.badText }]}>Couldn’t save. Tap again.</Text>}
      {review.status === 'loading' ? <ActivityIndicator style={s.flex} color={p.ink} accessibilityLabel="Loading mixed review" />
        : review.status === 'playing' ? <Question key={review.item.lessonId + review.phase} review={review} />
        : review.status === 'complete' ? <View ref={reviewPane} style={s.flex}>
            {row ? <Solution row={row} back={back} />
              : <Results review={review} show={i => { lastResult.current = i; show(i); }} />}
          </View>
        : <Unavailable review={review} />}
    </View>
  );
}

function Unavailable({ review }: { review: Extract<Review, { status: 'error' | 'locked' }> }) {
  const { palette: p } = useTheme();
  return <ScrollView bounces={false} contentContainerStyle={[s.column, s.inset, s.center]}>
    <Text accessibilityRole="header" style={[s.title, { color: p.ink }]}>
      {review.status === 'locked' ? 'Mix two lessons' : 'Couldn’t open your review'}
    </Text>
    {review.status === 'locked' ? <Text style={[s.body, { color: p.muted }]}>
      {review.completed === 1 ? 'Finish one more lesson to practise both ideas together.' :
        'Finish two different lessons to practise their ideas together.'}
    </Text> : <>
      {review.damaged && <Text style={[s.body, { color: p.muted }]}>Your saved mix can’t be read. Starting over replaces this mix only.</Text>}
      <MainButton label={review.damaged ? 'Start a clean mix' : 'Try again'} onPress={review.retry} />
    </>}
    <MainButton label="Back to Practice" onPress={exit} />
  </ScrollView>;
}

function Situation({ item, short, illustrated = false }: { item: MixCase; short: boolean; illustrated?: boolean }) {
  const { palette: p } = useTheme();
  return <View style={{ gap: short ? 6 : illustrated ? 8 : 12 }}>
    <Text accessibilityRole="header" style={[s.title, short && s.smallTitle, { color: p.ink }]}>{item.title}</Text>
    <Text testID="mixed-scene" style={[s.body, short && s.compact, { color: p.ink }]}>{item.scene}</Text>
    {illustrated && <MixedIllustration lessonId={item.lessonId} />}
    {!!item.readings?.length && <View style={[s.readings, { borderColor: p.line, paddingVertical: short ? 6 : illustrated ? 8 : 12 }]}>
      {item.readings.map((value, i) => <Text key={i} style={[s.reading, { color: p.ink }]}>{value}</Text>)}
    </View>}
  </View>;
}

function Question({ review: q }: { review: Playing }) {
  const { palette: p } = useTheme();
  const { height, width, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const room = height - safe.top - safe.bottom;
  const short = room < 720 || width < 360;
  const snug = short || room < 780;
  // Keep the 112pt drawing at full size so axes stay legible. The text gives every reading too.
  const illustrated = width >= 360 && room >= 640 && fontScale <= 1;
  const step = q.item[q.phase];
  const pending = q.verdict === 'pending';
  const retry = q.verdict === 'retry';
  const correct = q.verdict === 'correct';
  const last = q.phase === 'solve' && q.index === q.total - 1;
  const picked = q.picked === null ? undefined : step.options[q.picked];
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const choices = useRef<ComponentRef<typeof View>>(null);
  const prev = useRef(q);

  useEffect(() => {
    // Only signal a committed choice or check in this question, never a restored answer.
    const before = prev.current;
    prev.current = q;
    if (before.verdict === 'pending' && !pending) {
      if (correct) feedback.right(); else feedback.wrong();
    } else if (pending && q.picked !== null && before.picked !== q.picked) feedback.pick();
  }, [q, correct, pending]);

  useEffect(() => {
    if (!pending) return;
    if (Platform.OS !== 'web' || !verdictActivation().moveFocus) return;
    const frame = requestAnimationFrame(() => {
      if (!(choices.current instanceof HTMLElement) || document.activeElement !== document.body) return;
      choices.current.querySelector<HTMLElement>('[role="radio"]:not([aria-disabled="true"])')?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [pending]);

  return (
    <ScrollView ref={scroll} testID="mixed-question" bounces={false} keyboardShouldPersistTaps="handled"
      onContentSizeChange={() => { if (!pending) scroll.current?.scrollToEnd({ animated: false }); }}
      contentContainerStyle={[s.column, s.grow]}>
      <View testID={`mixed-${q.item.lessonId}-${q.phase}`} style={[s.inset, s.grow, { paddingTop: snug ? 8 : illustrated ? 14 : 24 }]}>
        <Situation item={q.item} short={short} illustrated={illustrated} />
        <View style={[s.section, { paddingTop: snug ? 10 : illustrated ? 16 : 28, gap: snug ? 10 : illustrated ? 14 : 18 }]}>
          <Text style={[s.prompt, short && s.smallPrompt, { color: p.ink }]}>{step.question}</Text>
          {pending ? <View ref={choices}>
            <RadioGroup accessibilityLabel={step.question} style={{ gap: snug ? 6 : 10 }}>
              {step.options.map((option, i) => {
                const selected = q.picked === i;
                const excluded = q.excluded === i;
                const disabled = q.busy || excluded;
                return <LessonRadio key={i} {...immediatePress} testID={`mixed-choice-${i}`}
                  accessibilityLabel={option.label + (excluded ? ', incorrect' : '')}
                  accessibilityState={{ checked: selected, disabled }} disabled={disabled}
                  onPress={() => q.pick(i)}
                  style={({ pressed }) => [s.choice, { minHeight: short ? touch : snug ? 48 : 58,
                    borderColor: selected ? p.select : p.line, backgroundColor: selected || pressed ? p.selectBg : p.page }]}>
                  {excluded ? <Mark kind="bad" color={p.badText} size={18} />
                    : <View style={[s.radio, { borderColor: selected ? p.select : p.faint }]}>
                      {selected && <View style={[s.dot, { backgroundColor: p.select }]} />}
                    </View>}
                  <Text style={[s.option, short && s.compact, { color: excluded ? p.muted : p.ink }]}>{option.label}</Text>
                </LessonRadio>;
              })}
            </RadioGroup>
          </View> : !correct && picked ? <Text style={[s.body, short && s.compact, { color: p.muted }]}>You chose: {picked.label}</Text> : null}
        </View>
      </View>
      {pending
        ? <View style={[s.inset, s.footer]}>
            <MainButton label="Check" onPress={q.check} disabled={q.busy || q.picked === null} />
          </View>
        : <View testID="mixed-feedback">
            <ExplanationReturn.Provider value="Back to question">
              <VerdictFooter previewWhy={false}
                verdict={retry ? { tone: 'bad', title: 'Not quite', text: picked?.cue }
                  : { tone: correct ? 'ok' : 'neutral',
                    title: correct ? (q.retried ? 'Correct on retry' : 'Correct') : 'Answer shown',
                    text: step.options[step.correct].label, why: step.why }}
                button={{ label: retry ? 'Retry' : last ? 'See results' : 'Continue', onPress: q.advance, disabled: q.busy }} />
            </ExplanationReturn.Provider>
          </View>}
    </ScrollView>
  );
}

function Results({ review, show }: { review: Complete; show: (i: number) => void }) {
  const { palette: p } = useTheme();
  const { results, busy } = review;
  const { height } = useWindowDimensions();
  const count = (phase: keyof typeof phaseNames) => results.filter(row => row[phase] === 'independent').length;
  const methods = count('method');
  const solves = count('solve');
  const weak = methods + solves < 2 * results.length;
  const another = review.hasMore ? 'Another mix' : 'Repeat set';
  return (
    <ScrollView testID="mixed-results" bounces={false} contentContainerStyle={[s.column, s.inset, s.results]}>
      <View style={s.summary}>
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[s.title, height <= 680 && s.smallTitle, { color: p.ink }]}>
          {review.replay ? 'Revisit complete' : 'Mixed review complete'}
        </Text>
        <Text style={[s.body, { color: p.muted }]}>First try{review.replay ? ' on this revisit' : ''}</Text>
        <View style={s.totals}>
          {phases.map(phase =>
            <View key={phase} style={s.total}>
              <Text style={[s.score, { color: p.ink }]}>{phase === 'method' ? methods : solves}/{results.length}</Text>
              <Text style={[s.navLabel, { color: p.ink }]}>{phaseNames[phase]}</Text>
            </View>)}
        </View>
      </View>
      <View style={s.grow}>
        {results.map((row, i) => {
          const note = `Method: ${outcomes[row.method]} · Solve: ${outcomes[row.solve]}`;
          return <Pressable key={row.item.lessonId} {...immediatePress} accessibilityRole="button"
            accessibilityLabel={`${row.item.title}. ${note}. View solution`} testID={`mixed-review-item-${i}`}
            onPress={() => show(i)}
            style={({ pressed }) => [s.result, { borderColor: p.line, backgroundColor: pressed ? p.paper : p.page }]}>
            <View style={s.flex}>
              <Text style={[s.resultTitle, { color: p.ink }]}>{row.item.title}</Text>
              <Text style={[s.note, { color: p.muted }]}>{note}</Text>
            </View>
            <View aria-hidden style={[s.chevron, { borderColor: p.muted }]} />
          </Pressable>;
        })}
      </View>
      <View style={s.actions}>
        <VerdictButton label={weak ? 'Revisit mistakes' : another} disabled={busy} onPress={weak ? review.revisit : review.another} />
        <View style={s.links}>
          {weak && <Pressable {...immediatePress} accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy }}
            onPress={review.another} style={({ pressed }) => [s.link, pressed && { backgroundColor: p.pillBg }]}>
            <Text style={[s.linkText, { color: p.forceText }]}>{another}</Text>
          </Pressable>}
          <Pressable {...immediatePress} accessibilityRole="button" onPress={exit}
            style={({ pressed }) => [s.link, pressed && { backgroundColor: p.pillBg }]}>
            <Text style={[s.linkText, { color: p.ink }]}>Back to Practice</Text>
          </Pressable>
        </View>
      </View>
    </ScrollView>
  );
}

function Solution({ row, back }: { row: Row; back: () => void }) {
  const { palette: p } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const short = height <= 680;
  const split = width < 360 || height - safe.top - safe.bottom < 748 * fontScale;
  const [chosen, setChosen] = useState<keyof typeof phaseNames>(
    row.method === 'independent' && row.solve !== 'independent' ? 'solve' : 'method',
  );
  return <ScrollView testID="mixed-detail" bounces={false} contentContainerStyle={[s.column, s.inset, s.results]}>
    <Situation item={row.item} short={short} />
    {split && <RadioGroup accessibilityLabel="Worked solution" style={s.selector}>
      {phases.map(phase => {
        const selected = chosen === phase;
        return <LessonRadio key={phase} {...immediatePress} accessibilityLabel={phaseNames[phase]}
          accessibilityHint={outcomes[row[phase]]} accessibilityState={{ checked: selected }}
          onPress={() => setChosen(phase)}
          style={({ pressed }) => [s.tab, { borderBottomColor: selected ? p.select : p.line }, pressed && { backgroundColor: p.paper }]}>
          <Text style={[s.navLabel, { color: selected ? p.forceText : p.ink }]}>{phaseNames[phase]}</Text>
          <Text style={[s.note, { color: p.muted }]}>{outcomes[row[phase]]}</Text>
        </LessonRadio>;
      })}
    </RadioGroup>}
    {phases.map(phase => {
      if (split && chosen !== phase) return null;
      const step = row.item[phase];
      return <View style={s.solution} accessibilityLiveRegion="polite" key={phase}>
        {!split && <Text style={[s.note, { color: p.muted }]}>{phaseNames[phase]} · {outcomes[row[phase]]}</Text>}
        <Text style={[s.resultTitle, { color: p.ink }]}>{step.question}</Text>
        <Text style={[s.reading, { color: p.forceText }]}>{step.options[step.correct].label}</Text>
        <Text style={[s.body, short && s.compact, { color: p.ink }]}>{step.why}</Text>
      </View>;
    })}
    <MainButton label="Back to results" onPress={back} />
  </ScrollView>;
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  column: { width: '100%', maxWidth: CONTENT_MAX, alignSelf: 'center' },
  inset: { paddingHorizontal: 16 },
  center: { flexGrow: 1, justifyContent: 'center', gap: 20, paddingVertical: 16 },
  nav: { flexDirection: 'row', alignItems: 'center', minHeight: touch, gap: 10, paddingRight: 16, paddingLeft: 4 },
  close: { width: touch, height: touch, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  navLabel: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 22, flexShrink: 1 },
  stage: { minWidth: 64 },
  progress: { flexDirection: 'row', flex: 1, gap: 6 },
  pair: { flex: 1, flexDirection: 'row', gap: 2 },
  stroke: { flex: 1, height: 5, borderRadius: 2 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 34 },
  smallTitle: { fontSize: 23, lineHeight: 28 },
  body: { fontFamily: font.body, fontSize: 18, lineHeight: 25 },
  note: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20 },
  readings: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4,
    borderTopWidth: 1, borderBottomWidth: 1 },
  reading: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24, fontVariant: ['tabular-nums'] },
  section: { paddingBottom: 8 },
  prompt: { fontFamily: font.displaySemi, fontSize: 22, lineHeight: 28 },
  smallPrompt: { fontSize: 19, lineHeight: 24 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 2,
    borderRadius: radius.m, paddingHorizontal: 10, paddingVertical: 7 },
  option: { flex: 1, fontFamily: font.bodyMedium, fontSize: 18, lineHeight: 24 },
  compact: { fontSize: 16, lineHeight: 21 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, justifyContent: 'center', alignItems: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  footer: { paddingTop: 6, paddingBottom: 10 },
  results: { flexGrow: 1, paddingTop: 8, paddingBottom: 10, gap: 14 },
  summary: { gap: 4 },
  totals: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  total: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: '46%' },
  score: { fontFamily: font.display, fontSize: 28, lineHeight: 34 },
  result: { flexDirection: 'row', alignItems: 'center', borderTopWidth: 1, minHeight: 64, gap: 8, paddingVertical: 8 },
  resultTitle: { fontFamily: font.bodySemi, fontSize: 18, lineHeight: 24 },
  chevron: { width: 9, height: 9, marginRight: 3, borderTopWidth: 2, borderRightWidth: 2, transform: [{ rotate: '45deg' }] },
  actions: { gap: 2 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  link: { flexGrow: 1, minHeight: touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  linkText: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 23 },
  selector: { flexDirection: 'row', gap: 8 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52, borderBottomWidth: 3, paddingBottom: 4 },
  solution: { flexGrow: 1, gap: 4 },
});
