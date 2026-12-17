import { useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ResponseScreen } from '@/content/types';
import { gradeVectorReadings, readVectorDraft, usedWestReference, vectorReading } from '@/session/vector-measurement';
import { gradeProjectileReadings, projectileReading, readProjectileDraft, trayFeedback } from '@/session/projectile-measurement';
import { gradeWorkoutReadings, readWorkoutDraft, workoutReading } from '@/session/workout-measurement';
import { trayTransfer } from '@/physics/projectile-lesson';
import { RouteScaleProbe } from './RouteScaleProbe';
import { TraySpeedProbe } from './TraySpeedProbe';
import { TraySideView } from './TraySideView';
import { WorkoutVelocityGraph } from './WorkoutFigures';
import { WorkoutCartReplay } from './WorkoutCartReplay';
import { LessonCalculator } from './LessonCalculator';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';

type Draft = readonly [string, string];
type Grade = readonly [boolean, boolean];
type Field = { label: string; unit: 'm' | 's' | '°'; read: (value: string) => number | undefined };
export type PairedReviewProps = { draft: Draft; grade: Grade; why: string; onNext: () => void };
type Setup = {
  title: string;
  entryNote: string;
  figurePrompt?: string;
  fields: readonly [Field, Field];
  decode: (saved?: string) => Draft;
  encode: (draft: Draft) => string;
  grade: (draft: Draft) => Grade;
  specificFeedback?: (draft: Draft, grade: Grade) => string | undefined;
  feedback: readonly [method: string, firstOnly: string, secondOnly: string];
  Diagram?: typeof WorkoutVelocityGraph;
  ExtraExplanation?: ComponentType;
  CheckedView?: ComponentType<PairedReviewProps>;
};
type Props = {
  screen: ResponseScreen;
  saved?: string;
  restored?: [number, number];
  onDraft: (value: string) => void;
  onGrade: (marks: number) => void;
  onNext: () => void;
};

const scaledRoute: Setup = {
  title: 'Draw and measure',
  ExtraExplanation: RouteScaleProbe,
  feedback: ["Join start to finish. Read the angle anticlockwise from east.", "Length is right. Measure anticlockwise from east.", "Angle is right. Measure directly from start to finish."],
  entryNote: 'Enter the two measurements from your drawing.',
  fields: [
    { label: 'Resultant length', unit: 'm', read: value => vectorReading(value, 'm') },
    { label: 'Angle anticlockwise from east', unit: '°', read: value => vectorReading(value, '°') },
  ],
  decode: saved => { const { magnitude, heading } = readVectorDraft(saved); return [magnitude, heading]; },
  encode: ([magnitude, heading]) => JSON.stringify({ magnitude, heading }),
  grade: ([magnitude, heading]) => { const result = gradeVectorReadings({ magnitude, heading }); return [result.magnitude, result.heading]; },
  specificFeedback: ([, heading], [, right]) => !right && usedWestReference(heading)
    ? 'That fits if you measure from west. Start at east.' : undefined,
};

const trayFlight: Setup = {
  title: 'At tray height',
  feedback: ["Subtract the two heights to find the drop. Use the same time for both directions.", "The time is right. Multiply horizontal speed by the unrounded flight time to find the distance.", "The distance is right. For time, use the drop from the bench to the tray, not to the floor."],
  figurePrompt: `Find the flight time and horizontal distance to tray height. Use g = ${trayTransfer.g.toFixed(2)} m/s² and ignore air resistance.`,
  entryNote: 'Use the unrounded time for distance. Give both answers to 3 significant figures.',
  Diagram: TraySideView,
  ExtraExplanation: TraySpeedProbe,
  fields: [
    { label: 'Time to reach tray height', unit: 's', read: value => projectileReading(value, 's') },
    { label: 'Horizontal distance at tray height', unit: 'm', read: value => projectileReading(value, 'm') },
  ],
  decode: saved => { const { time, range } = readProjectileDraft(saved); return [time, range]; },
  encode: ([time, range]) => JSON.stringify({ time, range }),
  specificFeedback: ([time, range], [timeRight, rangeRight]) => trayFeedback({ time, range }) ??
    (timeRight && rangeRight ? 'At tray height, the horizontal distance lies between the tray edges. The ball reaches the tray.' : undefined),
  grade: ([time, range]) => { const result = gradeProjectileReadings({ time, range }); return [result.time, result.range]; },
};

