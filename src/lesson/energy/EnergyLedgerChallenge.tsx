import type { ResultStatus } from '@/ui/verdict-copy';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ChallengeScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { loads, pairs, solveLoad, solvePair, type Load, type Pair } from '@/physics/energy-ledger';
import { sig } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { MainButton, Mark } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Prompt } from '../text';
import { CrateLedgerFigure } from './CrateLedgerFigure';
import { DriveRaceFigure } from './DriveRaceFigure';
import { energyExit } from './energy-exit';
import {
  applyEnergy, assessEnergy, energyResult, entryLimit, isPair, parseEnergyDraft, readPercent, writeEnergyDraft,
  type EnergyAction, type EnergyDraft,
} from './energy-draft';

type Send = (action: EnergyAction) => void;
type Page = { d: EnergyDraft; send: Send; finish: () => void };
type Stage = EnergyDraft['scene'];

function Link({ label, press }: { label: string; press: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable onPress={press} accessibilityRole="button"
    style={({ pressed }) => [s.link, { opacity: pressed ? .7 : 1 }]}>
    <Text style={[s.linkText, { color: p.muted }]}>{label}</Text>
  </Pressable>;
}

// Check and Finish can occupy the same spot after the answer. Do not let a
// buffered second tap dismiss the comparison before the pupil sees it.
function Actions({ label, press, skip, disabled = false, guard = false, resultStatus }: {
  resultStatus?: ResultStatus;
  label: string; press: () => void; skip?: () => void; disabled?: boolean; guard?: boolean;
}) {
  const [locked, setLocked] = useState(guard);
  useEffect(() => {
    if (!locked) return;
    const timer = setTimeout(() => setLocked(false), 250);
    return () => clearTimeout(timer);
  }, [locked]);
  return <View style={s.actions}>
    {skip && <Link label="Finish lesson" press={skip} />}
    <View style={s.primary}>
      <MainButton resultStatus={resultStatus} label={label} onPress={press} disabled={disabled || locked} keepToneWhenDisabled={locked} />
    </View>
  </View>;
}

function Choice<T extends string>({ name, options, value, choose }: {
  name: string; options: { id: T; label: string }[]; value: T | null; choose: (v: T) => void;
}) {
  const { palette: p } = useTheme();
  return <View style={s.options} accessibilityRole="radiogroup" accessibilityLabel={name}>
    {options.map(({ id, label }) => {
      const selected = id === value;
      return <LessonRadio key={id} accessibilityLabel={name + ': ' + label} accessibilityState={{ checked: selected }}
        onPress={() => { if (!selected) choose(id); }}
        style={({ pressed }) => [s.option, { backgroundColor: pressed || selected ? p.selectBg : p.page,
          borderColor: selected ? p.select : p.faint }]}>
        <Text style={[s.choice, { color: selected ? p.forceText : p.ink }]}>{label}</Text>
        {selected && <View style={[s.indicator, { backgroundColor: p.select }]} />}
      </LessonRadio>;
    })}
  </View>;
}

function PercentField({ name, lane, text, invalid, edit }: {
  name: string; lane?: 'A' | 'B'; text: string; invalid: boolean; edit: (text: string) => void;
}) {
  const { palette: p } = useTheme();
  return <View style={[s.field, { backgroundColor: p.paper, borderColor: invalid ? p.bad : p.faint }]}>
    {lane && <Text aria-hidden style={[s.lane, { color: p.ink }]}>{lane}</Text>}
    <TextInput value={text} onChangeText={edit} maxLength={entryLimit} inputMode="decimal" returnKeyType="done"
      accessibilityLabel={name + ' efficiency in percent'} aria-invalid={invalid} autoComplete="off" autoCorrect={false}
      style={[s.input, { color: p.ink }]} />
    {!/[a-zA-Z%]/.test(text) && <Text aria-hidden style={[s.unit, { color: p.muted }]}>%</Text>}
  </View>;
}

function correction(d: EnergyDraft, screen: ChallengeScreen) {
  const lift = d.scene === 'lift';
  switch (assessEnergy(d)) {
    case 'format-a': return isPair(d.scene) ? 'A: enter a percentage, not a unit of energy or power.' : 'Enter a number in percent, without J or W.';
    case 'format-b': return 'B: enter a number in percent, without J or W.';
    case 'range': return 'The useful share must lie between 0% and 100%.';
    case 'fraction': return 'A fraction and a percentage use different scales.';
    case 'support': return lift ? 'That includes the tray. What is the useful load?' : 'Does the carrier itself count as cargo?';
    case 'heat': return 'That still includes heating. Is heating useful?';
    case 'other': return 'That share went elsewhere. What did the load gain?';
    case 'one-share': return 'That matches one other transfer. What is useful?';
    case 'labels': return 'Match each power and time to the same letter.';
    case 'units': return 'Watts are joules per second. How long is each run?';
    case 'interval': return 'Check the output per second and the full run separately.';
    default: return lift ? screen.hint : 'Account for every transfer. Which one speeds up the parcel?';
  }
}

function Response({ kind, text }: { kind: 'ok' | 'bad' | 'shown' | 'format'; text: string }) {
  const { palette: p } = useTheme();
  return <View style={s.response} accessibilityLiveRegion="polite">
    {(kind === 'ok' || kind === 'bad') && <View style={s.mark} aria-hidden>
      <Mark kind={kind} size={19} color={kind === 'ok' ? p.okText : p.badText} />
    </View>}
    <Body style={[s.message, { color: kind === 'format' ? p.badText : p.ink }]}>{keepUnits(text)}</Body>
  </View>;
}

const task: Record<Stage, string> = {
  lift: 'The lift begins and ends at rest. The tray goes up too, but the job is to raise the **crate alone**. Account for all the input.',
  carrier: 'A carrier accelerates on level ground. Count only the **parcel’s gain in kinetic energy** as useful. The meter shows all transfers.',
  drives: 'The drives use the same electrical energy. They start together and each runs at its own constant useful power. Which one delivers energy faster?',
  pumps: 'Two pumps start together. They use equal electrical energy, each at a constant useful power. Will the more powerful pump be more efficient?',
};

function Entry({ d, send, finish, screen }: Page & { screen: ChallengeScreen }) {
  const { palette: p } = useTheme();
  const { scene, view, a, b, faster } = d;
  const pair = isPair(scene);
  const ready = !!a.trim() && (!pair || (!!b.trim() && !!faster));
  const invalid = view === 'format' ? assessEnergy(d) : null;
  const retry = view === 'miss';
  return <Frame follow={retry || invalid ? 1 : undefined}
    footer={<Actions label="Check" resultStatus={retry ? 'incorrect' : invalid ? 'invalid' : undefined} press={() => send('check')} skip={finish} disabled={!ready || view !== 'entry'} />}>
    {scene === 'lift' && <Prompt>Optional: the cargo lift</Prompt>}
    {pair ? <DriveRaceFigure scene={scene} {...pairs[scene]} moment="givens" /> :
      <CrateLedgerFigure scene={scene} {...loads[scene]} />}
    {retry || invalid ? <View key="cue" style={s.correction}>
      <Response kind={retry ? 'bad' : 'format'} text={(retry ? '**Try again.** ' : '') + correction(d, screen)} />
      {retry && <Link label="Show answer" press={() => send('show')} />}
    </View> : <Body key="prompt" style={s.prose}>{task[scene]}</Body>}
    {pair && <View style={s.rate}>
      <Body style={s.rateLabel}>Higher useful power?</Body>
      <View style={s.rateChoice}>
        <Choice name="Higher useful power" options={[{ id: 'A', label: 'A' }, { id: 'B', label: 'B' }]}
          value={faster} choose={faster => send({ faster })} />
      </View>
    </View>}
    <View style={s.answers}>
      <Text style={[s.label, { color: p.ink }]}>Efficiency</Text>
      <View style={[s.fields, pair && s.pair]}>
        <PercentField lane={pair ? 'A' : undefined} name={pair ? 'A' : scene === 'lift' ? 'Lift' : 'Carrier'}
          text={a} invalid={invalid === 'format-a'} edit={a => send({ a })} />
        {pair && <PercentField lane="B" name="B" text={b} invalid={invalid === 'format-b'} edit={b => send({ b })} />}
      </View>
    </View>
  </Frame>;
}

const moments: { id: EnergyDraft['moment']; label: string }[] = [
  { id: 'first-stop', label: 'First stop' }, { id: 'level', label: 'Equal output' }, { id: 'finish', label: 'Finish' },
];

function reviewText(d: EnergyDraft) {
  const { scene, moment } = d;
  const tolerance = (near: boolean) => near && energyResult(d) !== 'revealed' ? 'Within 0.001 percentage points. ' : '';
  if (!isPair(scene)) {
    const { percent } = solveLoad(loads[scene]);
    const [cargo, support] = scene === 'lift' ? ['crate', 'tray'] : ['parcel', 'carrier'];
    return tolerance(readPercent(d.a) !== percent) + `For every 100 J supplied, the ${cargo} gains **${percent} J**. Moving the ${support} accounts for part of the rest.`;
  }
  const { a, b, faster, moreEfficient } = solvePair(pairs[scene]);
  if (moment === 'first-stop') return faster + ' stops first. Follow its strip as the clock advances: no more useful energy is added.';
  if (moment === 'level') return 'Both have delivered the same number of joules. Only ' + moreEfficient + ' is still running, so its total will overtake the other.';
  return tolerance(readPercent(d.a) !== a.percent || readPercent(d.b) !== b.percent)
    + `**A: ${a.percent}%. B: ${b.percent}%.** ${faster} delivers more per second while running. ${moreEfficient} delivers more from the same input.`;
}

function Review({ d, send, finish }: Page) {
  const { scene, moment } = d;
  const pair = isPair(scene);
  const result = energyResult(d);
  const shown = result === 'revealed';
  const extra = result !== 'independent' && (scene === 'lift' || scene === 'drives');
  const lead = shown ? '**Answer shown.** ' : result === 'assisted' ? '**Correct on retry.** ' : '**Correct.** ';
  return <Frame footer={<Actions guard resultStatus={shown ? 'shown' : 'correct'} label={pair ? 'Finish lesson' : 'Compare drives'}
    press={pair ? finish : () => send('compare')} skip={pair ? undefined : finish} />}>
    {pair ? <DriveRaceFigure scene={scene} {...pairs[scene]} moment={moment} /> :
      <CrateLedgerFigure scene={scene} {...loads[scene]} usefulJ={solveLoad(loads[scene]).usefulJ} />}
    {pair && <Choice name="Inspect output" options={moments} value={moment} choose={moment => send({ moment })} />}
    <Response kind={shown ? 'shown' : 'ok'} text={lead + reviewText(d)} />
    <View style={s.links}>
      <Link label="Why?" press={() => send('explain')} />
      {extra && <Link label={pair ? 'Try the pumps' : 'Try the carrier'} press={() => send('extra')} />}
    </View>
  </Frame>;
}

function loadWorking(scene: Load) {
  const { inputJ, supportJ, dissipatedJ } = loads[scene];
  const { usefulJ, percent, includingSupport } = solveLoad(loads[scene]);
  const support = scene === 'lift' ? 'tray' : 'carrier';
  const load = scene === 'lift' ? 'crate' : 'parcel';
  return <>
    <Prompt>Where did each joule go?</Prompt>
    <Body>{keepUnits(`${sig(inputJ / 1000)} kJ is ${inputJ} J. Set aside ${supportJ} J for the ${support} and ${dissipatedJ} J for heating.`)}</Body>
    <View style={s.working}>
      <Body>{`The ${load} gains the rest:`}</Body>
      <MathDisplay compact expression={[[`${inputJ} − ${supportJ} − ${dissipatedJ}`], [`= ${usefulJ} J`]]}
        spoken={`${inputJ} minus ${supportJ} minus ${dissipatedJ} equals ${usefulJ} joules.`} />
    </View>
    <View style={s.working}>
      <Body>Only that gain is useful.</Body>
      <MathDisplay compact expression={[[variable('η'), '=', fraction(String(usefulJ), String(inputJ))], [`= ${sig(percent / 100)} = ${percent}%`]]}
        spoken={`Efficiency is ${usefulJ} divided by ${inputJ}, or ${percent} percent.`} />
    </View>
    <Body>{`If moving the ${support} counted too, the same machine would score **${includingSupport}%**. Efficiency depends on which output you need.`}</Body>
  </>;
}

function pairWorking(scene: Pair) {
  const run = pairs[scene];
  const solved = solvePair(run);
  const shorter = scene === 'drives' ? solvePair({ ...run, b: { ...run.b, seconds: 7 } }) : null;
  return <>
    <Prompt>Faster or more efficient?</Prompt>
    <Body>{keepUnits(`A watt is one joule per second. Multiply by each run’s own time, then compare the useful energy with its ${run.inputJ} J input.`)}</Body>
    {(['a','b'] as const).map(key => {
      const { usefulW, seconds } = run[key];
      const { usefulJ, percent } = solved[key];
      const id = key.toUpperCase();
      return <View key={key} style={s.working}>
        <Body>{keepUnits(`**${id}:** ${usefulW} W for ${sig(seconds)} s gives ${usefulJ} J.`)}</Body>
        <MathDisplay compact expression={[[variable('η', id), '=', fraction(String(usefulJ), String(run.inputJ))], [`= ${percent}%`]]}
          spoken={`${id} efficiency is ${usefulJ} divided by ${run.inputJ}, or ${percent} percent.`} />
      </View>;
    })}
    <Body>{keepUnits(`You can also compare powers over the **same interval**. Average input power is ${run.inputJ} J divided by that run’s time.`)}</Body>
    {(['a','b'] as const).map(key => {
      const id = key.toUpperCase();
      const { percent, inputW } = solved[key];
      // Pump A: keep the exact third rather than grading or explaining with 333 W.
      const input = inputW === Math.floor(inputW) + 1 / 3 ? Math.floor(inputW) + '⅓' : String(inputW);
      return <View key={'power-' + key} style={s.working}>
        <Body>{keepUnits(`**${id}:** ${input} W in, ${run[key].usefulW} W useful.`)}</Body>
        <MathDisplay compact expression={[[variable('η', id), '=', fraction(String(run[key].usefulW), input)], [`= ${percent}%`]]}
          spoken={`${id} useful power over average input power also gives ${percent} percent.`} />
      </View>;
    })}
    {shorter && <Body>{keepUnits(`If B ran for 7.00 s on the same input, it would still run longer but deliver only ${shorter.b.usefulJ} J. At ${shorter.b.percent}%, it would lose to A.`)}</Body>}
  </>;
}

export function EnergyLedgerChallenge({ screen, saved, onDraft, onNext }: {
  screen: ChallengeScreen; saved?: string; onDraft: (value: string) => void; onNext: () => void;
}) {
  const [d, setDraft] = useState(() => parseEnergyDraft(saved));
  const latest = useRef(d);
  const [exit] = useState(energyExit);
  useEffect(() => () => exit.cancel(), [exit]);

  function finish() {
    exit.finish(onNext);
  }

  function send(action: EnergyAction) {
    if (exit.pending) return;
    const next = applyEnergy(latest.current, action);
    if (next === latest.current) return;
    latest.current = next;
    setDraft(next);
    onDraft(writeEnergyDraft(next));
    if (action === 'check') {
      if (next.view === 'review') feedback.right();
      if (next.view === 'miss') feedback.wrong();
    } else if (action === 'show' || action === 'explain') feedback.reveal();
    else if (typeof action === 'object' && ('faster' in action || 'moment' in action)) feedback.pick();
  }

  if (d.view === 'why') return <Frame footer={<Actions guard label="Back to answer" press={() => send('back')} skip={finish} />}>
    {isPair(d.scene) ? pairWorking(d.scene) : loadWorking(d.scene)}
  </Frame>;
  if (d.view === 'review') return <Review d={d} send={send} finish={finish} />;
  return <Entry key={d.scene} d={d} send={send} finish={finish} screen={screen} />;
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' },
  primary: { flex: 1, minWidth: 130 },
  link: { minHeight: touch, minWidth: touch, justifyContent: 'center', maxWidth: '100%' },
  linkText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, textDecorationLine: 'underline' },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  // Give “Equal output” the space a short label like “Finish” doesn't need.
  // At larger text settings the controls can form a second row.
  option: { flexGrow: 1, minHeight: touch, minWidth: 48, borderWidth: 1, borderRadius: radius.s, alignItems: 'center',
    justifyContent: 'center', paddingHorizontal: 3, paddingVertical: 6 },
  choice: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 21, textAlign: 'center' },
  indicator: { height: 3, width: 18, borderRadius: 2, position: 'absolute', bottom: 3 },
  prose: { fontSize: 18, lineHeight: 25 },
  rate: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  rateLabel: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22, flexGrow: 1, flexBasis: 136 },
  rateChoice: { flexGrow: 1, flexBasis: 108 },
  answers: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  fields: { flexDirection: 'row', flexWrap: 'wrap', flexGrow: 1, flexBasis: 110, gap: 8 },
  pair: { flexBasis: 185 },
  field: { flexGrow: 1, flexBasis: 82, minHeight: touch, paddingHorizontal: 7, flexDirection: 'row',
    alignItems: 'center', borderRadius: radius.s, borderWidth: 1 },
  lane: { fontFamily: font.bodySemi, fontSize: 16, paddingRight: 4 },
  input: { flex: 1, minWidth: touch, minHeight: touch, fontFamily: font.bodySemi, fontSize: 18, textAlign: 'center' },
  unit: { fontFamily: font.bodyMedium, fontSize: 17, paddingLeft: 2 },
  label: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 24 },
  correction: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  response: { flexShrink: 1, flexGrow: 1, width: '100%', flexDirection: 'row', gap: 6 },
  mark: { marginTop: 1 },
  message: { flex: 1, fontSize: 17, lineHeight: 23 },
  links: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 },
  working: { gap: 6 },
});
