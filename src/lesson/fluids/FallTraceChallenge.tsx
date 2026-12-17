import type { ResultStatus } from '@/ui/verdict-copy';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { ChallengeScreen } from '@/content/types';
import { keepUnits } from '@/content/units';
import { analyseSample, assessEta, estimate, gapModel, trace, type Sample } from '@/physics/fluids-trace';
import { fixed, sig } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { Body, Instruction, Prompt } from '../text';
import {
  changeTrace, currentTrial, etaEntryLimit, parseTrace, traceFigure, traceResult, writeTrace,
  type TraceAction, type TraceDraft,
} from './fall-trace';
import { FallLogFigure, GateSketch } from './FallLogFigure';
import { FallModelFigure } from './FallModelFigure';

type Props = { screen: ChallengeScreen; saved?: string; onDraft: (value: string) => void; onNext: () => void };
type Send = (action: TraceAction) => void;
type Round = ReturnType<typeof currentTrial>['id'];
const { temperatureC, g, rhoSolid, rhoLiquid, diameterMm, gapCm } = trace;
const eta = sig(estimate.eta);
const common = keepUnits(`Ceramic ${rhoSolid} kg/m³ · Liquid ${rhoLiquid} kg/m³`);
const densities = keepUnits(`ρ (kg/m³): ball ${rhoSolid}, liquid ${rhoLiquid}`);
const conditions = keepUnits(`${fixed(temperatureC, 1)} °C   ·   g = ${g} N/kg`);
const logs = [['R', 'R'], ['S', 'S'], ['both', 'Both']] as const;
const forces = [['low', 'Too little'], ['fits', 'Fits'], ['high', 'Too much']] as const;

function Link({ label, press, disabled = false }: { label: string; press: () => void; disabled?: boolean }) {
  const { palette: p } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={press}
    style={({ pressed }) => [s.link, { opacity: pressed ? 0.7 : 1 }]}>
    <Text style={[s.linkText, { color: p.ink }]}>{label}</Text>
  </Pressable>;
}

function Choices({ d, send }: { d: TraceDraft; send: Send }) {
  const { palette: p } = useTheme();
  const { raw, id } = currentTrial(d);
  return <View style={s.row} accessibilityRole="radiogroup"
    accessibilityLabel={id === 'log' ? 'Evidence of steady fall' : 'Stokes prediction compared with required drag'}>
    {(id === 'log' ? logs : forces).map(([key, label]) => {
      const picked = raw === key;
      return <LessonRadio key={key} accessibilityState={{ checked: picked }} accessibilityLabel={label}
        onPress={() => send({ raw: key })}
        style={({ pressed }) => [s.choice, { backgroundColor: picked || pressed ? p.selectBg : p.page,
          borderColor: picked ? p.select : p.lineStrong }]}>
        <Text style={[s.choiceText, { color: picked ? p.forceText : p.ink }]}>{label}</Text>
        {picked && <View style={[s.underline, { backgroundColor: p.select }]} />}
      </LessonRadio>;
    })}
  </View>;
}

function Entry({ raw, invalid, send }: { raw: string; invalid: boolean; send: Send }) {
  const { palette: p } = useTheme();
  return <View style={s.group}>
    <View style={[s.entry, { backgroundColor: p.paper, borderColor: invalid ? p.bad : p.lineStrong }]}>
      <Text aria-hidden style={[s.unit, { color: p.ink }]}>η =</Text>
      <TextInput value={raw} onChangeText={value => send({ raw: value })} maxLength={etaEntryLimit}
        accessibilityLabel="Viscosity in pascal seconds" aria-invalid={invalid} autoComplete="off" autoCorrect={false}
        inputMode="decimal" returnKeyType="done" style={[s.field, { color: p.ink }]} />
      {!/[a-zA-Z]/.test(raw) && <Text aria-hidden style={[s.unit, { color: p.muted }]}>Pa s</Text>}
    </View>
    {invalid && <Body accessibilityLiveRegion="polite" style={[s.note, { color: p.badText }]}>
      Use a decimal in Pa s. No try used.
    </Body>}
  </View>;
}