const cartCatch: Setup = {
  title: 'Two carts',
  feedback: ["The lines cross at equal speed. The carts meet again when the areas under the lines are equal.", "You found equal speed. Compare the areas under the velocity traces to find the next meeting.", "You found the next meeting. Equal speeds occur where the velocity lines cross."],
  figurePrompt: 'Both carts head east from the same point. When do their speeds match? When do they first meet again?',
  entryNote: 'Submit both times together.',
  fields: [
    { label: 'Time at the same speed', unit: 's', read: workoutReading },
    { label: 'Time at the same place again', unit: 's', read: workoutReading },
  ],
  decode: saved => { const { speedTime, positionTime } = readWorkoutDraft(saved); return [speedTime, positionTime]; },
  encode: ([speedTime, positionTime]) => JSON.stringify({ speedTime, positionTime }),
  grade: ([speedTime, positionTime]) => { const result = gradeWorkoutReadings({ speedTime, positionTime }); return [result.speedTime, result.positionTime]; },
  Diagram: WorkoutVelocityGraph,
  CheckedView: WorkoutCartReplay,
};

export function WorkoutCatchCheck(props: Props) {
  return <PairedMeasurementCheck {...props} setup={cartCatch} />;
}

export function ScaledVectorCheck(props: Props) {
  return <PairedMeasurementCheck {...props} setup={scaledRoute} />;
}

export function ProjectileTrayCheck(props: Props) {
  return <PairedMeasurementCheck {...props} setup={trayFlight} />;
}

function complete(setup: Setup, draft: Draft) {
  return setup.fields.every((field, i) => field.read(draft[i]) !== undefined);
}

function PairedMeasurementCheck({ screen, saved, restored, onDraft, onGrade, onNext, setup }: Props & { setup: Setup }) {
  const { palette: p } = useTheme();
  const [draft, setDraft] = useState(() => setup.decode(saved));
  const [result, setResult] = useState<Grade | null>(() => {
    if (restored?.[1] !== 2 || !complete(setup, draft)) return null;
    const split = setup.grade(draft);
    return Number(split[0]) + Number(split[1]) === restored[0] ? split : null;
  });
  const latest = useRef(draft);
  const submitted = useRef(restored !== undefined);
  const ready = complete(setup, draft);
  const marks = restored?.[0] ?? (result ? Number(result[0]) + Number(result[1]) : undefined);
  const total = restored?.[1] ?? 2;
  const full = marks === total;
  const checked = marks !== undefined;
  const specificFeedback = result ? setup.specificFeedback?.(draft, result) : undefined;
  const reason = specificFeedback ?? setup.feedback[marks === 1 && result ? (result[0] ? 1 : 2) : 0];
  const extra = result && setup.ExtraExplanation ? <setup.ExtraExplanation /> : null;
  const why = !extra && !specificFeedback && 'criterion' in screen.answer
    ? [screen.why, screen.answer.criterion].filter(Boolean).join('\n\n') : screen.why;

  function update(key: 0 | 1, value: string) {
    if (submitted.current) return;
    const next: Draft = key === 0 ? [value, latest.current[1]] : [latest.current[0], value];
    latest.current = next;
    setDraft(next);
    onDraft(setup.encode(next));
  }

  function check() {
    const current = latest.current;
    if (submitted.current || !complete(setup, current)) return;
    submitted.current = true;
    const grade = setup.grade(current);
    const marks = Number(grade[0]) + Number(grade[1]);
    if (marks === 2) feedback.right();
    else if (marks === 0) feedback.wrong();
    Keyboard.dismiss();
    onDraft(setup.encode(current));
    setResult(grade);
    onGrade(marks);
  }

  // A legacy receipt without its matching draft keeps the ordinary saved marks; never invent a replay.
  if (checked && result && setup.CheckedView) {
    return <setup.CheckedView draft={draft} grade={result} why={why} onNext={onNext}/>;
  }

  return <Frame footer={<MainButton label="Check both readings" onPress={check} disabled={!ready} />}
    answerFooter={checked ? <VerdictFooter stage="settled" explanation={extra} verdict={{
      tone: full ? 'ok' : marks ? 'neutral' : 'bad',
      status: full ? 'correct' : marks ? 'partial' : 'incorrect',
      title: full ? 'Correct' : marks ? 'Partly correct' : 'Not quite',
      text: `${marks} / ${total} ${total === 1 ? 'mark' : 'marks'}. ${reason}`, why,
    }} button={{ label: 'Continue', onPress: onNext }} /> : null}>
    <View style={styles.heading}>
      <Title>{setup.title}</Title>
      <Text style={[styles.markLabel, { color: p.muted }]} accessibilityLabel={total === 1 ? '1 mark' : total + ' marks'}>({total})</Text>
    </View>
    <Body style={styles.copy}>{setup === scaledRoute && !checked
      ? 'Use paper, a ruler and a protractor. ' + screen.prompt : setup.figurePrompt ?? screen.prompt}</Body>
    {setup.Diagram && <setup.Diagram />}
    {(!checked || result) && ([0, 1] as const).map(index => <Quantity key={index} {...setup.fields[index]}
      value={draft[index]} onChange={value => update(index, value)} checked={result?.[index]}
      sideTool={setup === trayFlight && index === 0 && !checked ? <LessonCalculator key={screen.id} /> : undefined} />)}
    {!checked && <Body style={[styles.copy, { color: p.muted }]}>{setup.entryNote}</Body>}
  </Frame>;
}

