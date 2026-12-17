import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MixCase, MixOutcome } from '@/content/mixed/types';
import { CONTENT_MAX } from '@/lesson/Frame';
import { pageOfBlock } from '@/lesson/page-fit';
import { MixedPartRail } from '@/practice/MixedPartRail';
import { fitMixedQuestion, repeatedMixedNavigation, type MixedNavigationPoint } from '@/practice/mixed-question-fit';
import { MixedIllustration } from '@/practice/MixedIllustration';
import { useMixedReview } from '@/practice/useMixedReview';
import { usePracticeEscape } from '@/practice/usePracticeEscape';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { immediatePress } from '@/ui/motion';
import { desktopAnswer, isDesktopAnswer } from '@/ui/desktop-answer';
import { CloseIcon, MainButton, Mark, VerdictButton, VerdictFooter, type Verdict } from '@/ui/parts';
import { RadioGroup } from '@/ui/RadioGroup';
import { SavedWorkUnavailable } from '@/ui/SavedWorkUnavailable';
import { verdictActivation } from '@/ui/verdict-activation';

type Review = ReturnType<typeof useMixedReview>;
type Playing = Extract<Review, { status: 'playing' }>;
type Complete = Extract<Review, { status: 'complete' }>;
type Row = Complete['results'][number];
const phases = ['method', 'solve'] as const;
const phaseNames = { method: 'Method', solve: 'Solve' };
const outcomes: Record<MixOutcome, string> = { independent: 'First try', corrected: 'Corrected', revealed: 'Shown' };
// A browser can paint the resized viewport before the last React layout
// commits. Keep old controls out of that frame without remounting a focused row.
const mixedWebLayoutRules = (['portrait', 'landscape'] as const).map(orientation => {
  const opposite = orientation === 'portrait' ? 'landscape' : 'portrait';
  const actions = `#mixed-review-${opposite} :is(button, [role="button"], [role="radio"])`;
  return `@media (orientation: ${orientation}) {
    ${actions} { opacity: 0 !important; }
    ${actions}:not(:focus) { visibility: hidden !important; }
    ${actions}, ${actions} * { pointer-events: none !important; }
  }`;
}).join(' ');

type MixedOrientation = 'portrait' | 'landscape';
const matchesMixedOrientation = (orientation: MixedOrientation) =>
  Platform.OS !== 'web' || window.matchMedia(`(orientation: ${orientation})`).matches;
const mixedActivationKeys = new Set(['Enter', ' ', 'Spacebar', 'Home', 'End',
  'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

export default function MixedReview() {
  const { from, mixId } = useLocalSearchParams();
  const fromHome = from === 'home' || (Array.isArray(from) && from.includes('home'));
  const expectedId = fromHome ? from === 'home' && typeof mixId === 'string' ? mixId : '' : undefined;
  return <MixedReviewRoute key={expectedId === undefined ? 'ordinary' : 'home:' + expectedId}
    expectedId={expectedId} fromHome={fromHome} />;
}

function MixedReviewRoute({ fromHome, expectedId }: { expectedId?: string; fromHome: boolean }) {
  const review = useMixedReview(expectedId);
  const exit = useCallback(() => router.canGoBack() ? router.back() : router.replace(fromHome ? '/' : '/revise'), [fromHome]);
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const [detail, show] = useState<number>();
  const lastResult = useRef(0);
  const reviewPane = useRef<ComponentRef<typeof View>>(null);
  const completed = review.status === 'complete';
  const row = review.status === 'complete' && detail !== undefined ? review.results[detail] : undefined;
  const back = useCallback(() => row ? show(undefined) : exit(), [row, exit]);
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

  if (review.status === 'stale' || (fromHome && review.status === 'error')) {
    return <SavedWorkUnavailable onBack={exit} onRetry={review.status === 'error' ? review.retry : undefined} />;
  }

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
              : <Results review={review} exit={exit} fromHome={fromHome} show={i => { lastResult.current = i; show(i); }} />}
          </View>
        : <Unavailable review={review} exit={exit} />}
    </View>
  );
}