function setup(id: Round) {
  return <>
    <Prompt>How the gates work</Prompt>
    <Body>{keepUnits(`Each timer starts as the sphere’s centre passes a mark. It stops at the next mark, ${sig(gapCm)} cm lower.`)}</Body>
    <Body>AB, BC and CD are **separate durations**, not clock readings from A. The gaps are equal.</Body>
    {id === 'log' ? <>
      <Body>{keepUnits(`The same rigid ceramic sphere falls twice. Compare the longest and shortest durations in each run. Allow a difference up to 0.02 s.`)}</Body>
      <Instruction>Between gates, motion is schematic.</Instruction>
    </> : <>
      <Prompt>Test conditions</Prompt>
      <Body>The rigid ceramic sphere is fully submerged in still liquid, far from the walls and base of a wide tank.</Body>
      <Body>{common}</Body>
      <Body>{conditions}</Body>
      {id === 'eta' ? <>
        <Body>{keepUnits(`Use S only: diameter ${sig(diameterMm)} mm, ${sig(trace.S[0])} s per gap. Assume steady Stokes flow.`)}</Body>
        <Body>{keepUnits('Give η in Pa s. We accept rounding within 0.005 Pa s.')}</Body>
      </> : <Body>{keepUnits(`Every sphere uses η = ${eta} Pa s from S. Count predicted drag as a match within 5% of the drag needed for steady fall.`)}</Body>}
    </>}
  </>;
}

function hint(id: Round, screen: ChallengeScreen) {
  if (id === 'log') return <>
    <Prompt>Cover the finish line</Prompt>
    <Body>{screen.hint}</Body>
    <Body>Subtract the fastest time from the slowest. How large is that spread in each run?</Body>
  </>;
  if (id === 'eta') return <>
    <Prompt>Start with one gap</Prompt>
    <Body>{keepUnits(`Find v in m/s: S moves ${sig(gapCm)} cm in ${sig(trace.S[0])} s. Halve the diameter to get r.`)}</Body>
    <Body>Drag balances weight minus upthrust. Use the difference in densities, Δρ.</Body>
    <Body>{keepUnits(`In SI, 2r²Δρ = ${fixed(estimate.densityTerm, 3)} kg/m. Divide by 9v, then multiply by g = ${g} N/kg to get η.`)}</Body>
  </>;
  const gap = gapModel(id);
  return <>
    <Prompt>Compare gap times</Prompt>
    <Body>The force needed grows as r³, but Stokes drag grows as rv. So the model predicts a steady speed proportional to r².</Body>
    <Body>{keepUnits(`The diameter is ${gap.scale} times that of S. ` + (id === 'large'
      ? 'Divide S’s 4.00 s by 4² to predict one gap.'
      : 'Use 1.25 = 5/4. Multiply S’s 4.00 s by (4/5)² to predict one gap.'))}</Body>
    <Body>{keepUnits(`Observed time: ${sig(gap.observedTime)} s. Model time ÷ observed time gives Stokes drag ÷ required drag. Is that within 5% of 1?`)}</Body>
  </>;
}

function nudge(id: Round, raw: string) {
  if (id === 'log') return raw === 'both'
    ? 'Could a quick first gap hide a slow second one in the overall time?'
    : 'Compare R’s fastest and slowest gaps. How close are their durations?';
  if (id === 'eta') {
    switch (assessEta(raw)) {
      case 'cm': return 'Check the scale. Did the centimetres become metres before you found the speed?';
      case 'gates': return 'Do the distance and time in your speed calculation start and end at the same two gates?';
      case 'squared': return 'The width goes all the way across. Which length is squared in your formula?';
      case 'linear': return 'In the drag law, r measures from the centre to the edge. How far is that?';
      case 'weight': return 'Besides drag, what else pushes the sphere upwards?';
      case 'sum': return 'Sketch both upwards forces. Together, which force do they balance?';
      case 'log': return 'Check the record. Are you using a duration from S rather than R?';
      default: return 'Check the force balance, then substitute in SI units. Viscosity must be positive.';
    }
  }
  return raw === 'fits'
    ? 'A steady speed means the forces balance. Does that tell you which drag law works?'
    : 'Which number comes from the model? Compare that one with the drag needed, not the other way round.';
}