// This only describes the accepted input format. The numerical answer stays private until Check.
function formatHint(unit: Field['unit'], text: string) {
  if (unit === '°') return 'Use an angle from 0° to 360°.';
  if (/^[−-]/.test(text)) return unit === 's' ? 'Time cannot be negative.' : 'Length cannot be negative.';
  return unit === 's' ? 'Enter a number in seconds.' : 'Enter a number in metres.';
}

function Quantity({ label, unit, read, value, onChange, checked, sideTool }: Field & {
  value: string; onChange: (value: string) => void; checked: boolean | undefined; sideTool?: ReactNode;
}) {
  const { palette: p } = useTheme();
  const locked = checked !== undefined;
  const text = value.trim();
  const hint = !locked && text && read(value) === undefined ? formatHint(unit, text) : undefined;
  const suffix = text.match(/(?:[a-z]+|°)$/)?.[0];
  const includesUnit = suffix === unit || (unit === '°' && suffix === 'deg');
  const tone = hint || checked === false ? p.bad : checked ? p.ok : p.lineStrong;
  const input = <View style={[styles.inputRow, { backgroundColor: p.page, borderColor: tone }, !!sideTool && styles.sideField]}>
    <TextInput value={value} onChangeText={onChange} editable={!locked} accessibilityHint={hint} inputMode="decimal" maxLength={14}
      accessibilityLabel={label} autoCorrect={false} autoCapitalize="none" style={[styles.input, { color: p.ink }]} />
    {!includesUnit && <Text style={[styles.fieldLabel, { color: p.muted }]}>{unit}</Text>}
  </View>;
  return <View style={styles.stack}>
    <Text style={[styles.fieldLabel, { color: p.ink }]}>{label}</Text>
    {sideTool ? <View style={styles.sideTools}>{input}{sideTool}</View> : input}
    {hint && <Text accessibilityLiveRegion="polite" style={[styles.markLabel, { color: p.badText }]}>{hint}</Text>}
    {checked !== undefined && <Text style={[styles.markLabel, { color: checked ? p.okText : p.badText }]}>
      {checked ? '1 / 1 mark' : '0 / 1 mark'}
    </Text>}
  </View>;
}

const styles = StyleSheet.create({
  stack: { gap: 8 },
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  sideTools: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sideField: { flex: 1, minWidth: 0 },
  copy: { fontSize: 19, lineHeight: 26 },
  fieldLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23 },
  markLabel: { fontFamily: font.bodyMedium, fontSize: 16 },
  inputRow: { minHeight: 52, borderWidth: 1.5, borderRadius: radius.m, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 10 },
  input: { flex: 1, minWidth: 0, minHeight: 50, fontFamily: font.body, fontSize: 19, paddingVertical: 6 },
});
