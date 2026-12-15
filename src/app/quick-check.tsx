import { useState, useSyncExternalStore } from 'react';
import { Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { keepUnits } from '@/content/units';
import { CONTENT_MAX, Frame } from '@/lesson/Frame';
import { CheckButton } from '@/lesson/screens/CheckButton';
import { Body, Prompt } from '@/lesson/text';
import { quickCheckDiagram } from '@/me/QuickCheckDiagram';
import type { QuickCheck } from '@/me/quickChecks';
import { exampleById } from '@/lesson/transfer';
import { usePracticeEscape } from '@/practice/usePracticeEscape';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { MainButton, OptionCard, OptionList, useVerdictLock, VerdictFooter } from '@/ui/parts';
import { recordPrimaryPress } from '@/ui/verdict-activation';
import { verdictCopy, type Verdict } from '@/ui/verdict-copy';

// The bookmark contains a public example id, never a mark or a learner's answer.
const noUpdates = () => () => {};
const exit = () => router.canGoBack() ? router.back() : router.replace('/me');
const units = (s: string) => keepUnits(s).replace(/(\d) (?=(?:mN|MPa|GPa)\b)/g, '$1\u00a0');
// The numerical values fit one line at 320. Keep the second line of each
// paired choice aligned, even when only one direction would wrap naturally.
const shortValues = new Set(['gradient', 'work', 'sled', 'rail-slope', 'double-launch']);
const pairedChoices = new Set(['camera', 'curved', 'release', 'parallel']);

export default function QuickCheckScreen() {
  const { item } = useLocalSearchParams<{ item?: string }>();
  const ready = useSyncExternalStore(noUpdates, () => true, () => false);
  const check = exampleById(item);
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  // The actual text line also reflects browser accessibility overrides, which
  // don't necessarily reach useWindowDimensions().fontScale.
  const [largeText, setLargeText] = useState(false);
  const entering = useVerdictLock();
  usePracticeEscape(exit);
  return (
    <View pointerEvents={entering ? 'box-only' : 'auto'}
      style={[s.root, { backgroundColor: p.page, paddingTop: safe.top + 4, paddingBottom: safe.bottom }]}>
      <View style={s.nav}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" style={s.back}
          onPress={event => {
            recordPrimaryPress(event.nativeEvent, Platform.OS === 'web');
            exit();
          }}>
          <Art xml={uiIcon('back')} width={24} color={p.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={[s.title, { color: p.ink }]}>Quick check</Text>
        <Text style={[s.note, { color: p.muted }]} onLayout={e => setLargeText(e.nativeEvent.layout.height > 27)}>Ungraded</Text>
      </View>
      {ready && (check ? <Question key={check.id} check={check} largeText={largeText} /> :
        <Frame center footer={<MainButton label="Back to Me" onPress={exit} />}>
          <Prompt>This example is unavailable. Choose a lesson in Me to try another.</Prompt>
        </Frame>)}
    </View>
  );
}

// Unlike a Fresh set, this example stays local to the screen. A retry or a
// reveal can never replace the independent attempt shown on the results page.
function Question({ check, largeText }: { check: QuickCheck; largeText: boolean }) {
  const { palette: p } = useTheme();
  const [picked, pick] = useState<number>();
  const [rejected, reject] = useState<number>();
  const [checked, show] = useState(false);
  const { width, height, fontScale } = useWindowDimensions();
  const right = picked === check.correct;
  const retry = !right && rejected === undefined;
  const space = width / fontScale;
  const enlarged = largeText || fontScale > 1.25;
  const paired = !enlarged && space >= 320 && pairedChoices.has(check.id);
  const row = !enlarged && (paired || (space >= 320 && shortValues.has(check.id))
    || check.options.every(o => o.length <= (space >= 375 ? 7 : 5)));
  const submit = () => {
    if (picked === undefined || checked) return;
    if (right) feedback.right(); else feedback.wrong();
    show(true);
  };
  const again = () => { reject(picked); pick(undefined); show(false); };
  const diagram = quickCheckDiagram(check.id, checked && !retry, p);
  // On the shortest phones the verdict takes the space previously occupied
  // by the drawing. Decide on Check, not a frame later when the footer reports
  // its height. Why? still has the full drawing; a retry uses the real budget.
  const shortAnswer = !!diagram && checked && width <= 520 && height <= 600;
  const verdict: Verdict = {
    tone: right ? 'ok' : 'bad', title: right ? rejected === undefined ? 'Correct' : 'Correct on retry' : 'Not quite',
    text: retry ? units(check.hint) : undefined, why: retry ? undefined : units(check.why),
  };
  const copy = verdictCopy(verdict, retry ? 'retry' : 'settled');
  // A large hint in a fixed footer can hide both its last line and the
  // answer above it. Use the same reading pages for that text instead.
  const pageFeedback = enlarged && width <= 520 && height <= 680;
  // Keep the diagram and the arithmetic together on a single Why? page.
  const worked = checked && !retry && diagram && <View style={s.lines}>
    {diagram()}<Body>{copy.detail}</Body>
  </View>;

  const answer = picked !== undefined && <>
    <Body key="chosen">{'Your answer: **' + units(check.options[picked]) + '**'}</Body>
    {!right && !retry && <Body key="correct">{'Correct answer: **' + units(check.options[check.correct]) + '**'}</Body>}
  </>;

  return <ExplanationReturn.Provider value="Back to answer">
    <Frame settleOnOpen center={!shortAnswer} stillContent startAtEnd={checked} follow={checked ? 1 : undefined}
      figAfterHeading figAfter={!shortAnswer && diagram ? room => room >= 142 ? diagram(Math.min(186, room - 1)) : null : undefined}
      footer={<CheckButton disabled={checked || picked === undefined} onPress={submit} />}
      answerFooter={checked && <VerdictFooter stage={retry ? 'retry' : 'settled'}
        verdict={{ ...verdict, text: pageFeedback ? undefined : copy.summary, why: worked ? undefined : copy.detail }}
        previewWhy={false} announcement={copy.summary} explanation={worked}
        button={retry ? { label: 'Try again', onPress: again } : { label: 'Back to results', onPress: exit }} />}>
      {pageFeedback && check.prompt.length > 92
        ? units(check.prompt).replace(/([.?])\s+(?=[A-Z0-9])/g, '$1\n').split('\n').map((part, i) => <Prompt key={i}>{part}</Prompt>)
        : <Prompt key="prompt">{units(check.prompt)}</Prompt>}
      {checked && picked !== undefined ? (
        pageFeedback ? <><Body key="summary">{copy.summary}</Body>{answer}</>
          : <View key="answer" style={s.lines}>{answer}</View>
      ) : <>
        {rejected !== undefined && <Text key="hint" style={[s.note, { color: p.muted }]}>{units(check.hint)}</Text>}
        <OptionList key="choices" grid={row}>
          {check.options.map((label, i) => <OptionCard key={label} label={paired ? units(label).replace(' ', '\n') : units(label)} compact={row}
            disabled={i === rejected} checked={i === picked}
            state={i === rejected ? 'wrong' : i === picked ? 'selected' : 'idle'}
            onPress={() => { feedback.pick(); pick(i); }} />)}
        </OptionList>
      </>}
    </Frame>
  </ExplanationReturn.Provider>;
}

const s = StyleSheet.create({
  root: { flex: 1 },
  nav: { width: '100%', maxWidth: CONTENT_MAX + 32, alignSelf: 'center', flexDirection: 'row', alignItems: 'center',
    gap: 7, paddingLeft: 6, paddingRight: 16 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: font.display, fontSize: 22, lineHeight: 28 },
  note: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  lines: { gap: 6 },
});
