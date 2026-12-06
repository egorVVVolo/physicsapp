import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ResponseScreen } from '@/content/types';
import { gradeVectorReadings, readVectorDraft, vectorReading } from '@/session/vector-measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';

type Draft = ReturnType<typeof readVectorDraft>;
type Grade = ReturnType<typeof gradeVectorReadings>;

export function ScaledVectorCheck({ screen, saved, restored, onDraft, onGrade, onNext }: {
  screen: ResponseScreen;
  saved?: string;
  restored?: [number, number];
  onDraft: (value: string) => void;
  onGrade: (marks: number) => void;
  onNext: () => void;
}) {
  const { palette: p } = useTheme();
  const [draft, setDraft] = useState(() => readVectorDraft(saved));
  const [result, setResult] = useState<Grade | null>(() => restored ? gradeVectorReadings(draft) : null);
  const latest = useRef(draft);
  const submitted = useRef(restored !== undefined);
  const ready = vectorReading(draft.magnitude, 'm') !== undefined && vectorReading(draft.heading, '°') !== undefined;
  const checked = result !== null;

  function update(key: keyof Draft, value: string) {
    if (submitted.current) return;
    const next = { ...latest.current, [key]: value };
    latest.current = next;
    setDraft(next);
    onDraft(JSON.stringify(next));
  }

  function check() {
    const current = latest.current;
    if (submitted.current || vectorReading(current.magnitude, 'm') === undefined || vectorReading(current.heading, '°') === undefined) return;
    submitted.current = true;
    const grade = gradeVectorReadings(current);
    if (grade.marks === 2) feedback.right();
    else if (grade.marks === 0) feedback.wrong();
    Keyboard.dismiss();
    onDraft(JSON.stringify(current));
    setResult(grade);
    onGrade(grade.marks);
  }

  return <Frame footer={<MainButton label={checked ? 'Continue' : 'Check both readings'} onPress={checked ? onNext : check}
    disabled={!checked && !ready} />} follow={checked ? 1 : 0}>
    <View style={styles.stack}>
      <View style={styles.heading}>
        <Title>Draw and measure</Title>
        <Text style={[styles.markLabel, { color: p.muted }]} accessibilityLabel="2 marks">(2)</Text>
      </View>
      <Body style={styles.copy}>{screen.prompt}</Body>
    </View>
    <View style={styles.stack}>
      <Quantity label="Resultant length" unit="m" value={draft.magnitude} onChange={value => update('magnitude', value)}
        checked={result?.magnitude} />
      <Quantity label="Angle anticlockwise from east" unit="°" value={draft.heading} onChange={value => update('heading', value)}
        checked={result?.heading} />
      {!checked && <Body style={[styles.copy, { color: p.muted }]}>Enter the two measurements from your drawing.</Body>}
    </View>
    {result && <View style={[styles.review, { backgroundColor: p.paper }]} accessibilityLiveRegion="polite">
      <Text style={[styles.result, { color: p.ink }]}>{(restored?.[0] ?? result.marks) + ' / 2 marks'}</Text>
      <Body style={styles.copy}>{screen.why}</Body>
      {'criterion' in screen.answer && <Body style={[styles.copy, { color: p.muted }]}>{screen.answer.criterion}</Body>}
    </View>}
  </Frame>;
}

function Quantity({ label, unit, value, onChange, checked }: {
  label: string; unit: string; value: string; onChange: (value: string) => void; checked: boolean | undefined;
}) {
  const { palette: p } = useTheme();
  const tone = checked === undefined ? p.lineStrong : checked ? p.ok : p.bad;
  return <View style={styles.stack}>
    <Text style={[styles.fieldLabel, { color: p.ink }]}>{label}</Text>
    <View style={[styles.inputRow, { backgroundColor: p.page, borderColor: tone }]}>
      <TextInput value={value} onChangeText={onChange} editable={checked === undefined} inputMode="decimal" maxLength={14}
        accessibilityLabel={label} autoCorrect={false} autoCapitalize="none" style={[styles.input, { color: p.ink }]} />
      <Text style={[styles.fieldLabel, { color: p.muted }]}>{unit}</Text>
    </View>
    {checked !== undefined && <Text style={[styles.markLabel, { color: checked ? p.okText : p.badText }]}>
      {checked ? '1 / 1 mark' : '0 / 1 mark'}
    </Text>}
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  copy: { fontSize: 17, lineHeight: 24 },
  fieldLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  markLabel: { fontFamily: font.bodyMedium, fontSize: 16 },
  inputRow: { minHeight: 52, borderWidth: 1.5, borderRadius: radius.m, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 10 },
  input: { flex: 1, minHeight: 50, fontFamily: font.body, fontSize: 19, paddingVertical: 6 },
  review: { gap: 9, padding: 14, borderRadius: radius.m },
  result: { fontFamily: font.bodyBold, fontSize: 22 },
});
