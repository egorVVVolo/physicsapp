import type { ResultStatus } from '@/ui/verdict-copy';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import type { ChallengeScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { fixed, signed } from '@/physics/format';
import { momentum } from '@/physics/momentum';
import {
  gateCheck, gateExample, gateObservation, gatePrediction, gateRuns, gateVelocity,
  type GateId, type GateReading,
} from '@/physics/missing-gate';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { verdictActivation } from '@/ui/verdict-activation';
import { Frame } from '../Frame';
import { fraction, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Instruction, Prompt } from '../text';
import {
  changeGate, gateEntryLimit, gateFigure, gateReason, gateResult, parseGate, reasonReady, toggleSign, writeGate,
  type GateAction, type GateDraft,
} from './gate-draft';
import { FlagTimingFigure, GatePreview, MissingPhotogateFigure } from './MissingPhotogateFigure';

type Props = { screen: ChallengeScreen; saved?: string; onDraft: (value: string) => void; onNext: () => void };
type Send = (action: GateAction) => void;
const number = (v: number) => signed(v, 2);
const mass = (m: number) => fixed(m, 2);
const unit = 'kg m s⁻¹';
const withUnit = (raw: string) => keepUnits(raw.trim().replace(/^-/, '−') + (raw.includes('m') ? '' : ' m/s'));

function Link({ label, press }: { label: string; press: () => void }) {
  const { palette: p } = useTheme();
  return <Pressable accessibilityRole="button" onPress={press}
    style={({ pressed }) => [s.link, { opacity: pressed ? 0.7 : 1 }]}>
    <Text style={[s.linkText, { color: p.ink }]}>{label}</Text>
  </Pressable>;
}

// A quick second tap on the previous step should not submit, reveal or skip the new one.
function Action({ label, press, disabled, resultStatus }: {
  resultStatus?: ResultStatus; label: string; press: () => void; disabled?: boolean }) {
  const [locked, setLocked] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setLocked(false), 240);
    return () => clearTimeout(timer);
  }, []);
  return <MainButton resultStatus={resultStatus} label={label} onPress={press} disabled={disabled || locked} keepToneWhenDisabled={locked} />;
}

function Entry({ d, send, invalid }: { d: GateDraft; send: Send; invalid: boolean }) {
  const { palette: p } = useTheme();
  const field = useRef<ComponentRef<typeof TextInput>>(null);
  const [focusRetry] = useState(() => d.attempts > 0 && verdictActivation().moveFocus);
  useEffect(() => {
    if (Platform.OS !== 'web' || !focusRetry || document.activeElement !== document.body) return;
    let frame = 0;
    const until = performance.now() + 500;
    function reach() {
      if (document.activeElement !== document.body) return;
      const input = field.current;
      if (input instanceof HTMLInputElement && !input.closest('[inert],[aria-hidden=true]')) {
        input.focus({ preventScroll: true });
        input.select();
      } else if (performance.now() < until) frame = requestAnimationFrame(reach);
    }
    frame = requestAnimationFrame(reach);
    return () => cancelAnimationFrame(frame);
  }, [focusRetry]);
  return <View style={s.group}>
    <Prompt>B’s final velocity?</Prompt>
    {invalid && <Body accessibilityLiveRegion="polite" style={[s.note, { color: p.badText }]}>
      Enter a number in m/s. Use − for left.
    </Body>}
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Change sign"
        accessibilityHint="Add or remove the minus sign." onPress={() => send({ raw: toggleSign(d.raw) })}
        style={({ pressed }) => [s.sign, { backgroundColor: pressed ? p.selectBg : p.pillBg }]}>
        <Text style={[s.symbol, { color: p.ink }]}>±</Text>
      </Pressable>
      <View style={[s.entry, { backgroundColor: p.paper, borderColor: invalid ? p.bad : p.lineStrong }]}>
        <TextInput ref={field} value={d.raw} onChangeText={raw => send({ raw })} maxLength={gateEntryLimit}
          accessibilityLabel="B’s velocity in metres per second" aria-invalid={invalid} autoComplete="off" autoCorrect={false}
          inputMode="decimal" returnKeyType="done" style={[s.field, { color: p.ink }]} />
        {!/[a-zA-Z]/.test(d.raw) && <Text aria-hidden style={[s.unit, { color: p.muted }]}>m/s</Text>}
      </View>
    </View>
  </View>;
}

