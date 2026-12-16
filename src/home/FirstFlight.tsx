// Home's optional, ungraded first experiment. Keep the rig in one place from
// prediction to evidence; a restored prediction goes straight to the result.
import { useLayoutEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSharedValue } from 'react-native-reanimated';
import { mark } from '@/art/brand';
import { uiIcon } from '@/art/uiIcons';
import { useAppActive, useFrame } from '@/figures/anim';
import type { FlightPrediction } from '@/session/first-flight';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, reward, touch } from '@/theme/tokens';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { immediatePress, useReducedMotionPref } from '@/ui/motion';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { TAB_BAR_HEIGHT } from '@/ui/TabBar';
import { FlightBench, Marble } from './FlightBench';

type Props = {
  prediction: FlightPrediction | null;
  onPredict: (choice: FlightPrediction) => void;
  onSkip: () => void;
  onStart?: () => void;
};
const choices = [
  { id: 'drop', label: 'Dropped ball' },
  { id: 'launch', label: 'Launched ball' },
  { id: 'tie', label: 'Together' },
] as const;
export function FirstFlight({ prediction, onPredict, onSkip, onStart }: Props) {
  const { palette: p } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const safe = useSafeAreaInsets();
  const reduced = useReducedMotionPref();
  const focused = useIsFocused();
  const active = useAppActive();
  const [choice, setChoice] = useState<FlightPrediction | null>(null);
  const [hint, setHint] = useState(false);
  const [retry, setRetry] = useState(false);
  const [fast, setFast] = useState(false);
  const [playing, setPlaying] = useState<'first' | 'repeat' | null>(null);
  const [frame, setFrame] = useState(1);
  const [stageHeight, setStageHeight] = useState<number>();
  const [linkHeight, setLinkHeight] = useState(21);
  const result = prediction && playing !== 'first' ? prediction : null;
  const time = useSharedValue(prediction ? 1 : 0);
  const fraction = useRef(0);

  const play = (run: 'first' | 'repeat') => {
    fraction.current = 0;
    setFrame(1);
    time.set(reduced ? 1 : 0);
    if (!reduced) setPlaying(run);
  };
  useLayoutEffect(() => {
    if (reduced || !prediction) setPlaying(null);
    if (!playing || reduced) time.set(!prediction ? 0 : reduced ? frame : 1);
  }, [reduced, prediction, playing, frame, time]);

  // Advance by visible time only, never by the length of a trip to another tab.
  useFrame(!!playing && !reduced && focused && active, dt => {
    fraction.current = Math.min(1, fraction.current + Math.min(dt, 1 / 30) / 1.4);
    time.set(fraction.current);
    if (fraction.current === 1) {
      setPlaying(null);
      return false;
    }
  });

  // The single-line link also reflects browser text enlargement, where
  // useWindowDimensions().fontScale can remain 1.
  const scale = Math.max(fontScale, linkHeight / 21);
  const large = scale > 1.15;
  const extraLarge = scale > 1.5;
  const still = reduced && frame < 1;
  function check() {
    if (!choice || prediction || hint) return;
    if (choice !== 'tie' && !retry) {
      feedback.wrong();
      setHint(true);
      return;
    }
    if (choice === 'tie') feedback.right();
    else feedback.wrong();
    play('first');
    onPredict(choice);
  }
  const explanation = !result
    ? 'One drops. One launches sideways. Same height, same start time. Ignore air drag.'
    : still ? frame === 0 ? 'Neither ball starts with downward speed.' : 'Half the time. A quarter of the fall.'
    : fast ? 'Twice the sideways speed. Same fall time.'
    : 'Match the dots to compare the heights.';
  const room = height - safe.top - safe.bottom - TAB_BAR_HEIGHT;
  const short = room < 680 || width - safe.left - safe.right < 375;
  const tight = short && large;
  const edge = short ? 16 : 20;
  const column = Math.min(560, Math.max(1, width - 2 * edge - safe.left - safe.right));
  // Reserve the first frame from the window. If enlarged text takes up more
  // space, only the apparatus yields, never the copy or touch targets.
  const bench = Math.max(94, Math.min(column * 0.87, room - (short ? 410 : 520), stageHeight ?? room));
  const gap = tight ? 4 : short ? 6 : 10;
  const optionHeight = tight ? 53 : short ? 48 : 56;
  // Reserve the taller of the choices and the two-line verdict so the
  // apparatus stays fixed when the evidence appears.
  const actionHeight = Math.max(230, optionHeight * 3 + 3 * gap + 58);
  const copyHeight = (large ? 4 : 3) * Math.max(linkHeight, (short ? 21 : 25) * fontScale);
  const skip = result ? 'Home' : 'Skip to Home';
  const replay = still ? 'Next frame' : 'Replay';
  const speed = fast ? 'Launch slower' : 'Launch faster';

  return (
    <ScrollView testID="first-flight" style={{ backgroundColor: p.page }} bounces={false} alwaysBounceVertical={false}
      contentContainerStyle={[styles.page, { paddingTop: safe.top + (tight ? 0 : short ? 4 : 12), paddingBottom: tight ? 4 : short ? 12 : 28,
        paddingLeft: safe.left, paddingRight: safe.right }]}>
      <View style={{ width: column, flexGrow: 1 }}>
        <View style={styles.top}>
          <Art xml={mark({ ring: p.ink, planet: p.force, star: reward.face })} width={30} />
          {(!large || column >= scale * 246) && <Text style={[styles.brand, { color: p.ink }]} maxFontSizeMultiplier={1.2}>Try it out</Text>}
          <Pressable {...immediatePress} accessibilityRole="button" accessibilityLabel={skip} onPress={onSkip}
            style={({ pressed }) => [styles.skip, { opacity: pressed ? 0.65 : 1 }]}>
            <Text style={[styles.link, { color: p.muted }]} maxFontSizeMultiplier={1.2}
              onLayout={e => setLinkHeight(e.nativeEvent.layout.height)}>{skip}</Text>
          </Pressable>
        </View>

        <View style={[styles.stage, { marginVertical: tight ? 3 : short ? 8 : 16 }]}
          onLayout={e => setStageHeight(e.nativeEvent.layout.height)}>
          <View style={{ position: 'absolute' }}>
            <FlightBench width={column} height={bench} time={time} fast={fast} ready={!prediction || still && frame === 0}
              finished={!!result && !playing && !still} />
          </View>
        </View>

        <View style={[styles.words, { gap: short ? 4 : 7, marginBottom: tight ? 4 : short ? 10 : 18 }]} accessibilityLiveRegion="polite">
          <Text accessibilityRole="header" style={[styles.title, short && styles.shortTitle, { color: p.ink }]}>
            {result ? 'They land together.' : 'Which lands first?'}
          </Text>
          <Text style={[styles.copy, short && styles.shortCopy, { color: p.muted, minHeight: copyHeight }]}>
            {explanation}
          </Text>
        </View>

        {hint ? <View style={{ minHeight: actionHeight, justifyContent: 'flex-end' }}>
          <VerdictFooter verdict={{ tone: 'bad', title: 'Not quite',
            text: 'Look at the downward motion. Which ball has a head start?' }}
            button={{ label: 'Try again', onPress: () => { setChoice(null); setRetry(true); setHint(false); } }} />
        </View> : !result ? <View style={{ gap, minHeight: actionHeight, justifyContent: 'space-between' }}>
          {choices.map(({ id, label }) => {
            const selected = id === (prediction ?? choice);
            return (
              <Pressable key={id} {...immediatePress} testID={`first-flight-${id}`} accessibilityRole="button"
                accessibilityLabel={label} accessibilityState={{ disabled: !!prediction, selected }} disabled={!!prediction}
                onPress={() => {
                  if (prediction) return;
                  feedback.pick();
                  setChoice(id);
                }}
                style={({ pressed }) => [styles.option, { minHeight: optionHeight, borderColor: selected ? p.select : p.line,
                  backgroundColor: selected || pressed ? p.selectBg : p.page }]}>
                <View style={styles.legend} aria-hidden>
                  {id === 'tie'
                    ? <><Marble kind="drop" size={16} /><Marble kind="launch" size={16} /></>
                    : <Marble kind={id} size={22} />}
                </View>
                <Text maxFontSizeMultiplier={1.35} style={[styles.optionText, { color: selected ? p.forceText : p.ink }]}>{label}</Text>
                {selected && <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: p.select }} />}
              </Pressable>
            );
          })}
          <MainButton testID="first-flight-check" label={playing ? 'Watch the balls' : 'Check'} disabled={!choice || !!prediction} onPress={check} />
        </View> : <View style={[styles.actions, { minHeight: actionHeight, gap }]}>
          <View style={[styles.tools, { gap }]}>
            <Pressable {...immediatePress} testID="first-flight-replay" accessibilityRole="button" accessibilityLabel={replay}
              accessibilityState={{ disabled: !!playing }} disabled={!!playing} onPress={() => {
                feedback.pick();
                if (reduced) setFrame(frame === 1 ? 0 : frame + 0.5);
                else play('repeat');
              }} style={({ pressed }) => [styles.tool, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
              {!still && !extraLarge && <Art xml={uiIcon('replay')} width={20} color={p.ink} />}
              <Text maxFontSizeMultiplier={1.3} style={[styles.link, { color: p.ink }]}>{replay}</Text>
            </Pressable>
            <Pressable {...immediatePress} testID="first-flight-speed" accessibilityRole="button" accessibilityLabel={speed}
              accessibilityState={{ disabled: !!playing }} disabled={!!playing} onPress={() => {
                feedback.pick();
                setFast(!fast);
                play('repeat');
              }} style={({ pressed }) => [styles.tool, { backgroundColor: pressed ? p.selectBg : p.paper }]}>
              <Text maxFontSizeMultiplier={1.3} style={[styles.link, { color: p.ink }]}>{speed}</Text>
            </Pressable>
          </View>
          <ExplanationReturn.Provider value="Back to experiment">
            <VerdictFooter previewWhy={false} explanationDialog verdict={{
              tone: result === 'tie' ? 'ok' : 'bad', title: result === 'tie' ? 'Correct' : 'Not quite',
              text: 'Sideways speed changes where they land, not when.',
              why: 'Both start with zero vertical speed. Gravity gives them the same downward acceleration, so they fall the same distance in the same time.',
            }} button={{ label: onStart ? 'Start first lesson' : 'Back to Home', onPress: onStart ?? onSkip }} />
          </ExplanationReturn.Provider>
        </View>}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, alignItems: 'center' },
  top: { minHeight: touch, flexDirection: 'row', alignItems: 'center', gap: 8 },
  brand: { flex: 1, fontFamily: font.display, fontSize: 18 },
  skip: { minHeight: touch, minWidth: touch, marginLeft: 'auto', justifyContent: 'center', alignItems: 'flex-end' },
  link: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, textAlign: 'center', flexShrink: 1 },
  stage: { flex: 1, minHeight: 94, alignItems: 'center', justifyContent: 'center' },
  words: { alignItems: 'center' },
  title: { fontFamily: font.display, fontSize: 34, lineHeight: 40, textAlign: 'center' },
  shortTitle: { fontSize: 28, lineHeight: 33 },
  copy: { fontFamily: font.body, fontSize: 19, lineHeight: 25, textAlign: 'center' },
  shortCopy: { fontSize: 16, lineHeight: 21 },
  option: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 6,
    borderRadius: radius.m, borderWidth: 1.5 },
  legend: { width: 36, flexDirection: 'row', gap: 2, alignItems: 'center', justifyContent: 'center' },
  optionText: { flex: 1, fontFamily: font.bodySemi, fontSize: 18, lineHeight: 23 },
  actions: { justifyContent: 'space-between' },
  tools: { flexDirection: 'row' },
  tool: { minHeight: touch, paddingHorizontal: 3, justifyContent: 'center', alignItems: 'center', flexDirection: 'row',
    flexGrow: 1, flexShrink: 1, gap: 4, paddingVertical: 5, borderRadius: radius.m },
});