function why(id: Round) {
  if (id === 'log') return <>
    <Prompt>Both clocks show 12.00 s</Prompt>
    <Body>{keepUnits('Both runs cover 12.00 cm in 12.00 s. That fixes their **average** speed, not the speed in every gap.')}</Body>
    <Body>{keepUnits('R ranges from 3.20 s to 4.80 s, a spread of 1.60 s. S takes 4.00 s each time. Only S passes the 0.02 s test.')}</Body>
    <Prompt>How strong is the evidence?</Prompt>
    <Body>{keepUnits('The repeat ranges from 3.99 s to 4.01 s. Its spread is exactly 0.02 s, so it just passes too.')}</Body>
    <Body>The gates cannot rule out speed changes **within** a gap. To test a drag law, compare its prediction with the force needed for steady fall.</Body>
    <Body>Mei’s notes say the liquid was disturbed in R. She let it settle before S.</Body>
  </>;
  if (id === 'eta') return <>
    <Prompt>Match the distance to the time</Prompt>
    <Body>Use one gap in S. The repeat checks consistency and is not part of this estimate.</Body>
    <MathDisplay compact expression={[[variable('v'), '=', fraction('0.0400 m', '4.00 s')], ['= 0.0100 m/s']]}
      spoken="Speed is 0.0400 metres divided by 4 seconds, giving 0.0100 metres per second." />
    <Body>{keepUnits('The diameter is 3.00 mm. The radius is **1.50 mm**, or 0.00150 m.')}</Body>
    <Prompt>What does drag support?</Prompt>
    <Body>At steady speed, upthrust and drag together balance weight. So **6πηrv = W − U**.</Body>
    <Body>The submerged sphere displaces its own volume. Its density minus the liquid’s is **3200 − 1200 = 2000 kg/m³**.</Body>
    <View style={s.group}>
      <Body>So W − U is this difference times Vg. Substitute the volume of a sphere:</Body>
      <MathDisplay compact expression={[[variable('V'), '=', fraction('4', '3'), 'π', variable('r', undefined, '3')]]}
        spoken="Volume equals four thirds times pi times the radius cubed." />
    </View>
    <View style={s.group}>
      <Body>Cancel πr and solve for η.</Body>
      <MathDisplay compact expression={[[variable('η'), '=', fraction(['2', variable('r', undefined, '2'),
        '(', variable('ρ', 's'), '−', variable('ρ', 'f'), ')', variable('g')], ['9', variable('v')])]]}
        spoken="Viscosity equals two times radius squared times the difference in densities times g, divided by nine times the speed." />
    </View>
    <Body>{keepUnits(`Use r = 0.00150 m, g = 9.81 N/kg and v = 0.0100 m/s. This gives **η = ${eta} Pa s**.`)}</Body>
  </>;
  const { speed, modelSpeed, predictedMilliN, requiredMilliN } = analyseSample(id);
  const gap = gapModel(id);
  const bead = trace[id];
  const distance = fixed(gapCm / 100, 4), time = sig(bead.times[0]);
  const measured = id === 'large' ? sig(speed) : fixed(speed, 6);
  const radius = sig(bead.diameterMm / 2, id === 'large' ? 3 : 4);
  return <>
    <Prompt>Check it on the clock</Prompt>
    <Body>{keepUnits(`In the model, speed scales with diameter squared. One gap should take ${sig(trace.S[0])} ÷ ${gap.scale}² = ${sig(gap.predictedTime)} s. It took ${time} s.`)}</Body>
    <Prompt>Use the observed speed</Prompt>
    <MathDisplay compact expression={[[variable('v'), '=', fraction(distance + ' m', time + ' s')], ['= ' + measured + ' m/s']]}
      spoken={`${distance} metres divided by ${time} seconds gives ${measured} metres per second.`} />
    <Body>{keepUnits(`Half the diameter gives r = ${radius} mm. Convert to metres. Keep **η = ${eta} Pa s** from S instead of fitting a new value.`)}</Body>
    <Prompt>One force, two estimates</Prompt>
    <Body>{`**Required:** W − U. Multiply the sphere’s volume by the density difference (2000 kg/m³) and by g. This gives **${sig(requiredMilliN)} mN**.`}</Body>
    <Body>{`**Predicted:** at the measured speed, Stokes’ law gives 6πηrv = **${sig(predictedMilliN)} mN**.`}</Body>
    {id === 'large' ? <>
      <Body>{`Using unrounded values, the prediction falls **${fixed(100 * (1 - predictedMilliN / requiredMilliN), 1)}% short** of the required drag. Our limit is 5%.`}</Body>
      <Prompt>Can both falls be steady?</Prompt>
      <Body>{keepUnits(`Yes. Stokes’ law would need ${sig(modelSpeed)} m/s to supply enough drag. The actual sphere balances at only ${measured} m/s.`)}</Body>
      <Body>The model may fail for this larger, faster sphere. That alone is **not proof** of turbulence.</Body>
    </> : <>
      <Body>The estimates agree within 5%. With the same viscosity, Stokes’ law fits this smaller sphere but not the larger one.</Body>
      <Body>A match supports the model **under these conditions**. It doesn’t make the law valid for every size or speed.</Body>
    </>}
  </>;
}