type Option<T> = readonly [key: T, label: string];
function Choices<T extends string>({ name, options, value, choose }: {
  name: string; options: readonly Option<T>[]; value?: T; choose: (next: T) => void;
}) {
  const { palette: p } = useTheme();
  return <View style={s.group}>
    <Body style={s.note}>{name}</Body>
    <View style={s.row} accessibilityRole="radiogroup" accessibilityLabel={name}>
      {options.map(([id, label]) => {
        const picked = id === value;
        return <LessonRadio key={id} accessibilityState={{ checked: picked }}
          accessibilityLabel={id === 'equal' ? label : name + ': ' + label} onPress={() => choose(id)}
          style={({ pressed }) => [s.choice, { backgroundColor: picked || pressed ? p.selectBg : p.page,
            borderWidth: picked ? 2 : 1, borderColor: picked ? p.select : p.lineStrong }]}>
          <Text style={[s.choiceText, { color: picked ? p.forceText : p.ink }]}>{label}</Text>
          {picked && <View style={[s.underline, { backgroundColor: p.select }]} />}
        </LessonRadio>;
      })}
    </View>
  </View>;
}
const arrows = [['left', 'Left'], ['right', 'Right']] as const;

function Timing({ length, reading, speed }: { length: number; reading: GateReading; speed?: boolean }) {
  const measured = gateVelocity(length, reading);
  const v = speed ? fixed(Math.abs(measured), 2) : number(measured);
  const left = !speed && measured < 0;
  return <MathDisplay compact
    expression={[[...(left ? ['−'] : []), fraction(fixed(length / 1000, 3) + ' m', fixed(reading.ms / 1000, 3) + ' s')], ['= ' + v + ' m/s']]}
    spoken={`${speed ? 'Speed' : 'Velocity'}: ${length} millimetres divided by ${reading.ms} milliseconds${left ? ", moving left," : ""} gives ${v} metres per second.`} />;
}

// The three known readings predict the outcome. The fourth recording is a separate check.
function working(id: GateId) {
  const run = gateRuns[id];
  const { uA, uB, vA, vB, total } = gatePrediction(run);
  const pA = momentum(run.aKg, vA), pB = total - pA, beforeB = momentum(run.bKg, uB);
  const change = pA - momentum(run.aKg, uA);
  const { afterB } = gateObservation(id);
  return <>
    <Prompt>Read speed, then add direction</Prompt>
    <Body>One flag length passes the beam. A arrives moving right:</Body>
    <Timing length={run.flagMm} reading={run.beforeA} />
    <Body>{`A leaves at **${number(vA)} m/s**. B arrives at **${number(uB)} m/s**. Both arrows point left.`}</Body>
    {id === 'light' ? <>
      <Prompt>What must B carry?</Prompt>
      <Body>The pair feels no net external force along the track, so its total momentum stays the same.</Body>
      <Body>{`Before: ${mass(run.aKg)} × (${number(uA)}) + ${mass(run.bKg)} × (${number(uB)}) = **${number(total)} ${unit}**.`}</Body>
      <Body>{`After: A has ${mass(run.aKg)} × (${number(vA)}) = ${number(pA)} ${unit}.`}</Body>
      <Body>{`That leaves B with ${number(total)} − (${number(pA)}) = **${number(pB)} ${unit}**. More than the total? Yes, because A’s part is negative.`}</Body>
    </> : <>
      <Prompt>Track the change instead</Prompt>
      <Body>{`A’s change in momentum is ${mass(run.aKg)} × (${number(vA)} − ${number(uA)}) = **${number(change)} ${unit}**.`}</Body>
      <Body>{`The total stays constant, so B gains ${number(-change)} ${unit}. It started with ${mass(run.bKg)} × (${number(uB)}) = ${number(beforeB)} ${unit}.`}</Body>
      <Body>{`B ends with ${number(beforeB)} + (${number(-change)}) = **${number(pB)} ${unit}**.`}</Body>
    </>}
    <Prompt>Divide by B’s mass</Prompt>
    <MathDisplay compact expression={[[variable('v', 'B'), '=', fraction(number(pB), mass(run.bKg))], ['= ' + number(vB) + ' m/s']]}
      spoken={`B’s momentum ${number(pB)} divided by its mass ${mass(run.bKg)} gives ${number(vB)} metres per second.`} />
    <View style={s.group}>
      <Body>{`Check against the recording. B moves ${afterB.dir} and blocks the beam for ${afterB.ms} ms.`}</Body>
      <Timing length={run.flagMm} reading={afterB} />
    </View>
  </>;
}

