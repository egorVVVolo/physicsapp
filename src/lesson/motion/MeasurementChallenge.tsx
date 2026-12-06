import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { ChallengeScreen } from '@/content/types';
import { checkMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Props = {
  screen: ChallengeScreen;
  onNext: () => void;
  value: number;
  unit: string;
  inputLabel: string;
  placeholder: string;
  allowSignedEntry?: boolean;
};

export function MeasurementChallenge({ screen, onNext, value, unit, inputLabel, placeholder, allowSignedEntry = false }: Props) {
  const { palette: p } = useTheme();
  const [entry, setEntry] = useState('');
  const [hint, setHint] = useState(false);
  const [correct, setCorrect] = useState<boolean | null>(null);
  const checked = correct !== null;
  const check = () => {
    const expected = { value, unit, tolerance: 0.001 };
    setCorrect(checkMeasurement(entry, expected) || checkMeasurement(entry + ' ' + unit, expected));
  };

  return (
    <Frame footer={<MainButton label={checked ? 'Continue' : 'Check answer'} disabled={!checked && !entry.trim()} onPress={checked ? onNext : check} />}>
      <View style={styles.challengeHeading}>
        <Title>Challenge</Title>
        <Body style={styles.examText}>{screen.prompt}</Body>
      </View>
      <View style={[styles.input, { backgroundColor: p.paper, borderColor: p.lineStrong }]}>
        <TextInput value={entry} onChangeText={setEntry} editable={!checked} accessibilityLabel={inputLabel}
          inputMode={allowSignedEntry ? "text" : "decimal"} placeholder={placeholder} placeholderTextColor={p.muted} style={[styles.inputText, { color: p.ink }]} />
        <Text style={[styles.unit, { color: p.ink }]}>{unit}</Text>
      </View>
      {checked ? <View style={[styles.result, { backgroundColor: correct ? p.okBg : p.paper }]} accessibilityLiveRegion="polite">
        <Text style={[styles.resultTitle, { color: correct ? p.okText : p.ink }]}>{correct ? 'Correct' : 'Answer: ' + value + ' ' + unit}</Text>
        <Body style={styles.examText}>{screen.solution}</Body>
      </View> : (
        <>
          {hint && <Body style={[styles.examText, { color: p.muted }]}>{screen.hint}</Body>}
          <View style={styles.actions}>
            {!hint && <ToolButton label="One hint" onPress={() => setHint(true)} />}
            <ToolButton label="Skip challenge" onPress={onNext} />
          </View>
        </>
      )}
    </Frame>
  );
}

const styles = StyleSheet.create({
  examText: { fontSize: 17, lineHeight: 24 },
  challengeHeading: { gap: 7 },
  input: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 12, paddingRight: 14 },
  inputText: { flex: 1, minHeight: 55, padding: 12, fontFamily: font.body, fontSize: 18 },
  unit: { fontFamily: font.bodySemi, fontSize: 18 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  result: { padding: 14, borderRadius: 12, gap: 6, alignItems: 'flex-start' },
  resultTitle: { fontFamily: font.bodyBold, fontSize: 20, lineHeight: 26 },
});
