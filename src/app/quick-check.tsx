import { useState, useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { uiIcon } from '@/art/uiIcons';
import { keepUnits } from '@/content/units';
import { CONTENT_MAX, Frame } from '@/lesson/Frame';
import { CheckButton } from '@/lesson/screens/CheckButton';
import { Body, Prompt } from '@/lesson/text';
import { quickCheckById, type QuickCheck } from '@/me/quickChecks';
import { usePracticeEscape } from '@/practice/usePracticeEscape';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { ExplanationReturn } from '@/ui/AnswerExplanation';
import { Art } from '@/ui/Art';
import { feedback } from '@/ui/feedback';
import { MainButton, OptionCard, OptionList, VerdictFooter } from '@/ui/parts';

// The bookmark contains a public example id, never a mark or a learner's answer.
const noUpdates = () => () => {};
const exit = () => router.canGoBack() ? router.back() : router.replace('/me');
const units = (s: string) => keepUnits(s).replace(/(\d) (?=(?:mN|MPa|GPa)\b)/g, '$1\u00a0');

export default function QuickCheckScreen() {
  const { item } = useLocalSearchParams<{ item?: string }>();
  const ready = useSyncExternalStore(noUpdates, () => true, () => false);
  const check = quickCheckById(item);
  const { palette: p } = useTheme();
  const safe = useSafeAreaInsets();
  usePracticeEscape(exit);
  return (
    <View style={[s.root, { backgroundColor: p.page, paddingTop: safe.top + 4, paddingBottom: safe.bottom }]}>
      <View style={s.nav}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={exit} style={s.back}>
          <Art xml={uiIcon('back')} width={24} color={p.ink} />
        </Pressable>
        <Text accessibilityRole="header" style={[s.title, { color: p.ink }]}>Quick check</Text>
        <Text style={[s.note, { color: p.muted }]}>Ungraded</Text>
      </View>
      {ready && (check ? <Question key={check.id} check={check} /> :
        <Frame center footer={<MainButton label="Back to Me" onPress={exit} />}>
          <Prompt>This example is unavailable. Choose a lesson in Me to try another.</Prompt>
        </Frame>)}
    </View>
  );
}

// Unlike a Fresh set, this example stays local to the screen. A retry or a
// reveal can never replace the independent attempt shown on the results page.
function Question({ check }: { check: QuickCheck }) {
  const [picked, pick] = useState<number>();
  const [rejected, reject] = useState<number>();
  const [checked, show] = useState(false);
  const { width, fontScale } = useWindowDimensions();
  const right = picked === check.correct;
  const retry = !right && rejected === undefined;
  const row = check.options.every(o => o.length <= (width / fontScale >= 375 ? 7 : 5));
  const submit = () => {
    if (picked === undefined || checked) return;
    if (right) feedback.right(); else feedback.wrong();
    show(true);
  };
  const again = () => { reject(picked); pick(undefined); show(false); };

  return <ExplanationReturn.Provider value="Back to answer">
    <Frame center stillContent startAtEnd={checked} follow={checked ? 1 : undefined}
      footer={<CheckButton disabled={checked || picked === undefined} onPress={submit} />}
      answerFooter={checked && <VerdictFooter stage={retry ? 'retry' : 'settled'}
        verdict={{ tone: right ? 'ok' : 'bad', title: right ? rejected === undefined ? 'Correct' : 'Correct on retry' : 'Not quite',
          text: retry ? units(check.hint) : undefined, why: retry ? undefined : units(check.why) }}
        button={retry ? { label: 'Try again', onPress: again } : { label: 'Back to results', onPress: exit }} />}>
      <Prompt key="prompt">{units(check.prompt)}</Prompt>
      {checked && picked !== undefined ? (
        <View key="answer" style={s.lines}>
          <Body>{'Your answer: **' + units(check.options[picked]) + '**'}</Body>
          {!right && !retry && <Body>{'Correct answer: **' + units(check.options[check.correct]) + '**'}</Body>}
        </View>
      ) : (
        <OptionList key="choices" grid={row}>
          {check.options.map((label, i) => <OptionCard key={label} label={units(label)} compact={row}
            disabled={i === rejected} checked={i === picked}
            state={i === rejected ? 'wrong' : i === picked ? 'selected' : 'idle'}
            onPress={() => { feedback.pick(); pick(i); }} />)}
        </OptionList>
      )}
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