function totals(id: GateId) {
  const run = gateRuns[id];
  const pred = gatePrediction(run), seen = gateObservation(id);
  const terms = (a: number, b: number, total: number) =>
    `${number(momentum(run.aKg, a))} + (${number(momentum(run.bKg, b))}) = **${number(total)}**`;
  return <>
    <Prompt>{`Video and timer: B at ${number(seen.vB)} m/s.`}</Prompt>
    <Body>{`Add the momenta in ${unit}, A first and B second.`}</Body>
    <View style={s.group}>
      <Instruction>Before contact</Instruction>
      <Body>{terms(pred.uA, pred.uB, pred.total)}</Body>
    </View>
    <View style={s.group}>
      <Instruction>After contact</Instruction>
      <Body>{terms(pred.vA, seen.vB, seen.total)}</Body>
    </View>
    <Body>The total stays the same. Neither glider keeps its own momentum.</Body>
  </>;
}

function explanation(d: GateDraft, screen: ChallengeScreen) {
  const { uA, uB, vA } = gatePrediction(gateRuns[d.run]);
  const { vB, changeA, changeB } = gateObservation(d.run);
  const choice = gateReason(d);
  if (d.run === 'trail') {
    const dt = 0.1;
    return <>
      <Prompt>{choice === 'correct' ? 'A change to the right, but still moving left' : 'Look at the change, not the motion'}</Prompt>
      <Body>{`B slows from ${number(uB)} to ${number(vB)} m/s. Its momentum changes by **${number(changeB)} ${unit}**, to the right, but it still travels left.`}</Body>
      <Prompt>Why don’t they touch again?</Prompt>
      <Body>{`A is already on the left. In ${fixed(dt, 2)} s it moves ${fixed(-vA * dt, 2)} m left. B moves just ${fixed(-vB * dt, 2)} m left.`}</Body>
      <Body>{`The gap **grows by ${fixed((vB - vA) * dt, 2)} m**. The gliders pass the same gate, A first.`}</Body>
    </>;
  }
  return <>
    <Prompt>{choice === 'correct' ? 'The arrows and sizes match.' : choice === 'strength'
      ? 'Right directions, equal pushes.' : 'Check which glider feels each push.'}</Prompt>
    <Body>{screen.solution}</Body>
    <Body>The lighter A has the larger acceleration: **F = ma**. Over the same contact time its velocity changes more.</Body>
    <Body>{`Changes in velocity: A **${number(vA - uA)} m/s**, B **${number(vB - uB)} m/s**.`}</Body>
    <Body>{`Multiply each change by its own mass. A’s momentum changes by **${number(changeA)} ${unit}**, B’s by **${number(changeB)} ${unit}**. They cancel for the pair.`}</Body>
  </>;
}

