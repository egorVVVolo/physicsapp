import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useAnimatedProps, useSharedValue, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { TourSpotlight } from '@/home/TourSpotlight';
import { Frame } from '@/lesson/Frame';
import { useActiveTiming } from '@/lesson/motion/active-timing';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { feedback } from '@/ui/feedback';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { LessonRadio } from '@/ui/LessonRadio';
import { MainButton, OptionList, VerdictFooter } from '@/ui/parts';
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
  const { width, height } = useWindowDimensions();
  const compact = height <= 700;
  const narrow = width < 365;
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

  // The race is the only action until both readings are in. Keep the two
  // times beside the options, including after a retry and at large text sizes.
  const watching = ready || racing;
  const question = watching ? 'Watch cart B pause.' : 'Which is faster on average?';
  return <View testID="tour-practice-sample" style={[s.root, { backgroundColor: p.page }]}>
    <TourSpotlight step="practice" cue="Practice" insetTop onSkip={onSkip} />
    <ExplanationReturn.Provider value="Back to sample">
    <Frame center stillContent settleOnOpen
      footer={
        <View style={s.action}>
          <Pressable testID="tour-practice-skip" accessibilityRole="button" accessibilityLabel="Skip race and go to Me"
            onPress={onNext} style={({ pressed }) => [s.link, { opacity: pressed ? .7 : 1 }]}>
            <Text style={[s.linkText, desktop && s.wideText, { color: p.forceText }]}>Next: Me</Text>
          </Pressable>
          <View style={s.primary}>
            {watching
              ? <MainButton testID="tour-practice-run" label={racing ? 'Racing' : narrow ? 'Race' : 'Run the race'} onPress={run} disabled={racing} />
              : <MainButton testID="tour-practice-check" buttonRef={checkButton} label="Check" onPress={check} disabled={!pick} />}
          </View>
        </View>}
      answerFooter={checked && <VerdictFooter
        stage={page === 'miss' ? 'retry' : 'settled'}
        previewWhy={false}
        explanationDialog
        verdict={page === 'hit'
          ? { tone: 'ok', title: 'Correct', text: 'A covers 24 m in less time.', why: 'Both roll at 4 m/s, but B stops for 2 s. Count that stop in the total time. A: 24 m ÷ 6 s = 4 m/s. B: 24 m ÷ 8 s = 3 m/s.' }
          : { tone: 'bad', title: 'Not quite', text: pick === 'equal' ? 'B’s stop counts too.' : 'Which cart took less time?' }}
        button={page === 'hit' ? { label: 'Next: Me', onPress: onNext }
          : { label: 'Try again', onPress: retry }} />}
    >
      <View style={[s.comparison, compact && s.compactComparison]}>
        {!checked && <Text accessibilityRole="header" accessibilityLiveRegion="polite"
          style={[s.title, desktop && s.wideTitle, compact && s.compactTitle, { color: p.ink }]}>{question}</Text>}
        <RaceBench elapsed={elapsed} measured={!watching} racing={racing} compact={compact} desktop={desktop} />
        {watching && <Text style={[s.note, desktop && s.wideText, { color: p.muted }]}>This race isn’t graded.</Text>}
        {page === 'pick' && <View ref={choicePanel}>
          <OptionList grid>
            {options.map(({ id, label }) => {
              const selected = id === pick, disabled = id === rejected;
              return <LessonRadio key={id} {...immediatePress} accessibilityLabel={label}
                accessibilityState={{ checked: selected, disabled }} disabled={disabled}
                onPress={() => { feedback.pick(); choose(id); }}
                style={({ pressed }) => [s.option, selected && s.selected, {
                  borderColor: selected ? p.select : p.line, backgroundColor: selected || pressed ? p.selectBg : p.page,
                }]}>
                <Text style={[s.choice, desktop && s.wideText, { color: disabled ? p.faint : p.ink }]}>
                  {desktop ? label : id === 'equal' ? 'Same' : id.toUpperCase()}
                </Text>
              </LessonRadio>;
            })}
          </OptionList>
        </View>}
      </View>
    </Frame>
    </ExplanationReturn.Provider>
  </View>;
}

function RaceBench({ elapsed, measured, racing, compact, desktop }: {
  elapsed: SharedValue<number>; measured: boolean; racing: boolean; compact: boolean; desktop: boolean;
}) {
  const { palette: p, dark } = useTheme();
  const trace = dark ? motionTrace.dark : motionTrace.light;
  const accessibilityLabel = measured
    ? 'Both carts travel 24 metres. A takes 6 seconds. B takes 8 seconds, including a 2 second stop.'
    : (racing ? 'The carts are racing.' : 'Two carts at the start.') + ' Both travel 24 metres. B pauses for 2 seconds halfway.';
  return (
    <View testID="tour-race-bench" accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}
      style={[s.bench, compact && s.compactBench, { backgroundColor: p.paper }]}>
      <View style={s.benchHead}>
        <Text style={[s.reading, desktop && s.wideText, { color: p.ink }]}>24 m each</Text>
        <Text style={[s.reading, desktop && s.wideText, { color: trace.teal.edge }]}>B waits 2 s</Text>
      </View>
      <CartTrack cart="a" elapsed={elapsed} tone={trace.blue} measured={measured} compact={compact} desktop={desktop} />
      <CartTrack cart="b" elapsed={elapsed} tone={trace.teal} measured={measured} compact={compact} desktop={desktop} />
    </View>
  );
}

