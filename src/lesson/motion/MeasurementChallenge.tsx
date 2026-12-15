import { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ChallengeScreen } from '@/content/types';
import { checkMeasurement, readMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { CarriageEvidence } from './CarriageEvidence';

// These fields supply their own unit. A pasted measurement is fine, but a
// format error must not unlock an explanation or be called a physics error.
export function fixedEntry(text: string, unit: string) {
  const reading = readMeasurement(text);
  const valid = reading && (!reading.unit || checkMeasurement(text, { value: reading.value, unit, tolerance: 0 }));
  return {
    value: valid ? reading.value : undefined,
    hasUnit: !!reading?.unit,
    hint: text.trim() && !valid ? 'Enter a number in ' + unit + '.' : undefined,
  };
}

export function MeasurementInput({ entry, edit, inputLabel, placeholder, unit, allowSignedEntry, checked, field }: {
  entry: string; edit: (text: string) => void; inputLabel: string; placeholder: string;
  unit: string; allowSignedEntry?: boolean; checked?: boolean; field: ReturnType<typeof fixedEntry>;
}) {
  const { palette: p } = useTheme();
  return <View style={styles.challengeHeading}>
    <View style={[styles.input, { backgroundColor: p.paper, borderColor: field.hint ? p.bad : p.lineStrong }]}>
      <TextInput value={entry} onChangeText={edit} editable={!checked} accessibilityLabel={inputLabel}
        aria-invalid={!!field.hint} accessibilityHint={field.hint} autoCapitalize="none" autoCorrect={false}
        inputMode={allowSignedEntry ? 'text' : 'decimal'} placeholder={placeholder} placeholderTextColor={p.muted} style={[styles.inputText, { color: p.ink }]} />
      {!field.hasUnit && <Text style={[styles.unit, { color: p.ink }]}>{unit}</Text>}
    </View>
    {field.hint && <Body accessibilityLiveRegion="polite" style={[styles.examText, { color: p.badText }]}>{field.hint}</Body>}
  </View>;
}

export function CarriageChallenge({ screen, onNext, onSecond }: {
  screen: ChallengeScreen; onNext: () => void; onSecond: () => void;
}) {
  const { palette: p } = useTheme();
  const [entry, setEntry] = useState('');
  const [hint, setHint] = useState(false);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const [lastWrong, setLastWrong] = useState<number>();
  const checked = correct !== null;
  const firstMiss = correct === false && lastWrong === undefined;
  const field = fixedEntry(entry, 'm');
  const disabled = field.value === undefined || field.value === lastWrong;
  const check = () => {
    if (checked || disabled) return;
    Keyboard.dismiss();
    const right = field.value === 0;
    if (right) feedback.right(); else feedback.wrong();
    setCorrect(right);
  };
  const retry = () => {
    setLastWrong(field.value);
    setCorrect(null);
  };
  const cue = correct ? 'The ball lands on the moving mark.'
    : firstMiss ? 'Watch the ball and the floor mark. Is either one getting ahead?'
    : 'Switch to the carriage. Does the ball move sideways as it falls?';

  return (
    <Frame stillContent key={checked ? 'evidence' : 'entry'}
      footer={<MainButton label="Check answer" disabled={disabled} onPress={check} />}
      answerFooter={checked && <VerdictFooter stage={firstMiss ? 'retry' : 'settled'} previewWhy={false}
        verdict={{ tone: correct ? 'ok' : 'bad', title: correct ? 'Correct' : 'Not quite',
          text: cue, why: screen.solution }}
        button={{ label: correct ? 'Continue' : 'Try again', onPress: correct ? onNext : retry }} />}>
      {checked ? <>
        <Prompt>{correct ? 'One drop, two views' : 'Your prediction: ' + field.value + ' m'}</Prompt>
        <CarriageEvidence landed={correct} />
        {correct && <ToolButton label="Try two passes" onPress={onSecond} />}
      </> : <>
        <View style={styles.challengeHeading}>
          <Title>Challenge</Title>
          <Body style={styles.examText}>{screen.prompt}</Body>
        </View>
        <MeasurementInput entry={entry} edit={setEntry} inputLabel="Horizontal displacement relative to the carriage"
          placeholder="Enter the distance" unit="m" field={field} />
        {hint && <Body style={[styles.examText, { color: p.muted }]}>{screen.hint}</Body>}
        <View style={styles.actions}>
          {!hint && <ToolButton label="One hint" onPress={() => setHint(true)} />}
          <ToolButton label="Skip challenge" onPress={onNext} />
        </View>
      </>}
    </Frame>
  );
}

const styles = StyleSheet.create({
  examText: { fontSize: 17, lineHeight: 24 },
  challengeHeading: { gap: 7 },
  input: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 12, paddingRight: 14 },
  inputText: { flex: 1, minWidth: 0, minHeight: 55, padding: 12, fontFamily: font.body, fontSize: 18 },
  unit: { flexShrink: 1, maxWidth: '36%', fontFamily: font.bodySemi, fontSize: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
});
