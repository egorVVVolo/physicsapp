import { useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { LabScreen, ResponseScreen } from '@/content/types';
import { examTangent, gradeTangentExam, practiceTangent, readVelocity, tangentPosition } from '@/physics/position-tangent';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { clampExamSlope, initialExamSlope, initialPracticeSlope, PositionTangentPlot } from './PositionTangentPlot';

export function PositionTangentPractice({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const [slope, setSlope] = useState(initialPracticeSlope);
  const [stage, setStage] = useState<'adjust' | 'hint' | 'read' | 'worked'>('adjust');
  const lineShown = stage === 'read' || stage === 'worked';
  function checkLine() {
    const close = Math.abs(slope - practiceTangent.slope) <= 0.75;
    if (close) feedback.right();
    else feedback.wrong();
    setStage(close ? 'read' : 'hint');
  }
  const footer = stage === 'worked'
    ? { label: screen.action, onPress: onNext }
    : stage === 'read' ? { label: 'Show slope', onPress: () => setStage('worked') }
      : { label: 'Check line', onPress: checkLine };

  return (
    <Frame footer={<MainButton {...footer} />} follow={stage === 'worked' ? 3 : stage === 'read' ? 2 : stage === 'hint' ? 1 : 0}>
      <View style={styles.stack}>
        <Title>{screen.title}</Title>
        <Body style={styles.reading}>{screen.body}</Body>
      </View>
      <View style={styles.stack}>
        <PositionTangentPlot mode="practice" slope={slope} onSlope={setSlope} worked={lineShown} />
        {stage === 'adjust' && <Body style={[styles.detail, { color: p.muted }]}>Drag the round handle to turn the line.</Body>}
        {stage === 'hint' && (
          <View style={styles.stack} accessibilityLiveRegion="polite">
            <Body style={styles.detail}>Look close to the dot. Turn the line to follow the curve’s direction there.</Body>
            <Pressable accessibilityRole="button" onPress={() => setStage('read')}
              style={({ pressed }) => [styles.hint, { backgroundColor: pressed ? p.selectBg : p.page }]}>
              <Text style={[styles.label, { color: p.forceText }]}>Show me</Text>
            </Pressable>
          </View>
        )}
        {stage === 'read' && <Body style={styles.detail} accessibilityLiveRegion="polite">{
          `The line goes from ${tangentPosition(practiceTangent, 0)} m at 0 s to ${tangentPosition(practiceTangent, 3)} m at 3 s. Is that a positive or negative change?`
        }</Body>}
        {stage === 'worked' && <TangentWorking practice />}
      </View>
    </Frame>
  );
}

type Draft = { slope: number; entry: string };

function readDraft(saved: string | undefined): Draft {
  const initial = { slope: initialExamSlope, entry: '' };
  if (!saved) return initial;
  try {
    const parsed: unknown = JSON.parse(saved);
    if (typeof parsed === 'object' && parsed !== null && 'slope' in parsed && 'entry' in parsed
      && typeof parsed.slope === 'number' && Number.isFinite(parsed.slope) && typeof parsed.entry === 'string') {
      return { slope: clampExamSlope(parsed.slope), entry: parsed.entry };
    }
  } catch {
    // Older responses may contain the numeric answer alone.
  }
  return readVelocity(saved) === undefined ? initial : { ...initial, entry: saved };
}

export function PositionTangentExam({ screen, saved, restored, onDraft, onGrade, onNext }: {
  screen: ResponseScreen;
  saved?: string;
  restored?: [number, number];
  onDraft: (value: string) => void;
  onGrade: (got: number) => void;
  onNext: () => void;
}) {
  const { palette: p } = useTheme();
  const [draft, setDraft] = useState(() => readDraft(saved));
  const [result, setResult] = useState<[number, number] | undefined>(restored);
  const [working, setWorking] = useState(false);
  const latestDraft = useRef(draft);
  const submitted = useRef(restored !== undefined);
  const outcome = gradeTangentExam(draft.slope, draft.entry);
  const checked = result !== undefined;
  const canCheck = readVelocity(draft.entry) !== undefined;
  const keepDraft = (patch: Partial<Draft>) => {
    if (submitted.current) return;
    const next = { ...latestDraft.current, ...patch };
    latestDraft.current = next;
    setDraft(next);
    onDraft(JSON.stringify(next));
  };
  function check() {
    const { slope, entry } = latestDraft.current;
    if (submitted.current || readVelocity(entry) === undefined) return;
    submitted.current = true;
    const { marks } = gradeTangentExam(slope, entry);
    if (marks === 2) feedback.right();
    else if (marks === 0) feedback.wrong();
    Keyboard.dismiss();
    onDraft(JSON.stringify(latestDraft.current));
    setResult([marks, 2]);
    onGrade(marks);
  }
  const endTime = 6;
  const solidEnd = tangentPosition(examTangent, endTime);
  const drawnEnd = Number(tangentPosition(examTangent, endTime, draft.slope).toFixed(2));
  const estimateCredit = outcome.velocity ? 'Your estimate earns a mark. ' : '';
  const observation = !outcome.line
    ? `${estimateCredit}At ${endTime} s: your dashed line reaches ${drawnEnd} m, the solid tangent reaches ${solidEnd} m.`
    : !outcome.velocity ? 'Your line earns a mark. Use the change in position between two points on it.'
    : 'Two points on your tangent give the gradient.';
  const spokenObservation = outcome.line
    ? `${observation} The solid tangent passes through ${tangentPosition(examTangent, 2)} metres at 2 seconds and ${solidEnd} metres at ${endTime} seconds.`
    : `${estimateCredit}At ${endTime} seconds, your dashed line reaches ${drawnEnd} metres and the solid tangent reaches ${solidEnd} metres.`;
  return (
    <Frame footer={<MainButton label={checked ? 'Continue' : 'Check answer'} disabled={!checked && !canCheck}
      onPress={checked ? onNext : check} />} scrollToTop={checked ? 1 : undefined} follow={working ? 1 : 0}>
      {result ? (
        <View style={styles.stack} accessibilityLiveRegion="polite">
          <View style={styles.resultRow}>
            <Text accessibilityRole="header" style={[styles.result, { color: p.ink }]}>{`${result[0]} / ${result[1]} marks`}</Text>
            {draft.entry.trim().length > 0 && <Text style={[styles.label, { color: p.muted }]}>{`Your answer: ${draft.entry.trim()} m/s`}</Text>}
          </View>
          <Body style={styles.detail} accessibilityLabel={spokenObservation}>{observation}</Body>
        </View>
      ) : (
        <View style={styles.stack}>
          <View style={styles.examHeading}>
            <Text accessibilityRole="header" style={[styles.examTitle, { color: p.ink }]}>Exam practice</Text>
            <Text accessibilityLabel="2 marks" style={[styles.label, { color: p.muted }]}>(2)</Text>
          </View>
          <Body style={[styles.detail, { color: p.muted }]}>The graph shows a sled’s position during a test run.</Body>
          <Prompt>{screen.prompt}</Prompt>
        </View>
      )}
      <View style={styles.stack}>
        <PositionTangentPlot mode="exam" slope={draft.slope} onSlope={slope => keepDraft({ slope })}
          worked={checked} compare={checked && !outcome.line} />
        {!checked && <>
          <Text style={[styles.label, { color: p.ink }]}>Velocity at 4 s</Text>
          <View style={[styles.answer, { borderColor: p.lineStrong, backgroundColor: p.page }]}>
            <TextInput value={draft.entry} onChangeText={entry => keepDraft({ entry })}
              accessibilityLabel="Velocity at 4 seconds in metres per second"
              autoCorrect={false} autoCapitalize="none" maxLength={14}
              keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
              style={[styles.input, { color: p.ink }]} />
            <Text style={[styles.label, { color: p.ink }]}>m/s</Text>
          </View>
        </>}
      </View>
      {checked && (
        <View style={styles.stack}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: working }} aria-expanded={working}
            onPress={() => setWorking(open => !open)}
            style={({ pressed }) => [styles.hint, { backgroundColor: pressed ? p.selectBg : p.page }]}>
            <Text style={[styles.label, { color: p.forceText }]}>{working ? 'Hide working' : 'Show working'}</Text>
          </Pressable>
          {working && <TangentWorking practice={false} />}
        </View>
      )}
    </Frame>
  );
}

