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
import { checkExperiment, checkMeterRadius, checkTransfer, dragMeter, samples, submittedTrial, transfers, type Experiment, type ReferenceFrame } from './workbench';

export { fluidExperiment } from './workbench';

type Props = { screen: TextScreen; name: Experiment; onNext: () => void };
type Exercise = typeof samples[Experiment] | typeof transfers[keyof typeof transfers];
type Entry = { task: Exercise; symbol?: 'r' | 'F'; raw: string; invalid: boolean; edit: (value: string) => void };

function BenchEntry({ task, symbol, raw, invalid, edit }: Entry) {
  const { palette: p } = useTheme();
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
    {symbol && <Text aria-hidden style={[s.unit, { color: p.ink }]}>{symbol} =</Text>}
    <TextInput value={raw} onChangeText={edit} accessibilityLabel={task.field} aria-invalid={invalid}
      maxLength={18} autoComplete="off" autoCorrect={false} inputMode="decimal" returnKeyType="done"
      style={[s.field, { color: p.ink }]} />
    <Text aria-hidden style={[s.unit, { color: p.muted }]}>{task.unit}</Text>
  </View>;
}

function Lens({ label, options, value, onChange }: { label: string; options: [string, string][];
  value: string; onChange: (value: string) => void }) {
  const { palette: p } = useTheme();
  return <View style={s.lenses} accessibilityRole="radiogroup" accessibilityLabel={label}>
    {options.map(([id, label]) => {
      const picked = id === value;
      return <LessonRadio key={id} accessibilityLabel={label} accessibilityState={{ checked: picked }}
        onPress={() => { if (!picked) { feedback.pick(); onChange(id); } }}
        style={({ pressed }) => [s.lens, { backgroundColor: picked || pressed ? p.selectBg : p.page,
          borderColor: picked ? p.select : p.lineStrong }]}>
        <Text style={[s.choice, { color: picked ? p.forceText : p.ink }]}>{label}</Text>
      </LessonRadio>;
    })}
  </View>;
}

const waterViews: [ReferenceFrame, string][] = [['bench', 'Bench view'], ['water', 'Water view']];
const loads: [string, string][] = [['empty', 'Before loading'], ['cargo', '60 g aboard']];
const comparisons = {
  density: { label: 'Compare wax samples', before: 'Whole bar', after: 'One third' },
  flow: { label: 'Compare dye releases', before: 'First drop', after: 'Both trails' },
};

/** Each original reading page now starts with an independent bench decision.
 * Hints, sketch and worked answer are local; no new practice-bank attempt. */
