import { useState, type ReactNode } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { readGraphValue, toggleSign } from '@/physics/graph-reading';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt } from '../text';

type Props<Reading extends string> = {
  prompt: string;
  methodHint?: string;
  inputLabel: string;
  unit: 'm/s' | 'm';
  checkLabel: string;
  nextLabel: string;
  onNext: () => void;
  skipChallenge?: () => void;
  inspect: (value: number) => Reading;
  cues: Record<Reading, string>;
  plot: (reading?: Reading) => ReactNode;
  working: ReactNode;
};

// A practice reading is local to this screen. There is deliberately no onGrade,
// no saved assessment draft, and no reveal before a numerical submission.
export function GraphReadingAttempt<Reading extends string>({
  prompt, methodHint, inputLabel, unit, checkLabel, nextLabel, onNext, skipChallenge, inspect, cues, plot, working,
}: Props<Reading>) {
  const { palette: p } = useTheme();
  const [entry, setEntry] = useState('');
  const [result, setResult] = useState<Reading>();
  const [retrying, setRetrying] = useState(false);
  const [hint, setHint] = useState(false);
  const number = readGraphValue(entry);
  const correct = result === 'correct';
  const skip = skipChallenge ?? (retrying ? onNext : undefined);

  function check() {
    if (number === undefined || result !== undefined) return;
    Keyboard.dismiss();
    const reading = inspect(number);
    if (reading === 'correct') feedback.right();
    else feedback.wrong();
    setResult(reading);
  }

  return <Frame scrollToTop={result === undefined ? 0 : 1}
    footer={<MainButton label={checkLabel} disabled={number === undefined} onPress={check} />}
    answerFooter={result !== undefined && <VerdictFooter stage="settled" verdict={{
      title: correct ? 'Correct' : 'Not quite', tone: correct ? 'ok' : 'bad',
      text: entry.trim().replace('-', '−') + ' ' + unit + '. ' + cues[result],
    }} explanation={working} button={correct ? { label: nextLabel, onPress: onNext }
      : { label: 'Try again', onPress: () => { setRetrying(true); setResult(undefined); setHint(false); } }} />}>
    {result === undefined && <Prompt>{hint && methodHint ? methodHint : prompt}</Prompt>}
    {plot(result)}
    {result === undefined && <View style={s.entry}>
      <View style={s.row}>
        <Pressable accessibilityRole="button" accessibilityLabel="Change sign"
          style={({ pressed }) => [s.sign, { borderColor: p.lineStrong, backgroundColor: pressed ? p.selectBg : p.page }]}
          onPress={() => { feedback.pick(); setEntry(toggleSign); }}>
          <Text style={[s.symbol, { color: p.ink }]}>±</Text>
        </Pressable>
        <View style={[s.field, { borderColor: p.lineStrong, backgroundColor: p.page }]}>
          <TextInput value={entry} onChangeText={setEntry} inputMode="decimal" maxLength={14}
            accessibilityLabel={inputLabel} autoCapitalize="none" autoCorrect={false} returnKeyType="done"
            style={[s.input, { color: p.ink }]} />
          <Text style={[s.label, { color: p.ink }]}>{unit}</Text>
        </View>
        {methodHint && <Pressable accessibilityRole="button" accessibilityState={{ expanded: hint }}
          accessibilityLabel={hint ? 'Hide method hint' : 'Show method hint'} onPress={() => setHint(!hint)} style={s.link}>
          <Text style={[s.label, { color: p.forceText }]}>{hint ? 'Hide' : 'Hint'}</Text>
        </Pressable>}
        {skip && <Pressable accessibilityRole="button" accessibilityLabel={skipChallenge ? 'Skip challenge' : 'Skip practice'}
          onPress={skip} style={s.link}>
          <Text style={[s.label, { color: p.forceText }]}>Skip</Text>
        </Pressable>}
      </View>
      {entry.trim() && number === undefined && !/^[+−-]$/.test(entry.trim())
        ? <Body style={[s.label, { color: p.muted }]}>Enter a number only. The unit is already shown.</Body> : null}
    </View>}
  </Frame>;
}

const s = StyleSheet.create({
  entry: { gap: 6 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
  sign: { borderWidth: 1, borderRadius: 12, width: 50, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  symbol: { fontFamily: font.displaySemi, fontSize: 24 },
  field: { flex: 1, minWidth: 110, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingRight: 12 },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 9, paddingHorizontal: 12, fontFamily: font.bodySemi, fontSize: 20 },
  label: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  link: { minHeight: 48, minWidth: 44, alignItems: 'center', justifyContent: 'center' },
});