function result(d: TraceDraft) {
  const { id } = currentTrial(d);
  switch (id) {
    case 'log': return keepUnits('Only **S** took equal times for equal gaps. Both finished in 12.00 s. Lab notes: the liquid was disturbed in R, still in S.');
    case 'eta': return keepUnits(`S gives **η = ${eta} Pa s**. Keep this value for the next sphere.`);
    case 'large': return 'Stokes predicts **too little** drag. The sphere falls steadily, but the model misses the force it needs.';
    case 'control': return 'The prediction **fits** this sphere. Both estimates agree within 5% without changing the viscosity.';
  }
}

function attempt(d: TraceDraft) {
  const { id, raw } = currentTrial(d);
  if (id === 'eta') return keepUnits(raw.trim().replace(/^-/, '−') + (raw.includes('Pa') ? '' : ' Pa s'));
  const label = (id === 'log' ? logs : forces).find(([key]) => key === raw)?.[1];
  return id === 'log' && label !== 'Both' ? 'Run ' + label : label;
}

// Keep the familiar primary action and a full-size way out. Guard a new footer
// against the trailing tap from the screen immediately before it.
function Actions({ label, press, disabled, skip, resultStatus }: {
  resultStatus?: ResultStatus;
  label: string; press: () => void; disabled?: boolean; skip?: () => void;
}) {
  const [locked, setLocked] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setLocked(false), 240);
    return () => clearTimeout(timer);
  }, []);
  return <View style={s.row}>
    <View style={s.primary}>
      <MainButton resultStatus={resultStatus} label={label} onPress={press} disabled={disabled || locked} keepToneWhenDisabled={locked && !disabled} />
    </View>
    {skip && <Link label="Skip" press={skip} disabled={locked} />}
  </View>;
}