function GatePage({ d, screen, send, finish, invalid }: {
  d: GateDraft; screen: ChallengeScreen; send: Send; finish: () => void; invalid: boolean;
}) {
  const trail = d.run === 'trail';
  const skip = <Link label="Skip" press={finish} />;
  const start = <Action label="Predict" press={() => send('start')} />;
  const help = <Link label="How the gate works" press={() => send('warm')} />;
  const record = gateFigure(d);
  const figure = <MissingPhotogateFigure {...record} />;
  // With the outcome fixed at the bottom, let the film and readings flow as
  // separate phone blocks instead of forcing a tall figure under the footer.
  const { width } = useWindowDimensions();
  const reviewFigure = width <= 520 ? <MissingPhotogateFigure {...record} part="camera" /> : figure;
  const reviewReadings = width <= 520 ? <MissingPhotogateFigure {...record} part="readings" /> : null;
  switch (d.stage) {
    case 'intro': return <Frame center footer={start}>
      <Prompt>{screen.prompt}</Prompt>
      <GatePreview flagMm={gateRuns[d.run].flagMm} />
      <Body>After the collision, B’s timer reading is sealed. Predict its velocity before you open the record.</Body>
      <Instruction>Optional simulation · No marks. Use paper to track the readings.</Instruction>
      <View style={s.links}>{help}{skip}</View>
    </Frame>;
    case 'warm': return <Frame footer={<Action label="Check the timing" press={() => send('timing')} />}>
      <Prompt>When does the timer start and stop?</Prompt>
      <FlagTimingFigure {...gateExample} />
      <Body>{screen.hint}</Body>
      <View style={s.links}><Link label="Go to prediction" press={() => send('start')} />{skip}</View>
    </Frame>;
    case 'timing': return <Frame center footer={start}>
      <Prompt>One flag length passes</Prompt>
      <Body>The flag starts the timer when its leading edge blocks the light. The trailing edge stops it by clearing the beam.</Body>
      <Timing length={gateExample.flagMm} reading={gateExample.reading} speed />
      <Body>{`Video shows left. With right positive, the velocity is **${number(gateVelocity(gateExample.flagMm, gateExample.reading))} m/s**.`}</Body>
      <Body>At steady speed, divide flag length by the blocked time. The collision itself happened elsewhere on the track.</Body>
      {skip}
    </Frame>;
    // The value field is the last authored block, even after phone reflow.
    // The first pass introduces the evidence; a retry returns to the editor.
    case 'predict': return <Frame startAtEnd={d.attempts > 0} endInView={d.attempts > 0 ? 2 : undefined} footer={<Action label="Check" resultStatus={invalid ? 'invalid' : undefined} press={() => send('check')} disabled={!d.raw.trim()} />}>
      {trail && <Prompt>A second run</Prompt>}
      <Body style={s.note}>A starts to the left of B. They meet and separate on a smooth, level track. Take right as positive.</Body>
      <Body style={s.note}>Each arrow gives the direction seen on camera. Each time is one flag crossing at steady speed. The masses include the flags.</Body>
      <View style={s.links}>{help}{skip}</View>
      {figure}
      <Entry d={d} send={send} invalid={invalid} />
    </Frame>;
    case 'miss': return <Frame fig={reviewFigure} figFirst stillContent footer={null}
      answerFooter={<VerdictFooter stage="retry" previewWhy={false}
        verdict={{ tone: 'bad', title: 'Not quite', text: gateCheck(d.run, d.raw).cue }}
        button={{ label: 'Try again', onPress: () => send('edit') }} />}>
      {reviewReadings}
      <Body style={s.note}>{'You tried ' + withUnit(d.raw) + '.'}</Body>
      <View style={s.links}><Link label="Show solution" press={() => send('reveal')} />{skip}</View>
    </Frame>;
    case 'observed': {
      const match = gateCheck(d.run, d.raw);
      const result = gateResult(d);
      const revealed = result === 'revealed';
      const title = revealed ? 'Recording revealed' : result === 'retried' ? 'Correct on retry' : 'Correct';
      return <Frame fig={reviewFigure} figFirst stillContent footer={null}
        answerFooter={<VerdictFooter stage="settled" previewWhy={false}
          verdict={{ status: revealed ? 'shown' : 'correct', tone: revealed ? 'neutral' : 'ok', title, text: match.kind === 'match' ? match.cue : 'Does the recording agree?' }}
          button={{ label: 'Compare totals', onPress: () => send('compare') }} />}>
        {reviewReadings}
        <Body style={s.note}>{'You tried ' + withUnit(d.raw) + '.'}</Body>
        {skip}
      </Frame>;
    }
    case 'totals': return <Frame footer={<Action label={trail ? 'One more check' : 'Force check'} press={() => send('explain')} />}>
      {totals(d.run)}
      <View style={s.links}>
        <Link label="Why?" press={() => send('why')} />
        <Link label="Back to record" press={() => send('record')} />
        {skip}
      </View>
    </Frame>;
    case 'why': return <Frame footer={<Action label="Back to totals" press={() => send('back')} />}>
      {working(d.run)}
    </Frame>;
    case 'reason': return <Frame footer={<Action label="Check" press={() => send('reason')} disabled={!reasonReady(d)} />}>
      {trail ? <>
        <Prompt>Both move left. Why don’t they touch again?</Prompt>
        <Body>Explain it aloud. Then consider the direction of the **change** in B’s momentum.</Body>
        <Choices name="Change in B’s momentum" options={[['left', 'Left'], ['same', 'No change'], ['right', 'Right']]}
          value={d.change} choose={change => send({ change })} />
      </> : <>
        <Prompt>A’s velocity changed more. Did B push harder?</Prompt>
        <Body style={s.note}>Explain aloud, then choose the two contact forces. Don’t use velocity arrows.</Body>
        <Choices name="Force on A" options={arrows} value={d.onA} choose={onA => send({ onA })} />
        <Choices name="Force on B" options={arrows} value={d.onB} choose={onB => send({ onB })} />
        <Choices name="Which push is stronger?" options={[['b', 'B on A'], ['a', 'A on B'], ['equal', 'Equal']]}
          value={d.strength} choose={strength => send({ strength })} />
      </>}
      <View style={s.links}><Instruction>Spoken explanation: self-check</Instruction>{skip}</View>
    </Frame>;
    case 'answer': {
      const extra = !trail && d.revealed;
      // This is a separate choice, not a second grade for the earlier velocity.
      const reason = gateReason(d);
      const status = !reason ? undefined : reason === 'correct' ? 'correct' : 'incorrect';
      return <Frame footer={extra
        ? <Action resultStatus={status} label="A second run" press={() => send('transfer')} />
        : <Action resultStatus={status} label="Finish" press={finish} />}>
        {explanation(d, screen)}
        {!trail && (extra ? <Link label="Finish" press={finish} /> : <Link label="A second run" press={() => send('transfer')} />)}
      </Frame>;
    }
  }
}