// Draw in real screen points. A tablet gets a longer track, not wider wheels.
// Both lanes reserve the same space for their clocks throughout the run.
function CartTrack({ cart, elapsed, measured, tone, compact, desktop }: {
  cart: 'a' | 'b'; elapsed: SharedValue<number>; measured: boolean; tone: { edge: string; fill: string };
  compact: boolean; desktop: boolean;
}) {
  const { palette: p } = useTheme();
  const [width, setWidth] = useState(0);
  const height = compact ? desktop ? 58 : 48 : desktop ? 90 : 77;
  const scale = compact ? desktop ? 1.1 : .9 : desktop ? 1.48 : 1.15;
  const start = Math.ceil(24 * scale), finish = Math.max(start, width - start);
  const mid = (start + finish) / 2, base = height - (compact ? 5 : 10);
  const movement = useAnimatedProps<{transform?: string; matrix?: number[]}>(() => {
    const x = start + (finish - start) * cartDistance(elapsed.get(), cart) / sampleRace.metres;
    return web ? { transform: `translate(${x} ${base})` } : { matrix: [1, 0, 0, 1, x, base] };
  });
  const a = cart === 'a';
  return (
    <View style={s.track}>
      <Text style={[s.cartLabel, desktop && s.wideLabel, { color: tone.edge }]}>{a ? 'A' : 'B'}</Text>
      <View style={[s.trackArt, { height }]} pointerEvents="none" onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && <Svg aria-hidden width={width} height={height}>
          <Line x1={0} y1={base} x2={width} y2={base} stroke={tone.edge} strokeWidth={2}
            strokeDasharray={a ? undefined : '6 4'} opacity={.75} />
          {[0, 1, 2, 3, 4].map(i => {
            const x = start + (finish - start) * i / 4;
            return <Line key={i} x1={x} y1={base} x2={x} y2={base + 4} stroke={p.muted} strokeWidth={1.5} />;
          })}
          <G transform={`translate(${finish} 3)`}>
            <Path d={`M0 0V${base - 3}`} stroke={p.muted} strokeWidth={2} />
            <Path d="M1 1h14v10H1Z" fill={p.page} stroke={p.muted} strokeWidth={1.4} />
            <Path d="M1 1h7v5H1Zm7 5h7v5H8Z" fill={p.muted} />
          </G>
          {!a && <Path d={`M${mid - 3} 5v8m6-8v8`} stroke={tone.edge} strokeWidth={3} strokeLinecap="round" />}
          <MovingCart testID={'tour-cart-' + cart} transform={`translate(${start} ${base})`} animatedProps={movement}>
            <G transform={`scale(${scale})`}>
              <Path d="M-21-6v-8l5-2 4-9H4l10 10 5 1q2 1 2 4v4Z" fill={tone.fill} stroke={tone.edge} strokeWidth={1.8} strokeLinejoin="round" />
              <Path d="M-12-16l3-6h4v6ZM-2-22h5l6 6H-2Z" fill={p.page} />
              <Rect x={-22} y={-9} width={44} height={4.5} rx={2} fill={tone.edge} />
              {[-12, 12].map(x => <G key={x}>
                <Circle cx={x} cy={-5.3} r={5.3} fill={p.ink} />
                <Circle cx={x} cy={-5.3} r={2.2} fill={p.page} />
              </G>)}
            </G>
          </MovingCart>
        </Svg>}
      </View>
      <Text style={[s.cartTime, desktop && s.wideLabel, { color: p.ink }]}>{measured ? a ? '6 s' : '8 s' : '—'}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, minHeight: 0 },
  title: { fontFamily: font.display, fontSize: 28, lineHeight: 34 },
  wideTitle: { fontSize: 36, lineHeight: 43 },
  compactTitle: { fontSize: 22, lineHeight: 27 },
  note: { fontFamily: font.body, fontSize: 18, lineHeight: 24 },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 4 },
  linkText: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  wideText: { fontSize: 20, lineHeight: 26 },
  action: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  primary: { flex: 1, minWidth: 0 },
  option: { flex: 1, minWidth: 0, minHeight: 58, alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderRadius: 14, paddingVertical: 9, paddingHorizontal: 2 },
  selected: { borderBottomWidth: 6, paddingBottom: 5 },
  choice: { fontFamily: font.displaySemi, fontSize: 18, lineHeight: 24, textAlign: 'center' },
  comparison: { gap: 18 },
  compactComparison: { gap: 8 },
  bench: { paddingHorizontal: 16, paddingVertical: 18, borderRadius: 22, gap: 10 },
  compactBench: { paddingHorizontal: 10, paddingVertical: 7, gap: 2 },
  benchHead: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 6 },
  reading: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  track: { alignItems: 'center', gap: 8, flexDirection: 'row' },
  trackArt: { flex: 1, minWidth: 0 },
  cartLabel: { width: 23, fontFamily: font.display, fontSize: 21, lineHeight: 26 },
  cartTime: { minWidth: 49, textAlign: 'right', fontFamily: font.displaySemi,
    fontSize: 21, lineHeight: 26, fontVariant: ['tabular-nums'] },
  wideLabel: { width: undefined, minWidth: 58, fontSize: 29, lineHeight: 36 },
});
