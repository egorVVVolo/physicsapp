import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { TourRail } from '@/home/TourRail';
import { CONTENT_MAX, Frame } from '@/lesson/Frame';
import { useActiveTiming } from '@/lesson/motion/active-timing';
import { Body, Prompt } from '@/lesson/text';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, OptionCard, OptionList, VerdictFooter } from '@/ui/parts';
import { recordVerdictCue } from '@/ui/verdict-activation';
import { cartDistance, sampleRace, sampleRaceAnswer, type CartChoice } from './tour-race';

const MovingCart = Animated.createAnimatedComponent(G);
const options: readonly { id: CartChoice; label: string }[] = [
  { id: 'a', label: 'Cart A' }, { id: 'b', label: 'Cart B' }, { id: 'equal', label: 'Same speed' },
];
const end = sampleRace.drive + sampleRace.wait;
const clipMs = 1760;
const web = Platform.OS === 'web';
const hot = () => web && Boolean(document.activeElement?.matches(':focus-visible'));
type Page = 'ready' | 'racing' | 'pick' | 'miss' | 'hit';

/** A real, contained Check action on the Practice tab. All this component's
 * state is ephemeral; it never opens or changes a learner’s practice set. */
export function TourPracticeSample({ onNext, onSkip }: { onNext: () => void; onSkip: () => void }) {
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const phone = width <= 410;
  const compact = phone || height <= 620;
  const desktop = width >= 880 && height >= 530;
  const reduced = useReducedMotionPref();
  const elapsed = useSharedValue(0);
  const timing = useActiveTiming(elapsed);
  const [page, setPage] = useState<Page>('ready');
  const [pick, choose] = useState<CartChoice>();
  const [rejected, reject] = useState<CartChoice>();
  const choicePanel = useRef<ComponentRef<typeof View>>(null);
  const checkButton = useRef<ComponentRef<typeof Pressable>>(null);
  const wantChoiceFocus = useRef<Element | null>(null);
  const racePending = useRef(false);
  const ready = page === 'ready', racing = page === 'racing';
  const checked = page === 'hit' || page === 'miss';

  useEffect(() => {
    const source = wantChoiceFocus.current;
    if (!source || page !== 'pick' || !web) return;
    wantChoiceFocus.current = null;
    const frame = requestAnimationFrame(() => {
      if (!(choicePanel.current instanceof HTMLElement)) return;
      if (document.activeElement !== document.body && document.activeElement !== source) return;
      if (choicePanel.current.closest('[inert], [aria-hidden=true]')) return;
      const next = pick && checkButton.current instanceof HTMLElement ? checkButton.current
        : choicePanel.current.querySelector<HTMLElement>('[role=radio]:not([aria-disabled=true])');
      next?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [page, pick]);
  useEffect(() => {
    // When the system changes its mind mid-animation, publish the same final
    // comparison and do not leave the controls waiting for a moving timer.
    if (!reduced || page !== 'racing') return;
    timing.jump(end);
    racePending.current = false;
    setPage('pick');
  }, [reduced, page]); // timing is the shared clock, not a phase dependency

  function run() {
    if (!ready || racePending.current) return;
    racePending.current = true;
    wantChoiceFocus.current = hot() ? document.activeElement : null;
    const finish = () => { racePending.current = false; setPage('pick'); };
    if (reduced) { timing.jump(end); finish(); return; }
    setPage('racing');
    timing.play(0, end, clipMs, finish);
  }
  function check() {
    if (!pick || page !== 'pick') return;
    const right = sampleRaceAnswer(pick);
    recordVerdictCue();
    if (right) { feedback.right(); setPage('hit'); }
    else { feedback.wrong(); setPage('miss'); }
  }
  function retry() {
    wantChoiceFocus.current = hot() ? document.activeElement : null;
    reject(pick); choose(undefined); setPage('pick');
  }

  // The graph, question and choices are one comparison. On short phones
  // Frame must not paginate the answers away from the two measured times.
  // Once checked, the verdict replaces the prompt, not the evidence.
  const compactOptions = phone || fontScale < 1.4;
  const comparison = <>
    {!(phone && checked) && <Prompt key="prompt">{ready || racing ? phone ? 'Watch the carts' : 'Which cart will have the higher average speed?'
      : phone ? 'Higher average speed?' : 'Which cart is faster on average?'}</Prompt>}
    <RaceBench key="bench" elapsed={elapsed} measured={!ready && !racing} compact={compact} brief={phone} />
    {!phone && (ready || racing) && <Body key="setup" style={[s.setup, { color: p.muted }]}>
      Both roll at the same speed. B pauses for 2 s.
    </Body>}
    {((!phone && (ready || racing)) || page === 'pick') && <View ref={choicePanel} key="choose">
      <OptionList grid={compactOptions}>
        {options.map(({ id, label }) => <OptionCard label={label} key={id}
          state={id === pick ? 'selected' : 'idle'} checked={id === pick} disabled={racing || id === rejected}
          onPress={() => { feedback.pick(); choose(id); }} compact={compactOptions} />)}
      </OptionList>
    </View>}
  </>;

  const exit = <Pressable testID="tour-practice-exit" accessibilityRole="button" onPress={onSkip}
    style={({ pressed }) => [s.link, { opacity: pressed ? .7 : 1 }]}>
    <Text style={[s.linkText, { color: p.muted }]}>Exit tour</Text>
  </Pressable>;
  const heading = <Text accessibilityRole="header"
    style={[s.title, desktop && s.wideTitle, { color: p.ink }]}>Practice</Text>;
  return <View testID="tour-practice-sample" style={[s.root, { backgroundColor: p.page, paddingTop: safe.top + 8 }]}>
    {phone ? <View style={[s.header, s.phoneHeader]}>
      <View style={s.phoneHeaderRow}>{heading}{exit}</View>
      <View style={s.phoneHeaderRow}>
        <Text style={[s.context, { color: p.forceText }]}>Not graded</Text>
        <TourRail stop={2} />
      </View>
    </View> : <View style={s.header}>
      <View style={s.titleGroup}>
        {heading}
        <Text style={[s.context, { color: p.forceText }]}>Tour sample · Not graded</Text>
      </View>
      <View style={s.wideNav}><TourRail stop={2} />{exit}</View>
    </View>}
    <ExplanationReturn.Provider value="Back to sample">
    <Frame center stillContent settleOnOpen
      footer={
        <View style={s.action}>
          <Pressable testID="tour-practice-skip" accessibilityRole="button" onPress={onNext}
            style={({ pressed }) => [s.link, { opacity: pressed ? .7 : 1 }]}>
            <Text style={[s.linkText, { color: p.forceText }]}>Skip sample</Text>
          </Pressable>
          <View style={s.primary}>
            {ready || racing ?
              <MainButton testID="tour-practice-run" label={racing ? 'Race running' : 'Run the race'} onPress={run} disabled={racing} />
              : <MainButton testID="tour-practice-check" buttonRef={checkButton} label="Check" onPress={check} disabled={!pick} />}
          </View>
        </View>}
      answerFooter={checked && <VerdictFooter
        stage={page === 'miss' ? 'retry' : 'settled'}
        previewWhy={false}
        explanationDialog
        verdict={page === 'hit'
          ? { tone: 'ok', title: 'Correct', text: 'Cart A covers the same distance in less time.', why: 'Cart A: 24 m ÷ 6 s = 4 m/s. Cart B: 24 m ÷ 8 s = 3 m/s. The stop counts in the total time.' }
          : { tone: 'bad', title: 'Not quite', text: 'Both travel 24 m. Compare the total times, including the stop.' }}
        button={page === 'hit' ? { label: 'Next: Me', onPress: onNext }
          : { label: 'Try again', onPress: retry }} />}
    >
      {phone ? <View style={height <= 620 ? s.shortComparison : s.comparison}>{comparison}</View> : comparison}
    </Frame>
    </ExplanationReturn.Provider>
  </View>;
}

function RaceBench({ elapsed, measured, compact, brief }: {
  elapsed: SharedValue<number>; measured: boolean; compact: boolean; brief: boolean;
}) {
  const { palette: p, dark } = useTheme();
  const trace = dark ? motionTrace.dark : motionTrace.light;
  const accessibilityLabel = measured
    ? 'Both carts travel 24 metres. Cart A takes 6 seconds. Cart B takes 8 seconds, including a 2 second stop.'
    : 'Two carts at the start of identical 24 metre tracks. Cart B pauses for 2 seconds halfway.';
  return (
    <View testID="tour-race-bench" accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}
      style={[s.bench, compact && s.compactBench, { backgroundColor: p.paper }]}>
      <View style={[s.benchHead, { borderBottomColor: p.lineStrong }]}>
        <Text style={[s.reading, { color: p.ink }]}>{brief ? 'B pauses 2 s' : 'Same distance'}</Text>
        <Text style={[s.reading, { color: p.muted }]}>{brief ? '24 m each' : '24 m'}</Text>
      </View>
      <CartTrack cart="a" elapsed={elapsed} tone={trace.blue} measured={measured} />
      <CartTrack cart="b" elapsed={elapsed} tone={trace.teal} measured={measured} />
    </View>
  );
}

function CartTrack({ cart, elapsed, measured, tone }: {
  cart: 'a' | 'b'; elapsed: SharedValue<number>; measured: boolean; tone: { edge: string; fill: string };
}) {
  const { palette: p } = useTheme();
  const start = 17, finish = 207, pause = (start + finish) / 2;
  const movement = useAnimatedProps<{transform?: string; matrix?: number[]}>(() => {
    const x = start + (finish - start) * cartDistance(elapsed.get(), cart) / sampleRace.metres;
    return web ? { transform: `translate(${x} 17)` } : { matrix: [1, 0, 0, 1, x, 17] };
  });
  const a = cart === 'a';
  return (
    <View style={s.track}>
      <Text style={[s.cartLabel, { color: tone.edge }]}>{a ? 'A' : 'B'}</Text>
      <View style={s.trackArt} pointerEvents="none">
        <Svg aria-hidden width="100%" height={35} viewBox="0 0 224 34" preserveAspectRatio="none">
          <Line x1={start} y1={28} x2={finish} y2={28} stroke={tone.edge} strokeWidth={2}
            strokeDasharray={a ? undefined : '5 4'} opacity={a ? .58 : .7} />
          <Line x1={finish} y1={3} x2={finish} y2={31} stroke={p.muted} strokeWidth={2} />
          <Path d={'M' + (finish + 1) + ' 4h11v9h-11Z'} fill={p.page} stroke={p.muted} strokeWidth={1} />
          <Path d={'M' + (finish + 2) + ' 5h4v3h-4Zm4 3h4v4h-4Z'} fill={p.muted} />
          {!a && <Path d={`M${pause - 3} 4v7m6-7v7`} stroke={tone.edge} strokeWidth={2} strokeLinecap="round" />}
          <MovingCart testID={'tour-cart-' + cart} transform={`translate(${start} 17)`} animatedProps={movement}>
            <Path d="M-14 3v-4l4-2 2-6h10l6 6 6 2v4Z" fill={tone.fill} stroke={tone.edge} strokeWidth={1.4} strokeLinejoin="round" />
            <Path d="M-6-3l1-3h6l3 3Z" fill={p.page} />
            <Rect x={-14} y={2} width={28} height={3} rx={1} fill={tone.edge} />
            <Circle cx={-8} cy={5} r={3.2} fill={p.ink} />
            <Circle cx={8} cy={5} r={3.2} fill={p.ink} />
          </MovingCart>
        </Svg>
      </View>
      <Text style={[s.cartTime, { color: p.ink }]}>{measured ? a ? '6 s' : '8 s' : '—'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  header: { width: '100%', maxWidth: CONTENT_MAX + 32, alignSelf: 'center', paddingHorizontal: 16,
    minHeight: 56, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  titleGroup: { flexShrink: 1, minWidth: 0, paddingVertical: 2 },
  phoneHeader: { alignItems: 'stretch', flexDirection: 'column', justifyContent: 'flex-start', gap: 0 },
  phoneHeaderRow: { minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'space-between' },
  wideNav: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flexShrink: 1, fontFamily: font.display, fontSize: 28, lineHeight: 33 },
  wideTitle: { fontSize: 36, lineHeight: 42 },
  context: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  link: { minHeight: 44, minWidth: 44, flexShrink: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 5 },
  linkText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, textAlign: 'center' },
  setup: { fontSize: 17, lineHeight: 23 },
  action: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  primary: { flex: 1, minWidth: 0 },
  comparison: { gap: 16 },
  shortComparison: { gap: 8 },
  bench: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, gap: 3 },
  compactBench: { paddingHorizontal: 10, paddingVertical: 6, gap: 1 },
  benchHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 4, columnGap: 8 },
  reading: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21 },
  track: { minHeight: 36, alignItems: 'center', gap: 8, flexDirection: 'row' },
  trackArt: { flex: 1, minWidth: 0 },
  cartLabel: { fontFamily: font.displaySemi, fontSize: 19, lineHeight: 24 },
  cartTime: { minWidth: 38, flexShrink: 0, textAlign: 'right', fontFamily: font.bodySemi,
    fontSize: 18, lineHeight: 24, fontVariant: ['tabular-nums'] },
});
