import { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { keepUnits } from '@/content/units';
import { clockRig, lightGateWindow } from '@/physics/drop-clock-window';
import { checkMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

const card = lightGateWindow(clockRig, 0.122);
const height = clockRig.height.toFixed(2);
const length = (card.length * 100).toFixed(1);
const time = card.blocked.toFixed(3);
const solution = `The timer starts as the bottom edge reaches the beam and stops as the top edge clears it. The card moves one full length: ${length} cm = ${card.length} m. Mean speed = ${card.length} m ÷ ${time} s = ${card.meanSpeed.toFixed(1)} m/s. This is an average over the short crossing, not the speed at first contact.`;

function judge(entry: string) {
  const match = entry.trim().replace(',', '.').match(/^([+]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.*)$/i);
  if (!match || !Number.isFinite(Number(match[1]))) return { error: 'Enter one non-negative speed.' };
  const quantity = match[2] ? entry : entry + ' m/s';
  const matches = (value: number) => checkMeasurement(quantity, { value, unit: 'm/s', tolerance: 0.001 });
  if (!matches(Number(match[1]))) return { error: 'Use m/s or enter just the number.' };
  const correct = matches(card.meanSpeed);
  const text = correct ? 'The timer covers one card length, not the fall from release.'
    : matches(clockRig.height / card.blocked) ? `The card falls ${height} m before the timer starts. What distance does it cover during the pulse?`
    : matches(100 * card.meanSpeed) ? 'The card length is in centimetres. Convert it to metres first.'
    : matches(card.entrySpeed) ? 'That is the speed as the card first breaks the beam. It speeds up while crossing.'
    : 'Track the lower edge from Start to Stop. How far does it move?';
  return { correct, text: keepUnits(text) };
}

function GateExposures({ checked }: { checked: boolean }) {
  const { palette: p, dark } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  return <View style={[styles.diagram, { backgroundColor: p.paper }]} accessible accessibilityRole="image"
    accessibilityLabel={`Start: lower edge reaches the beam. Stop: upper edge clears it. Vertical card length ${length} cm. Beam blocked for ${time} s.`
      + (checked ? ` The lower edge travels ${length} cm during that pulse.` : '')}>
    <Svg viewBox="0 0 312 144" width="100%" height="100%" aria-hidden>
      <SvgText x={106} y={21} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>Start</SvgText>
      <SvgText x={227} y={21} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>Stop</SvgText>
      <Line x1={161} x2={161} y1={10} y2={111} stroke={p.lineStrong} strokeWidth={1} strokeDasharray="3 4" />
      <Path d="M78 30h-8m4 0v41m-4 0h8" stroke={p.ink} strokeWidth={1.5} fill="none" />
      <SvgText x={67} y={56} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>{length + ' cm'}</SvgText>
      {[106, 227].map((x, i) => <Rect key={x} x={x - 17} y={30 + i * 41} width={34} height={41}
        fill={blue.fill} stroke={blue.edge} strokeWidth={2} rx={2} />)}
      <Path d="M14 71H145M177 71H298" stroke={teal.edge} strokeWidth={2.5} fill="none" />
      {[14, 145, 177, 298].map(x => <Rect key={x} x={x - 4} y={63} width={8} height={16} rx={2} fill={p.ink} />)}
      {checked ? <>
        <Circle cx={106} cy={71} r={4} fill={p.ink} />
        <Circle cx={227} cy={112} r={4} fill={p.ink} />
        <Path d="M258 71v41m-5-6 5 6 5-6" fill="none" stroke={p.ink} strokeWidth={2} strokeLinecap="round" />
        <Path d="M232 112h20" fill="none" stroke={p.muted} strokeWidth={1.2} strokeDasharray="3 3" />
      </> : <Path d="M267 34v26m-6-6 6 6 6-6" fill="none" stroke={p.ink} strokeWidth={2.25} strokeLinecap="round" />}
      <SvgText x={156} y={135} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17} fill={teal.edge}>
        {'Beam blocked: ' + time + ' s'}
      </SvgText>
    </Svg>
  </View>;
}

/** Same release height, different trigger. This optional transfer never writes to the lesson record. */
export function LightGateTrial({ onNext }: { onNext: () => void }) {
  const { palette: p } = useTheme();
  const [entry, setEntry] = useState('');
  const [result, setResult] = useState<ReturnType<typeof judge>>();
  const checked = result?.correct !== undefined ? result : undefined;
  const hasUnit = /[a-z/²⁻¹]/i.test(entry.trim().replace(/e[+-]?\d+$/i, ''));
  function check() {
    Keyboard.dismiss();
    const next = judge(entry);
    if (!next.error) {
      if (next.correct) feedback.right(); else feedback.wrong();
    }
    setResult(next);
  }
  return <Frame key={checked ? 'feedback' : 'question'}
    footer={<MainButton label="Check speed" onPress={check} disabled={!entry.trim()} />}
    answerFooter={checked ? <VerdictFooter stage="settled" previewWhy={false}
      verdict={{ tone: checked.correct ? 'ok' : 'bad', title: checked.correct ? 'Correct' : 'Not quite', text: checked.text, why: keepUnits(solution) }}
      button={checked.correct ? { label: 'Continue', onPress: onNext } : { label: 'Try again', onPress: () => setResult(undefined) }} /> : null}>
    {!checked && <View style={styles.stack}>
      <Title>Beam timer</Title>
      <Body style={styles.copy}>{keepUnits(`A card starts at rest, its lower edge ${height} m above the beam. Find its mean speed while blocking the beam.`)}</Body>
    </View>}
    <GateExposures checked={!!checked} />
    <View style={styles.stack}>
      {result?.error && <Body style={[styles.copy, { color: p.badText }]} accessibilityLiveRegion="polite">{result.error}</Body>}
      <View style={[styles.entry, { backgroundColor: p.paper, borderColor: p.lineStrong }]}>
        <TextInput value={entry} onChangeText={value => { setEntry(value); setResult(undefined); }}
          onSubmitEditing={() => { if (entry.trim()) check(); }} returnKeyType="done" editable={!checked}
          accessibilityLabel="Mean speed while the beam is blocked" inputMode="decimal" placeholder="Mean speed"
          placeholderTextColor={p.muted} style={[styles.field, { color: p.ink }]} />
        {!hasUnit && <Text style={[styles.unit, { color: p.ink }]}>m/s</Text>}
      </View>
      {!checked && <ToolButton label="Skip challenge" onPress={onNext} />}
    </View>
  </Frame>;
}

const styles = StyleSheet.create({
  stack: { gap: 7 }, copy: { fontSize: 17, lineHeight: 24 },
  diagram: { width: '100%', aspectRatio: 312 / 144, maxHeight: 210, borderRadius: radius.m, overflow: 'hidden' },
  entry: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: radius.m, paddingRight: 14 },
  field: { flex: 1, minWidth: 0, minHeight: 48, padding: 10, fontFamily: font.body, fontSize: 19 },
  unit: { fontFamily: font.bodySemi, fontSize: 18 },
});