function TracePage({ d, screen, send, finish, invalid }: {
  d: TraceDraft; screen: ChallengeScreen; send: Send; finish: () => void; invalid: boolean;
}) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const [replay, setReplay] = useState(0);
  const { id, raw } = currentTrial(d);
  const data = traceFigure(d);
  const figure = data && (data.R !== undefined ? <FallLogFigure {...data} replay={replay} /> : <FallModelFigure {...data} />);
  const back = <Actions label="Back to task" press={() => send('back')} skip={finish} />;
  // Replay only works while the measured rails are visible. Keep them on
  // one reading page even if large text pushes the answer controls onward.
  const observation = id === 'log' && !reduced ? <View>
    {figure}
    <Link label="Replay 4×" press={() => setReplay(n => n + 1)} />
  </View> : figure;
  const links = <View style={s.links}>
    <Link label="Setup" press={() => send('notes')} />
    <Link label="Hint" press={() => send('hint')} />
  </View>;
  const check = <Actions label="Check" resultStatus={invalid ? 'invalid' : undefined} press={() => send('check')} skip={finish} disabled={!raw.trim()} />;
  switch (d.page) {
    case 'intro': return <Frame center footer={<Actions label="Compare runs" press={() => send('start')} skip={finish} />}>
      <Prompt>{screen.prompt}</Prompt>
      <GateSketch gapCm={gapCm} />
      <Body>Mei drops a ceramic sphere twice. Three timers track its centre, one per gap.</Body>
      <Instruction>Optional simulation · No marks. A calculator helps with viscosity.</Instruction>
    </Frame>;
    case 'notes': return <Frame footer={back}>{setup(id)}</Frame>;
    case 'hint': return <Frame center footer={back}>{hint(id, screen)}</Frame>;
    case 'task': {
      if (id === 'log') return <Frame footer={check}>
        <View style={s.group}>
          <Prompt>Which fall looks steady?</Prompt>
          <Body style={s.note}>{keepUnits('Longest gap time − shortest ≤ 0.02 s.')}</Body>
        </View>
        {observation}
        <Choices d={d} send={send} />
        {links}
      </Frame>;
      if (id === 'eta') return <Frame footer={check}>
        <View style={s.group}>
          <Prompt>Find the viscosity from S</Prompt>
          <Body style={s.note}>Assume steady Stokes flow. The sphere is fully submerged in still liquid, far from walls.</Body>
        </View>
        <View style={[s.givens, { backgroundColor: p.paper }]}>
          <Body style={s.note}>{keepUnits(`**${sig(gapCm)} cm** in **${sig(trace.S[0])} s** per gap`)}</Body>
          <Body style={s.note}>{keepUnits(`Sphere diameter **${sig(diameterMm)} mm**`)}</Body>
          <Body style={s.note}>{densities}</Body>
          <Body style={s.note}>{conditions}</Body>
        </View>
        <Entry raw={raw} invalid={invalid} send={send} />
        {links}
      </Frame>;
      return <Frame footer={check}>
        <View style={s.group}>
          <Prompt>Stokes’ drag vs W − U</Prompt>
          <Body style={s.note}>Does 6πηrv agree within 5%?</Body>
        </View>
        {figure}
        <View style={s.group}>
          <Body style={s.note}>{keepUnits(`Keep η = **${eta} Pa s** from S.`)}</Body>
          <Body style={s.note}>{densities}</Body>
          <Body style={s.note}>{conditions}</Body>
        </View>
        <View style={s.group}>
          <Choices d={d} send={send} />
          {links}
        </View>
      </Frame>;
    }
    case 'miss': return <Frame center footer={<Actions label="Try again" resultStatus="incorrect" press={() => send('edit')} skip={finish} />}>
      <Body accessibilityLiveRegion="polite" style={[s.verdict, { color: p.badText }]}>Not quite</Body>
      <Prompt>{`${id === 'eta' ? 'You tried' : 'You chose'}: ${attempt(d)}`}</Prompt>
      {observation}
      <Body style={s.note}>{nudge(id, raw)}</Body>
      <Link label="Show answer" press={() => send('reveal')} />
    </Frame>;
    case 'result': {
      const outcome = traceResult(d);
      const shown = outcome === 'revealed';
      const previousHelp = d.rounds.slice(0, -1).some(t => t.firstMiss !== null || t.hinted);
      const status = shown ? 'Answer shown' : outcome === 'assisted' ? 'Correct with help'
        : previousHelp ? 'Correct on this step' : 'Correct';
      const control = id === 'large' && outcome !== 'independent';
      const finishNow = id === 'control' || (id === 'large' && !control);
      const label = finishNow ? 'Finish' : control ? 'Try a new bead' : id === 'log' ? 'Find viscosity' : 'Test a larger bead';
      return <Frame center footer={<Actions label={label} resultStatus={shown ? 'shown' : 'correct'} press={finishNow ? finish : () => send('next')} />}>
        <Body accessibilityLiveRegion="polite" style={[s.verdict, { color: shown ? p.muted : p.okText }]}>{status}</Body>
        {figure}
        {id === 'eta' && !shown && <Prompt>{`Your estimate: ${attempt(d)}`}</Prompt>}
        <Body style={s.note}>{result(d)}</Body>
        <View style={s.links}>
          <Link label="Why?" press={() => send('why')} />
          {id !== 'control' && (finishNow
            ? <Link label="Try a new bead" press={() => send('next')} />
            : <Link label="Finish" press={finish} />)}
        </View>
      </Frame>;
    }
    case 'why': return <Frame footer={<Actions label="Back to answer" press={() => send('back')} />}>
      {why(id)}
    </Frame>;
  }
}