export function FluidWorkbench({ name, screen, onNext }: Props) {
  const { palette: p } = useTheme();
  const [applied, setApply] = useState(false);
  const [manual, setManual] = useState(false);
  const meter = name === 'stokes' && !applied && !manual;
  const task = applied ? transfers[name] : meter ? dragMeter : samples[name];
  const comparison = name === 'density' || name === 'flow' ? comparisons[name] : undefined;
  const explanation = name === 'density' || name === 'flow' ? [samples[name].takeaway] : screen.body;
  const [after, setAfter] = useState(true);
  const [frame, setFrame] = useState<ReferenceFrame>('bench');
  const [loaded, setLoaded] = useState(true);
  const [raw, setRaw] = useState('');
  const [checked, setChecked] = useState<string>();
  const [reveal, setReveal] = useState(false);
  const [checks, setChecks] = useState(0);
  const verify = (value: string) => applied ? checkTransfer(name, value)
    : meter ? checkMeterRadius(value) : checkExperiment(name, value);
  const verdict = checked === undefined ? undefined : verify(checked);
  const solved = reveal || verdict?.status === 'right';
  const canReveal = verdict?.status === 'retry' && checked === raw;
  const invalid = verdict?.status === 'invalid' && checked === raw;
  const run = applied && (name === 'upthrust' || name === 'stokes' || name === 'density' || name === 'flow')
    ? submittedTrial(name, raw, checked, reveal) : undefined;
  const action = meter ? 'Measure drag' : applied && name === 'upthrust' ? 'Lower the block'
    : applied && name === 'density' ? 'Cut and weigh'
    : applied && name === 'flow' ? 'Release dye'
    : applied && name === 'stokes' ? 'Tow both beads' : verdict?.status === 'retry' ? 'Check again' : 'Check';

  function check() {
    Keyboard.dismiss();
    const result = verify(raw);
    if (result.status === 'right') feedback.right();
    if (result.status === 'retry') feedback.wrong();
    setChecked(raw);
    setChecks(n => n + 1);
  }

  function resetEntry() {
    Keyboard.dismiss();
    feedback.pick();
    setRaw('');
    setChecked(undefined);
    setReveal(false);
    setChecks(0);
    setFrame('bench');
  }

  function startTransfer() {
    resetEntry();
    setApply(true);
  }

  const status = invalid ? 'invalid' : canReveal ? 'incorrect' : undefined;
  const submit = <MainButton label={action} resultStatus={status}
    disabled={!raw.trim() || checked === raw} onPress={check} />;
  const footer = solved ? <MainButton label="Continue" resultStatus={reveal ? 'shown' : 'correct'} onPress={onNext} /> : !applied ? submit :
    <View style={s.actions}>
      <View style={{ flex: 1 }}>{submit}</View>
      <Pressable accessibilityRole="button" accessibilityLabel="Skip this trial" onPress={() => { Keyboard.dismiss(); onNext(); }}
        style={({ pressed }) => [s.skip, { opacity: pressed ? 0.65 : 1 }]}>
        <Text style={[s.choice, { color: p.forceText }]}>Skip</Text>
      </Pressable>
    </View>;

  return <Frame key={`${applied ? 'fresh' : meter ? 'meter' : 'first'}-${solved ? 'worked' : 'try'}`} center stillContent
    nextPartStatus={solved ? undefined : status} follow={solved ? undefined : checks || undefined} footer={footer}>
    {solved ? <View accessible accessibilityRole="header" accessibilityLiveRegion="polite"
      accessibilityLabel={`${reveal ? 'Worked answer' : 'Correct'}: ${task.result}`} style={s.result}>
      {!reveal && <Mark kind="ok" size={23} color={p.okText} />}
      <View style={{ flex: 1 }}><Prompt>{keepUnits(task.result)}</Prompt></View>
    </View> : <Prompt>{keepUnits(task.prompt)}</Prompt>}
    <View style={s.evidence}>
      <BenchFigures name={name} trial={applied ? solved ? 'limit' : 'empty' : solved && loaded ? 'cargo' : 'empty'}
        frame={frame} applied={applied} setting={solved && applied && name === 'viscosity' ? 'match' : raw}
        run={run} solved={solved} after={after} />
      {comparison && applied && solved && <Lens label={comparison.label}
        options={[['before', comparison.before], ['after', comparison.after]]}
        value={after ? 'after' : 'before'} onChange={v => setAfter(v === 'after')} />}
      {name === 'floating' && solved && !applied && <Lens label="Inspect the box" options={loads}
        value={loaded ? 'cargo' : 'empty'} onChange={v => setLoaded(v === 'cargo')} />}
      {name === 'viscosity' && <Lens label="Choose a reference frame" options={waterViews}
        value={frame} onChange={v => setFrame(v === 'water' ? 'water' : 'bench')} />}
    </View>
    {solved ? <>
      <Body>{keepUnits(task.working)}</Body>
      {!applied && explanation.map((paragraph, i) => <Body key={i}>{keepUnits(paragraph)}</Body>)}
      {!applied && <Pressable accessibilityRole="button" onPress={startTransfer}
        style={({ pressed }) => [s.show, { opacity: pressed ? 0.65 : 1 }]}>
        <Text style={[s.choice, { color: p.forceText }]}>{transfers[name].link}</Text>
      </Pressable>}
    </> : <>
      {!run && <Body>{keepUnits(task.observation)}</Body>}
      {'guide' in task && <Body style={[s.guide, { color: p.muted }]}>{keepUnits(task.guide)}</Body>}
      <View style={s.attempt}>
        {run && verdict && <Body accessibilityLiveRegion="polite" style={s.guide}>{keepUnits(verdict.message)}</Body>}
        {name === 'stokes' && !applied ? <View style={s.meter}>
          <View style={s.meterInput}>
            <BenchEntry task={task} symbol={meter ? 'r' : 'F'} raw={raw} invalid={invalid} edit={setRaw} />
          </View>
          <Pressable accessibilityRole="button" onPress={() => { resetEntry(); setManual(!manual); }}
            style={({ pressed }) => [s.toggle, { opacity: pressed ? 0.65 : 1 }]}>
            <Text style={[s.choice, { color: p.forceText }]}>{meter ? 'By hand' : 'Use meter'}</Text>
          </Pressable>
        </View> : <BenchEntry task={task} raw={raw} invalid={invalid} edit={setRaw} />}
        {!run && verdict && checked === raw && (canReveal || invalid) && <Body accessibilityLiveRegion="polite"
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
  actions: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  skip: { minWidth: touch, minHeight: touch, justifyContent: 'center' },
  evidence: { gap: 7 },
  lenses: { flexDirection: 'row', gap: 7, alignItems: 'stretch' },
  lens: { flex: 1, minHeight: touch, padding: 5, justifyContent: 'center', borderRadius: radius.m, borderWidth: 1.5 },
  result: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  attempt: { gap: 10 },
  meter: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  meterInput: { flexBasis: 175, flexGrow: 1 },
  toggle: { minHeight: touch, paddingHorizontal: 8, justifyContent: 'center' },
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