export function MissingGateChallenge({ screen, saved, onDraft, onNext }: Props) {
  const [d, setDraft] = useState(() => parseGate(saved));
  const [invalid, setInvalid] = useState(false);
  const latest = useRef(d);
  const leaving = useRef(false);
  function finish() {
    if (leaving.current) return;
    leaving.current = true;
    onNext();
  }
  function send(action: GateAction) {
    if (leaving.current) return;
    const before = latest.current;
    const next = changeGate(before, action);
    if (before === next) {
      if (action === 'check' && before.stage === 'predict') setInvalid(true);
      return;
    }
    latest.current = next;
    setInvalid(false);
    setDraft(next);
    onDraft(writeGate(next));
    if (action === 'check' || action === 'reason') {
      if (next.stage === 'observed' || gateReason(next) === 'correct') feedback.right();
      else feedback.wrong();
    } else if (action === 'why' || action === 'reveal') feedback.reveal();
    else if (typeof action === 'object' && !('raw' in action)) feedback.pick();
  }
  return <GatePage key={d.run + '/' + d.stage} d={d} screen={screen} invalid={invalid} send={send} finish={finish} />;
}

const s = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  link: { justifyContent: 'center', minHeight: touch, minWidth: touch, maxWidth: '100%' },
  linkText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, textDecorationLine: 'underline' },
  group: { gap: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  note: { fontSize: 17, lineHeight: 24 },
  sign: { minWidth: 52, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: radius.s },
  symbol: { fontFamily: font.bodySemi, fontSize: 24, lineHeight: 31 },
  entry: { flexDirection: 'row', alignItems: 'center', flexGrow: 1, flexBasis: 154, minHeight: 52, borderWidth: 1, borderRadius: radius.s },
  field: { flex: 1, minWidth: touch, minHeight: 50, paddingHorizontal: 10, fontFamily: font.mono, fontSize: 19 },
  unit: { fontFamily: font.bodyMedium, fontSize: 17, paddingRight: 10 },
  choice: { flexGrow: 1, flexBasis: 78, minWidth: touch, minHeight: 50, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.s, paddingVertical: 8, paddingHorizontal: 2 },
  choiceText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  underline: { position: 'absolute', bottom: 4, height: 3, width: 18, borderRadius: 2 },
});