export function FallTraceChallenge({ screen, saved, onDraft, onNext }: Props) {
  const [d, setDraft] = useState(() => parseTrace(saved));
  const [invalid, setInvalid] = useState(false);
  const latest = useRef(d);
  const exit = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (exit.current !== null) clearTimeout(exit.current); }, []);
  function finish() {
    // The next recap action can occupy the same spot on a short phone.
    if (exit.current === null) exit.current = setTimeout(onNext, 240);
  }
  function send(action: TraceAction) {
    if (exit.current !== null) return;
    const before = latest.current;
    const next = changeTrace(before, action);
    if (next === before) {
      if (action === 'check' && before.page === 'task') setInvalid(true);
      return;
    }
    latest.current = next;
    setInvalid(false);
    setDraft(next);
    onDraft(writeTrace(next));
    if (action === 'check') {
      if (next.page === 'result') feedback.right();
      else feedback.wrong();
    } else if (action === 'why' || action === 'reveal') feedback.reveal();
    else if (typeof action === 'object' && currentTrial(before).id !== 'eta') feedback.pick();
  }
  return <TracePage key={currentTrial(d).id + '/' + d.page}
    d={d} screen={screen} invalid={invalid} send={send} finish={finish} />;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  primary: { flex: 1, minWidth: 140 },
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12 },
  link: { justifyContent: 'center', alignItems: 'center', minHeight: touch, minWidth: touch, maxWidth: '100%' },
  linkText: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22, textDecorationLine: 'underline' },
  group: { gap: 6 },
  givens: { gap: 4, padding: 12, borderRadius: radius.s },
  note: { fontSize: 17, lineHeight: 23 },
  verdict: { fontFamily: font.displaySemi, fontSize: 21, lineHeight: 27 },
  entry: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderWidth: 1, borderRadius: radius.s },
  field: { flex: 1, minWidth: touch, minHeight: 50, fontFamily: font.mono, fontSize: 19 },
  unit: { fontFamily: font.bodyMedium, fontSize: 17, paddingHorizontal: 10 },
  choice: { flexGrow: 1, flexBasis: 78, minWidth: touch, minHeight: 50, alignItems: 'center', justifyContent: 'center',
    borderRadius: radius.s, borderWidth: 2, paddingVertical: 8, paddingHorizontal: 2 },
  choiceText: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  underline: { position: 'absolute', bottom: 4, height: 3, width: 18, borderRadius: 2 },
});