function Unavailable({ review, exit }: { review: Extract<Review, { status: 'error' | 'locked' }>; exit: () => void }) {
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
  const orientation = width > height ? 'landscape' : 'portrait';
  const fittedLayout = useRef<{ orientation: MixedOrientation; at: number }>({ orientation, at: 0 });
  const currentLayout = () => matchesMixedOrientation(orientation);
  const safe = useSafeAreaInsets();
  const room = height - safe.top - safe.bottom;
  const desktop = isDesktopAnswer(width, height);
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
  const surfaces = useRef(new Map<string, ComponentRef<typeof View>>());
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [part, setPart] = useState<'case' | 'question'>(pending && !q.retried && picked === undefined ? 'case' : 'question');
  const [anchor, setAnchor] = useState({ case: 0, question: pending && q.picked !== null ? q.picked + 1 : 0 });
  const keyboardTurn = useRef(false);
  const lastNavigation = useRef<MixedNavigationPoint | undefined>(undefined);
  const caseGap = short ? 6 : illustrated ? 8 : 12;
  const promptGap = snug ? 10 : illustrated ? 14 : 18;
  const choiceGap = snug ? 6 : 10;
  const top = snug ? 8 : illustrated ? 14 : 24;
  const questionTop = snug ? 10 : illustrated ? 16 : 28;
  const verdict: Verdict = retry ? { tone: 'bad', title: 'Not quite', text: picked?.cue }
    : { tone: correct ? 'ok' : 'neutral', status: correct ? 'correct' : 'shown',
      title: correct ? (q.retried ? 'Correct on retry' : 'Correct') : 'Answer shown',
      text: step.options[step.correct].label, why: step.why };
  const cue = pending ? undefined : verdict.text?.trim();
  const cueProbe = cue ? 'cue-probe-' + q.verdict : undefined;
  const cueHeight = cueProbe ? sizes[cueProbe] ?? 0 : 0;
  // The shared footer's cue has a scroll ceiling. If the original sentence
  // would exceed it, present the exact text first in the paged feedback body.
  const cueInBody = cueHeight > 0 && (cueHeight > Math.max(66, Math.min(256, height * 0.28)) + 1 || room <= 420);
  const footerKey = pending ? 'check' : cueInBody ? 'feedback-action' : 'feedback';
  const caseKeys = ['title', 'scene', ...(illustrated ? ['art'] : []), ...(q.item.readings?.length ? ['readings'] : [])];
  const questionKeys = [...(cueInBody ? ['verdict-cue'] : []), 'prompt',
    ...(pending ? step.options.map((_, i) => 'option-' + i) : !correct && picked ? ['picked'] : [])];
  const promptIndex = cueInBody ? 1 : 0;
  const ready = ['viewport', footerKey, ...caseKeys, ...questionKeys, ...(cueProbe ? [cueProbe] : [])].every(k => sizes[k] > 0);
  const fit = fitMixedQuestion({ room: sizes.viewport ?? 0, top, footer: sizes[footerKey] ?? 0,
    caseRows: caseKeys.map(k => sizes[k] ?? 0), caseGap,
    questionRows: questionKeys.map(k => sizes[k] ?? 0), questionTop, questionBottom: 8,
    promptGap, choiceGap, phone: width <= 520 || room <= 420 });
  const split = ready && fit.split;
  const pages = part === 'case' ? fit.casePages : fit.questionPages;
  const index = pageOfBlock(pages, prev.current.verdict !== q.verdict && part === 'question' ? 0 : anchor[part]);
  const page = pages[index];
  const inPart = (name: typeof part, i: number) => !split || (part === name && i >= page.from && i < page.to);
  const caseShown = !split || part === 'case';
  const questionShown = !split || part === 'question';
  const canScroll = ready && (split ? page.height > (part === 'case' ? fit.caseRoom : fit.questionRoom) + 1 : fit.full > sizes.viewport + 1);

  function record(key: string, value: number) {
    if (value <= 0) return;
    const h = Math.ceil(value * 2) / 2;
    setSizes(old => old[key] === h ? old : { ...old, [key]: h });
  }
  function refFor(key: string, node: ComponentRef<typeof View> | null) {
    if (node) surfaces.current.set(key, node);
    else surfaces.current.delete(key);
  }

  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    // The visible target must not move one frame after a larger layout opens.
    // The same attached measuring rows are used even when a pane is concealed.
    const next: Record<string, number> = {};
    for (const [key, node] of surfaces.current) {
      if (!(node instanceof HTMLElement)) continue;
      const h = node.getBoundingClientRect().height;
      if (h > 0) next[key] = Math.ceil(h * 2) / 2;
    }
    setSizes(old => Object.entries(next).every(([key, h]) => old[key] === h) ? old : { ...old, ...next });
  });

  useLayoutEffect(() => {
    if (Platform.OS === 'web' && ready && fittedLayout.current.orientation !== orientation) {
      fittedLayout.current = { orientation, at: performance.now() };
    }
  }, [orientation, ready]);

  useLayoutEffect(() => {
    if (Platform.OS !== 'web') return;
    const node = surfaces.current.get('viewport');
    if (!(node instanceof HTMLElement)) return;
    let pointer: { at: number; inLayout: boolean } | undefined;
    const eventTime = (event: Event) => event.timeStamp > performance.timeOrigin
      ? event.timeStamp - performance.timeOrigin : event.timeStamp || performance.now();
    const current = () => matchesMixedOrientation(fittedLayout.current.orientation);
    const start = (event: Event) => {
      if (event.isTrusted) pointer = { at: eventTime(event), inLayout: current() };
    };
    const guard = (event: Event) => {
      const key = event instanceof KeyboardEvent && mixedActivationKeys.has(event.key) &&
        !event.ctrlKey && !event.altKey && !event.metaKey;
      if (!key && event.type !== 'click') return;
      const at = fittedLayout.current.at;
      const pointerClick = event instanceof MouseEvent && event.detail > 0;
      // Pressable consumes the click, not pointerdown. A queued touch may
      // arrive after refit even though its actual down predates the new layout.
      const crossedLayout = pointerClick && pointer && (!pointer.inLayout || pointer.at < at);
      if (pointerClick) pointer = undefined;
      if (current() && !crossedLayout && (!event.isTrusted || eventTime(event) >= at)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    const starts = typeof PointerEvent === 'function' ? ['pointerdown'] : ['touchstart', 'mousedown'];
    const actions = ['click', 'keydown', 'keyup'];
    starts.forEach(type => node.addEventListener(type, start, true));
    actions.forEach(type => node.addEventListener(type, guard, true));
    return () => {
      starts.forEach(type => node.removeEventListener(type, start, true));
      actions.forEach(type => node.removeEventListener(type, guard, true));
    };
  }, []);

  useEffect(() => {
    // Only signal a committed choice or check in this question, never a restored answer.
    const before = prev.current;
    prev.current = q;
    if (before.verdict !== q.verdict) {
      setPart('question');
      setAnchor(old => old.question === 0 ? old : { ...old, question: 0 });
    }
    if (before.verdict === 'pending' && !pending) {
      if (correct) feedback.right(); else feedback.wrong();
    } else if (pending && q.picked !== null && before.picked !== q.picked) feedback.pick();
  }, [q, correct, pending]);

  useLayoutEffect(() => {
    if (!pending || q.picked === null) return;
    // A real selection on a fitting page remains the learner's visible
    // anchor if rotation or larger type subsequently requires parts.
    const option = q.picked + 1;
    setPart('question');
    setAnchor(old => old.question === option ? old : { ...old, question: option });
  }, [pending, q.picked]);

  useEffect(() => {
    if (!pending) return;
    if (Platform.OS !== 'web' || !verdictActivation().moveFocus) return;
    const frame = requestAnimationFrame(() => {
      if (!(choices.current instanceof HTMLElement) || document.activeElement !== document.body) return;
      choices.current.querySelector<HTMLElement>('[role="radio"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [pending]);

  useEffect(() => {
    if (!split) return;
    scroll.current?.scrollTo({ y: 0, animated: false });
    if (!keyboardTurn.current || Platform.OS !== 'web') return;
    keyboardTurn.current = false;
    const pane = part === 'case' ? caseKeys : questionKeys;
    const compatible = page.from === 0 ? pane[0] : pane[page.from];
    const row = surfaces.current.get(compatible);
    if (!(row instanceof HTMLElement)) return;
    const control = row.querySelector<HTMLElement>('[role="radio"]:not([aria-disabled="true"])');
    if (!control) row.tabIndex = -1;
    (control ?? row).focus({ preventScroll: true });
  }, [split, part, index]);

  function noteKeyboard() {
    keyboardTurn.current = Platform.OS === 'web' && !!document.activeElement?.matches(':focus-visible');
  }
  function acceptNavigation(kind: MixedNavigationPoint['kind'], event?: GestureResponderEvent) {
    const input = event?.nativeEvent;
    const pointer = input && (Platform.OS === 'web'
      ? 'detail' in input && Number(input.detail) > 0
      : Number.isFinite(input.identifier));
    const point = pointer && input && Number.isFinite(input.pageX) && Number.isFinite(input.pageY)
      ? { kind, x: input.pageX, y: input.pageY, at: performance.now() } : undefined;
    if (repeatedMixedNavigation(lastNavigation.current, point)) return false;
    lastNavigation.current = point;
    return true;
  }
  function setCurrent(next: typeof part, event?: GestureResponderEvent) {
    if (!currentLayout() || next === part || !acceptNavigation('part', event)) return;
    noteKeyboard();
    setPart(next);
  }
  function turnPage(next: number, event?: GestureResponderEvent) {
    const target = pages[next];
    if (!currentLayout() || !target || next === index || !acceptNavigation('page', event)) return;
    noteKeyboard();
    setAnchor(old => ({ ...old, [part]: target.from }));
  }

  const slot = (key: string, active: boolean, content: ReactNode, gap = 0) => (
    <View key={key} {...hideQuestion(!active)} style={!active ? s.mixedHidden : gap ? { marginTop: gap } : undefined}>
      <View collapsable={false} ref={node => refFor(key, node)} onLayout={e => record(key, e.nativeEvent.layout.height)} style={s.mixedMeasure}>
        {content}
      </View>
    </View>
  );
  const caseNodes = [
    <Text accessibilityRole="header" style={[s.title, short && s.smallTitle, { color: p.ink }]}>{q.item.title}</Text>,
    <Text testID="mixed-scene" style={[s.body, short && s.compact, desktop && desktopAnswer.cue, { color: p.ink }]}>{q.item.scene}</Text>,
    ...(illustrated ? [<MixedIllustration lessonId={q.item.lessonId} />] : []),
    ...(q.item.readings?.length ? [<View style={[s.readings, { borderColor: p.line, paddingVertical: short ? 6 : illustrated ? 8 : 12 }]}>
      {q.item.readings.map((value, i) => <Text key={i} style={[s.reading, { color: p.ink }]}>{value}</Text>)}
    </View>] : []),
  ];
  const firstInPane = split ? page.from : 0;
  const between = (i: number) => i <= firstInPane ? 0 : split ? fit.questionGap : i === 1 ? promptGap : choiceGap;

  return (
    <View ref={node => refFor('viewport', node)} testID="mixed-question" style={s.mixedViewport}
      nativeID={Platform.OS === 'web' ? 'mixed-review-' + orientation : undefined}
      onLayout={e => record('viewport', e.nativeEvent.layout.height)}>
      {Platform.OS === 'web' && <style href="mixed-review-live-layout" precedence="default">{mixedWebLayoutRules}</style>}
      {cueProbe && <View {...hideQuestion(true)}
        style={[s.column, s.mixedHidden, s.mixedProbe, { paddingHorizontal: width <= 520 && height <= 680 ? 13 : 17 }]}>
        <View collapsable={false} ref={node => refFor(cueProbe, node)} onLayout={e => record(cueProbe, e.nativeEvent.layout.height)} style={s.mixedMeasure}>
          <Text style={[s.mixedCue, desktop && desktopAnswer.cue]}>{cueEmphasis(cue!)}</Text>
        </View>
      </View>}
      <View {...hideQuestion(!ready)} style={[s.mixedViewport, !ready && s.mixedMeasuring]}>
        {split && <MixedPartRail part={part} onPart={setCurrent} reviewed={!pending} page={{ index, count: pages.length, onChange: turnPage }} />}
        <ScrollView ref={scroll} style={s.mixedScroll} bounces={false} scrollEnabled={canScroll}
          testID={split ? 'mixed-part-body' : undefined} keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => { if (!pending && !split && width > 520) scroll.current?.scrollToEnd({ animated: false }); }}
          contentContainerStyle={[s.column, s.grow]}>
          <View testID={`mixed-${q.item.lessonId}-${q.phase}`} style={[s.inset, s.grow, { paddingTop: top }]}>
            <View {...hideQuestion(!caseShown)} style={!caseShown && s.mixedHidden}>
              {caseNodes.map((node, i) => slot(caseKeys[i], inPart('case', i), node, i > firstInPane ? caseGap : 0))}
            </View>
            <View {...hideQuestion(!questionShown)} style={!questionShown ? s.mixedHidden : [s.section, { paddingTop: split ? 0 : questionTop }]}>
              {cueInBody && slot('verdict-cue', inPart('question', 0),
                <Text testID="mixed-review-cue" style={[s.mixedCue, desktop && desktopAnswer.cue, { color: p.ink }]}>{cueEmphasis(cue!)}</Text>)}
              {slot('prompt', inPart('question', promptIndex),
                <Text style={[s.prompt, short && s.smallPrompt, desktop && desktopAnswer.question, { color: p.ink }]}>{step.question}</Text>, between(promptIndex))}
              {pending ? <View ref={choices}>
                <RadioGroup accessibilityLabel={step.question}>
                  {step.options.map((option, i) => {
                    const active = inPart('question', i + 1);
                    const selected = q.picked === i;
                    const excluded = q.excluded === i;
                    const disabled = !ready || q.busy || excluded || !active;
                    return slot(questionKeys[i + 1], active,
                      <LessonRadio {...immediatePress} testID={`mixed-choice-${i}`}
                        accessibilityLabel={option.label + (excluded ? ', incorrect' : '')}
                        accessibilityState={{ checked: selected, disabled }} disabled={disabled}
                        onPress={() => { if (!disabled && currentLayout()) q.pick(i); }}
                        style={({ pressed }) => [s.choice, { minHeight: short ? touch : snug ? 48 : 58,
                          borderColor: selected ? p.select : p.line, backgroundColor: selected || pressed ? p.selectBg : p.page }]}>
                        {excluded ? <Mark kind="bad" color={p.badText} size={18} />
                          : <View style={[s.radio, { borderColor: selected ? p.select : p.faint }]}>
                            {selected && <View style={[s.dot, { backgroundColor: p.select }]} />}
                          </View>}
                        <Text style={[s.option, short && s.compact, desktop && desktopAnswer.cue, { color: excluded ? p.muted : p.ink }]}>{option.label}</Text>
                      </LessonRadio>, between(i + 1));
                  })}
                </RadioGroup>
              </View> : !correct && picked ? slot('picked', inPart('question', promptIndex + 1),
                <Text style={[s.body, short && s.compact, desktop && desktopAnswer.cue, { color: p.muted }]}>You chose: {picked.label}</Text>, between(promptIndex + 1)) : null}
            </View>
          </View>
        </ScrollView>
        <View style={s.column}>
          {slot(footerKey, questionShown, pending
            ? <View style={[s.inset, s.footer]}>
                <MainButton label="Check" disabled={!ready || !questionShown || q.busy || q.picked === null}
                  onPress={() => { if (ready && questionShown && !q.busy && q.picked !== null && currentLayout()) q.check(); }} />
              </View>
            : <View testID="mixed-feedback">
                <ExplanationReturn.Provider value="Back to question">
                  <VerdictFooter previewWhy={false} explanationDialog={width > 520 && room <= 420} announcement={cueInBody ? cue : undefined}
                    verdict={cueInBody ? { ...verdict, text: undefined } : verdict}
                    button={{ label: retry ? 'Retry' : last ? 'See results' : 'Continue', disabled: !ready || !questionShown || q.busy,
                      onPress: () => { if (ready && questionShown && !q.busy && currentLayout()) q.advance(); } }} />
                </ExplanationReturn.Provider>
              </View>)}
        </View>
      </View>
    </View>
  );
}

function cueEmphasis(text: string) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    i % 2 ? <Text key={i} style={{ fontFamily: font.bodyBold }}>{part.slice(2, -2)}</Text> : part);
}

function hideQuestion(hidden: boolean) {
  return hidden ? { pointerEvents: 'none' as const, 'aria-hidden': true, accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants' as const } : {};
}

function Results({ review, show, exit, fromHome }: { review: Complete; show: (i: number) => void; exit: () => void; fromHome: boolean }) {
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
      {fromHome ? <View style={s.actions}><MainButton label="Back to Home" onPress={exit} /></View> : <View style={s.actions}>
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
      </View>}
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
  mixedViewport: { flex: 1, minHeight: 0 },
  mixedScroll: { flex: 1, minHeight: 0 },
  mixedMeasure: { flexShrink: 0, width: '100%' },
  mixedHidden: { height: 0, minHeight: 0, overflow: 'hidden', opacity: 0,
    ...(Platform.OS === 'web' ? { visibility: 'hidden' as const } : {}) },
  mixedMeasuring: { opacity: 0, ...(Platform.OS === 'web' ? { visibility: 'hidden' as const } : {}) },
  mixedProbe: { position: 'absolute', top: 0 },
  mixedCue: { fontSize: 16, lineHeight: 23, fontFamily: font.bodyMedium },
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
