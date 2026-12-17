import { useRef, useState } from 'react';
import { Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import type { LabScreen, ResponseScreen } from '@/content/types';
import { examTangent, gradeTangentExam, practiceTangent, practiceTimes, readVelocity, tangentPosition, tangentReading } from '@/physics/position-tangent';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt, Title } from '../text';
import { GraphReadingAttempt } from './GraphReadingAttempt';
import { clampExamSlope, initialExamSlope, initialPracticeSlope, PositionTangentPlot } from './PositionTangentPlot';

const tangentCues = {
  correct: 'The tangent falls 9 m in 3 s. Its slope is the velocity at 2 s.',
  secant: 'The dashed line gives the average over 0–3 s. At 2 s use the solid tangent.',
  sign: 'The tangent falls as time increases. What sign does its slope have?',
  change: 'That is a change in position. Divide by the time between the marks.',
  height: 'Height gives position, not velocity. Use the tangent’s slope.',
  other: 'Divide the change in position by the time between the marks.',
};

export function PositionTangentPractice({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const { width, height } = useWindowDimensions();
  const small = width <= 370 && height <= 620;
  const [slope, setSlope] = useState(initialPracticeSlope);
  const [stage, setStage] = useState<'adjust' | 'hint' | 'read'>('adjust');
  function checkLine() {
    const close = Math.abs(slope - practiceTangent.slope) <= 0.75;
    if (close) feedback.right();
    else feedback.wrong();
    setStage(close ? 'read' : 'hint');
  }
  if (stage === 'read') return <GraphReadingAttempt
    prompt="Use the tangent’s two marks to find velocity at 2 s."
    inputLabel="Velocity at 2 seconds in metres per second" unit="m/s"
    checkLabel="Check velocity" nextLabel={screen.action} onNext={onNext}
    inspect={tangentReading} cues={tangentCues}
    plot={reading => <PositionTangentPlot mode="practice" slope={slope} onSlope={setSlope} worked
      secant={reading === 'secant'} />}
    working={<TangentWorking practice />} />;

  const lower = slope > practiceTangent.slope;
  const cue = stage === 'adjust' ? <View style={styles.stack}>
    <Title>{screen.title}</Title>
    <Body style={styles.reading}>{small ? 'Match slope at 2 s.' : screen.body}</Body>
  </View> : <View style={styles.stack} accessibilityLiveRegion="polite">
    <Body style={styles.detail}>{small ? (lower ? 'Turn the line down.' : 'Turn the line up.')
      : lower ? 'The curve falls more steeply at the dot. Turn the right end down.'
        : 'Your line falls too steeply at the dot. Turn the right end up.'}</Body>
    <Pressable accessibilityRole="button" onPress={() => setStage('read')}
      style={({ pressed }) => [styles.hint, small && styles.hintShort, { backgroundColor: pressed ? p.selectBg : p.page }]}>
      <Text style={[styles.label, { color: p.forceText }]}>Show me</Text>
    </Pressable>
  </View>;
  const plot = <PositionTangentPlot mode="practice" compactControls={small} slope={slope} onSlope={value => {
    setSlope(value);
    setStage('adjust');
  }} worked={false} />;
  return <Frame settleOnOpen={small}
    footer={<MainButton label="Check line" resultStatus={stage === 'hint' ? 'incorrect' : undefined} onPress={checkLine} />}>
    {small ? <View style={styles.stack}>{cue}{plot}</View> : <>{cue}{plot}</>}
  </Frame>;
}

type Draft = { slope: number; entry: string };

function readDraft(saved: string | undefined): Partial<Draft> {
  if (!saved) return {};
  try {
    const parsed: unknown = JSON.parse(saved);
    if (typeof parsed === 'object' && parsed !== null && 'slope' in parsed && 'entry' in parsed
      && typeof parsed.slope === 'number' && Number.isFinite(parsed.slope) && typeof parsed.entry === 'string') {
      return { slope: clampExamSlope(parsed.slope), entry: parsed.entry };
    }
  } catch {
    // Older responses may contain the numeric answer alone.
  }
  return readVelocity(saved) === undefined ? {} : { entry: saved };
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
  // Only a saved construction is evidence of the learner's line. A mark
  // without its optional drawing must not compare the untouched slider.
  const [initial] = useState(() => ({ ...readDraft(saved), checked: !!restored }));
  const [draft, setDraft] = useState<Draft>(() => ({
    slope: initial.slope ?? initialExamSlope, entry: initial.entry ?? '',
  }));
  const [result, setResult] = useState<[number, number] | undefined>(restored);
  const latestDraft = useRef(draft);
  const submitted = useRef(restored !== undefined);
  const outcome = gradeTangentExam(draft.slope, draft.entry);
  const checked = result !== undefined;
  const canCheck = readVelocity(draft.entry) !== undefined;
  const entered = draft.entry.trim();
  const formatHint = !canCheck && entered && !/^[+−-]$/.test(entered) ? 'Enter just the number.' : undefined;
  // A stale construction must not contradict a saved mark. Legacy number-only
  // entries can still show the estimate without claiming a particular line.
  const stale = initial.checked && initial.slope !== undefined
    && (!canCheck || result?.[1] !== 2 || result[0] !== outcome.marks);
  const referenceOnly = initial.checked && (initial.slope === undefined || stale);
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
  const estimateCredit = outcome.velocity ? 'Correct estimate. ' : '';
  const estimate = readVelocity(draft.entry);
  const full = result && result[0] === result[1];
  const observation = referenceOnly ? 'The tangent rises 16 m in 4 s, so its slope is +4 m/s.'
    : !outcome.line
    ? `${estimateCredit}At ${endTime} s: dashed ${drawnEnd} m, tangent ${solidEnd} m.`
    : estimate === examTangent.height ? 'The height is a position. Use the slope.'
    : estimate === -examTangent.slope ? 'The line rises: velocity is positive.'
    : estimate === examTangent.position(endTime) / endTime ? 'The whole run averages 3 m/s. Use the tangent.'
    : !outcome.velocity ? 'Good line. Use two points on it for the slope.'
    : 'Two points on your tangent give the gradient.';
  return (
    <Frame footer={<MainButton label="Check answer" disabled={!canCheck} onPress={check} />}
      figFirst scrollToTop={checked ? 1 : undefined}
      answerFooter={result ? <VerdictFooter verdict={{
        tone: full ? 'ok' : result[0] === 1 ? 'neutral' : 'bad',
        status: full ? 'correct' : result[0] === 1 ? 'partial' : 'incorrect',
        title: full ? 'Correct' : result[0] === 1 ? 'Partly correct' : 'Not quite',
        text: `${result[0]} / ${result[1]} ${result[1] === 1 ? 'mark' : 'marks'}. ${observation}`,
      }} explanation={<TangentWorking practice={false} />} button={{ label: 'Continue', onPress: onNext }} /> : null}>
      {!checked && (
        <View style={styles.stack}>
          <View style={styles.examHeading}>
            <Text accessibilityRole="header" style={[styles.examTitle, { color: p.ink }]}>Exam practice</Text>
            <Text accessibilityLabel="2 marks" style={[styles.label, { color: p.muted }]}>(2)</Text>
          </View>
          <Prompt>{screen.prompt}</Prompt>
        </View>
      )}
      <PositionTangentPlot mode="exam" slope={draft.slope} onSlope={slope => keepDraft({ slope })}
        worked={checked} compare={checked && !referenceOnly && !outcome.line} />
      {checked && !stale && estimate !== undefined && <Text style={[styles.label, { color: p.muted }]}>{`Your answer: ${entered} m/s`}</Text>}
      {!checked && <View style={styles.stack}>
        <Text style={[styles.label, { color: p.ink }]}>Velocity at 4 s</Text>
        <View style={[styles.answer, { borderColor: formatHint ? p.bad : p.lineStrong, backgroundColor: p.page }]}>
          <TextInput value={draft.entry} onChangeText={entry => keepDraft({ entry })}
            accessibilityLabel="Velocity at 4 seconds in metres per second" accessibilityHint={formatHint}
            autoCorrect={false} autoCapitalize="none" maxLength={14}
            keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'numeric'}
            style={[styles.input, { color: p.ink }]} />
          {!entered.endsWith('m/s') && <Text style={[styles.label, { color: p.ink }]}>m/s</Text>}
        </View>
        {formatHint && <Text accessibilityLiveRegion="polite" style={[styles.label, { color: p.badText }]}>{formatHint}</Text>}
      </View>}
    </Frame>
  );
}

function TangentWorking({ practice }: { practice: boolean }) {
  const { palette: p } = useTheme();
  const model = practice ? practiceTangent : examTangent;
  const [start, end] = practice ? practiceTimes : [2, 6];
  const first = tangentPosition(model, start);
  const last = tangentPosition(model, end);
  const difference = end - start;
  const velocity = String(model.slope).replace('-', '−');
  return (
    <View style={[styles.working, { backgroundColor: p.paper, borderColor: p.line }]} accessibilityLiveRegion="polite">
      <Body style={styles.detail}>{practice
        ? 'Use the straight tangent at 2 s. The curve’s endpoints give the average over the whole interval.'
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
  hintShort: { paddingVertical: 3 },
  answer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 9, paddingRight: 13, minHeight: 49, gap: 8 },
  input: { flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 9, paddingHorizontal: 12, fontFamily: font.bodySemi, fontSize: 19 },
  working: { borderWidth: 1, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 14, gap: 9 },
  equation: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  fraction: { flexShrink: 1, gap: 2, alignSelf: 'flex-start' },
  calculation: { fontFamily: font.bodyBold, fontSize: 21, textAlign: 'center' },
});