function TangentWorking({ practice }: { practice: boolean }) {
  const { palette: p } = useTheme();
  const model = practice ? practiceTangent : examTangent;
  const start = practice ? 0 : 2;
  const end = practice ? 3 : 6;
  const first = tangentPosition(model, start);
  const last = tangentPosition(model, end);
  const difference = end - start;
  const velocity = String(model.slope).replace('-', '−');
  return (
    <View style={[styles.working, { backgroundColor: p.paper, borderColor: p.line }]} accessibilityLiveRegion="polite">
      <Body style={styles.detail}>{practice
        ? 'Position falls as time increases, so the velocity is negative.'
        : `Use the points on the straight line at ${start} s and ${end} s.`}
      </Body>
      <View style={styles.equation} accessible accessibilityLabel={`Velocity equals ${last} minus ${first} metres divided by ${difference} seconds, or ${model.slope} metres per second.`}>
        <View style={styles.fraction}>
          <Text style={[styles.calculation, { color: p.ink }]}>{`(${last} − ${first}) m`}</Text>
          <View style={{ backgroundColor: p.ink, height: 1 }} />
          <Text style={[styles.calculation, { color: p.ink }]}>{`${difference} s`}</Text>
        </View>
        <Text style={[styles.calculation, { color: p.ink }]}>{`= ${velocity} m/s`}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  reading: { fontSize: 18, lineHeight: 25 },
  detail: { fontSize: 16, lineHeight: 23 },
  examHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  examTitle: { flexShrink: 1, fontFamily: font.bodyBold, fontSize: 20 },
  label: { fontFamily: font.bodySemi, fontSize: 16 },
  resultRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12, rowGap: 4 },
  result: { fontFamily: font.displaySemi, fontSize: 21 },
  hint: { alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 10, paddingVertical: 8, justifyContent: 'center', borderRadius: 8 },
  answer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 9, paddingRight: 13, minHeight: 49, gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 9, paddingHorizontal: 12, fontFamily: font.bodySemi, fontSize: 19 },
  working: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 14, gap: 9 },
  equation: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  fraction: { flexShrink: 1, gap: 2, alignSelf: 'flex-start' },
  calculation: { fontFamily: font.bodyBold, fontSize: 21, textAlign: 'center' },
});
