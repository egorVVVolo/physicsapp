import { useState } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { LessonRadio } from '@/ui/LessonRadio';
import { feedback } from '@/ui/feedback';
import { MainButton, Mark } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Prompt } from '../text';
import { BenchFigures } from './BenchFigures';
import { checkExperiment, samples, type Experiment } from './workbench';

export { fluidExperiment } from './workbench';

type Props = { screen: TextScreen; name: Experiment; onNext: () => void };
type Entry = { name: Experiment; raw: string; invalid: boolean; edit: (value: string) => void };

function BenchEntry({ name, raw, invalid, edit }: Entry) {
  const { palette: p } = useTheme();
  const task = samples[name];
  if ('choices' in task) {
    return <View style={s.options} accessibilityRole="radiogroup" accessibilityLabel={task.prompt}>
      {task.choices.map(({ label, value }) => {
        const picked = raw === value;
        return <LessonRadio key={value} accessibilityLabel={label} accessibilityState={{ checked: picked }}
          onPress={() => { feedback.pick(); edit(value); }}
          style={({ pressed }) => [s.option, { backgroundColor: picked || pressed ? p.selectBg : p.page,
            borderColor: picked ? p.select : p.lineStrong }]}>
          <Text style={[s.choice, { color: picked ? p.forceText : p.ink }]}>{keepUnits(label)}</Text>
          {picked && <View style={[s.tick, { backgroundColor: p.select }]} />}
        </LessonRadio>;
      })}
    </View>;
  }
  return <View style={[s.input, { backgroundColor: p.paper, borderColor: invalid ? p.bad : p.lineStrong }]}>
    <TextInput value={raw} onChangeText={edit} accessibilityLabel={task.field} aria-invalid={invalid}
      maxLength={18} autoComplete="off" autoCorrect={false} inputMode="decimal" returnKeyType="done"
      style={[s.field, { color: p.ink }]} />
    <Text aria-hidden style={[s.unit, { color: p.muted }]}>{task.unit}</Text>
  </View>;
}

/** Each original reading page now starts with an independent bench decision.
 * Hints, sketch and worked answer are local; no new practice-bank attempt. */
export function FluidWorkbench({ name, screen, onNext }: Props) {
  const { palette: p } = useTheme();
  const task = samples[name];
  const [raw, setRaw] = useState('');
  const [checked, setChecked] = useState<string>();
  const [reveal, setReveal] = useState(false);
  const [checks, setChecks] = useState(0);
  const verdict = checked === undefined ? undefined : checkExperiment(name, checked);
  const solved = reveal || verdict?.status === 'right';
  const canReveal = verdict?.status === 'retry';
  const invalid = verdict?.status === 'invalid' && checked === raw;

  function check() {
    Keyboard.dismiss();
    const result = checkExperiment(name, raw);
    if (result.status === 'right') feedback.right();
    if (result.status === 'retry') feedback.wrong();
    setChecked(raw);
    setChecks(n => n + 1);
  }

  return <Frame key={solved ? 'worked' : 'try'} center stillContent follow={solved ? undefined : checks || undefined}
    footer={solved ? <MainButton label="Continue" onPress={onNext} /> :
      <MainButton label={canReveal ? 'Check again' : 'Check'} disabled={!raw.trim() || checked === raw} onPress={check} />}>
    {solved ? <View accessible accessibilityRole="header" accessibilityLiveRegion="polite"
      accessibilityLabel={`${reveal ? 'Worked answer' : 'Correct'}: ${task.result}`} style={s.result}>
      {!reveal && <Mark kind="ok" size={23} color={p.okText} />}
      <View style={{ flex: 1 }}><Prompt>{task.result}</Prompt></View>
    </View> : <Prompt>{task.prompt}</Prompt>}
    <BenchFigures name={name} raw={raw} solved={solved} />
    {solved ? <>
      <Body>{keepUnits(task.working)}</Body>
      {screen.body.map((paragraph, i) => <Body key={i}>{keepUnits(paragraph)}</Body>)}
    </> : <>
      <Body>{keepUnits(task.observation)}</Body>
      {'guide' in task && <Body style={[s.guide, { color: p.muted }]}>{keepUnits(task.guide)}</Body>}
      <View style={s.attempt}>
        <BenchEntry name={name} raw={raw} invalid={invalid} edit={setRaw} />
        {verdict && checked === raw && (canReveal || invalid) && <Body accessibilityLiveRegion="polite"
          style={[s.guide, { color: invalid ? p.badText : p.ink }]}>{keepUnits(verdict.message)}</Body>}
        {canReveal && <Pressable accessibilityRole="button" onPress={() => { Keyboard.dismiss(); feedback.reveal(); setReveal(true); }}
          style={({ pressed }) => [s.show, { opacity: pressed ? 0.65 : 1 }]}>
          <Text style={[s.choice, { color: p.forceText }]}>Show working</Text>
        </Pressable>}
      </View>
    </>}
  </Frame>;
}

const s = StyleSheet.create({
  result: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  attempt: { gap: 10 },
  guide: { fontSize: 17, lineHeight: 23 },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  option: { flexGrow: 1, flexBasis: 'auto', minHeight: 50, borderRadius: radius.m, borderWidth: 1.5,
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 9 },
  choice: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  tick: { position: 'absolute', bottom: 3, width: 18, height: 3, borderRadius: 2 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1.5, borderRadius: radius.m, paddingHorizontal: 14 },
  field: { minHeight: 52, flex: 1, minWidth: 0, fontFamily: font.bodySemi, fontSize: 21, paddingVertical: 8 },
  unit: { fontFamily: font.bodySemi, fontSize: 18 },
  show: { minHeight: touch, alignSelf: 'center', paddingHorizontal: 12, justifyContent: 'center' },
});
