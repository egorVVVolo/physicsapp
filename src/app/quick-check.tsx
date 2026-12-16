import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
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
import { isLessonReceiptBinding } from '@/lesson/transfer/receipt-review';
import type { Repair } from '@/practice/second-look';
import { secondLookStore } from '@/session/storage';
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

type Query = { item?: string; from?: string; source?: string; lessonId?: string; partId?: string; receipt?: string };
type SecondLookTarget = { lessonId?: string; partId?: string; source: 'lesson' | 'practice'; receipt?: string; malformed: boolean };

export default function QuickCheckScreen() {
  const { item, from, source, lessonId, partId, receipt } = useLocalSearchParams<Query>();
  const target: SecondLookTarget | undefined = from === 'second-look'
    ? { source: source === 'lesson' ? 'lesson' : 'practice', lessonId, partId, receipt,
      malformed: (source !== undefined && source !== 'lesson' && source !== 'practice') || (receipt !== undefined && source !== 'lesson') }
    : undefined;
  const check = exampleById(item);
  return <QuickCheckView key={JSON.stringify([item, from, source, lessonId, partId, receipt])} check={check} target={target} />;
}

function QuickCheckView({ check, target }: { check: QuickCheck | undefined; target?: SecondLookTarget }) {
  const ready = useSyncExternalStore(noUpdates, () => true, () => false);
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  const [repair, setRepair] = useState<Repair | null>();
  const lessonId = target?.lessonId;
  const partId = target?.partId;
  const source = target?.source;
  const receipt = target?.receipt;
  const malformed = target?.malformed;
  const bound = ready && !!target; // Query strings are client-only on the static export.
  useEffect(() => {
    if (!bound) return;
    if (malformed || !check || typeof lessonId !== 'string' || typeof partId !== 'string') {
      setRepair(null);
      return;
    }
    let live = true;
    secondLookStore.find(lessonId, partId).then(candidate => {
      if (live) setRepair(candidate?.check.id === check.id
        && (source !== 'lesson' || isLessonReceiptBinding(receipt, candidate)) ? candidate : null);
    }).catch(() => { if (live) setRepair(null); });
    return () => { live = false; };
  }, [bound, check, lessonId, partId, source, receipt, malformed]);
  const backToLesson = bound && target?.source === 'lesson' && router.canGoBack();
  const leaveLabel = !target || backToLesson ? 'Back to results' : 'Back to Practice';
  const leave = useCallback(() => {
    if (!bound) { exit(); return; }
    if (router.canGoBack()) router.back();
    else router.replace('/revise');
  }, [bound]);

  // The actual text line also reflects browser accessibility overrides, which
  // don't necessarily reach useWindowDimensions().fontScale.
  const [largeText, setLargeText] = useState(false);
  const entering = useVerdictLock();
  usePracticeEscape(leave);
  return (
    <View pointerEvents={entering ? 'box-only' : 'auto'}
      style={[s.root, { backgroundColor: p.page, paddingTop: safe.top + 4, paddingBottom: safe.bottom }]}>
      <View style={s.nav}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" style={s.back}
          onPress={event => {
            recordPrimaryPress(event.nativeEvent, Platform.OS === 'web');
            leave();
          }}>
          <Art xml={uiIcon('back')} width={24} color={p.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={[s.title, { color: p.ink }]}>{bound ? 'Second look' : 'Quick check'}</Text>
        <Text style={[s.note, { color: p.muted }]} onLayout={e => setLargeText(e.nativeEvent.layout.height > 27)}>Ungraded</Text>
      </View>
      {ready && (bound && repair === undefined
        ? <Frame center footer={null}><ActivityIndicator color={p.ink} accessibilityLabel="Loading question" /></Frame>
        : check && (!bound || repair)
          ? <Question key={check.id} check={check} largeText={largeText} repair={repair ?? undefined}
              onExit={leave} exitLabel={leaveLabel} />
          : <Frame center footer={<MainButton label={bound ? leaveLabel : 'Back to Me'} onPress={leave} />}>
              <Prompt>{bound ? 'This question is no longer available as a Second look.' : 'This example is unavailable. Choose a lesson in Me to try another.'}</Prompt>
            </Frame>)}
    </View>
  );
}

// Unlike a Fresh set, this example stays local to the screen. A retry or a
// reveal can never replace the independent attempt shown on the results page.
function Question({ check, largeText, repair, onExit, exitLabel }: {
  check: QuickCheck; largeText: boolean; repair?: Repair; onExit: () => void; exitLabel: string;
}) {
  const { palette: p } = useTheme();
  const [picked, pick] = useState<number>();
  const [rejected, reject] = useState<number>();
  const [checked, show] = useState(false);
  const [closure, setClosure] = useState<'saving' | 'saved' | 'failed'>();
  const submitted = useRef(false);
  const { width, height, fontScale } = useWindowDimensions();
  const right = picked === check.correct;
  const retry = !right && rejected === undefined;
  const space = width / fontScale;
  const enlarged = largeText || fontScale > 1.25;
  const paired = !enlarged && space >= 320 && pairedChoices.has(check.id);
  const row = !enlarged && (paired || (space >= 320 && shortValues.has(check.id))
    || check.options.every(o => o.length <= (space >= 375 ? 7 : 5)));
  const submit = () => {
    if (picked === undefined || checked || submitted.current) return;
    submitted.current = true;
    if (right) feedback.right(); else feedback.wrong();
    show(true);
    // A hinted retry/reveal cannot close the follow-up. Plain Quick checks
    // are still entirely local and never write a Second look record.
    if (!repair || !right || rejected !== undefined) return;
    setClosure('saving');
    secondLookStore.close(repair).then(() => setClosure('saved'), () => setClosure('failed'));
  };
  const again = () => { reject(picked); pick(undefined); submitted.current = false; show(false); };
  const diagram = quickCheckDiagram(check.id, checked && !retry, p);
  // On the shortest phones the verdict takes the space previously occupied
  // by the drawing. Decide on Check, not a frame later when the footer reports
  // its height. Why? still has the full drawing; a retry uses the real budget.
  const shortAnswer = !!diagram && checked && width <= 520 && height <= 600;
  const verdict: Verdict = {
    tone: right ? 'ok' : 'bad',
    title: closure === 'saved' ? 'Second look complete' : right ? rejected === undefined ? 'Correct' : 'Correct on retry' : 'Not quite',
    text: retry ? units(check.hint) : closure === 'saved' ? 'Your lesson score hasn’t changed.'
      : closure === 'failed' ? 'Couldn’t save this check. Your lesson score hasn’t changed.'
      : repair && rejected !== undefined ? 'You can try this again later.' : undefined,
    why: retry ? undefined : units(check.why),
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
        previewWhy={false} announcement={copy.summary} explanation={worked} explanationDialog={!!repair}
        button={retry ? { label: 'Try again', onPress: again } : { label: exitLabel, onPress: onExit }} />}>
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
