// Estimate: drag the ruler to a guess, then Check. The rider previews placement only; no tilt reveals the answer.
// After Check the figure turns into its "after" state (the truth plays), the true value drops onto the ruler in green
// with the tolerance band around it. Within the band: "Correct!"; otherwise the truth is shown
// (honest outcome from estimateOutcome: a near miss in the story counts as assisted).
import { useRef, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import type { EstimateScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { fixed, sig } from '@/physics/format';
import { estimateRoundoff, resumeEstimate } from '@/session/estimate-resume';
import { estimateOutcome, type Outcome, type Phase } from '@/session/logic';
import { feedback } from '@/ui/feedback';
import { useRightSound } from '../puzzle';
import { VerdictFooter, type Verdict } from '@/ui/parts';
import { Slider } from '@/ui/Slider';
import { isDesktopAnswer } from '@/ui/desktop-answer';
import { Frame } from '../Frame';
import { SignedVelocityLedger } from '../momentum/SignedVelocityLedger';
import { CheckButton } from './CheckButton';
import { Body, Instruction, Prompt } from '../text';

type Props = {
  estimateKey?: string;
  screen: EstimateScreen; figN: number; phase: Phase;
  onOutcome: (o: Outcome) => void; onWrong: (id: string) => void; onNext: () => void;
  restoredGuess?: number; restoredMisses?: readonly string[]; restoredOutcome?: Outcome;
  onChecked?: (guess: number, outcome: Outcome) => void;
};

const NB = ' ';

/** "471 J", "35°": the unit stays with the number. */
function withUnit(text: string, unit: string): string {
  return unit === '°' ? `${text}°` : `${text}${NB}${unit.replaceAll(' ', NB)}`;
}

export function EstimateView({ screen, estimateKey, figN, phase, onOutcome, onWrong, onNext, onChecked, restoredGuess, restoredMisses, restoredOutcome }: Props) {
  const { width, height } = useWindowDimensions();
  const playRight = useRightSound(screen.id);
  const sc = screen.scale;
  const strainRuler = estimateKey === 'material-graphs/left-strain';
  const wallData = estimateKey === 'momentum/hook-again' && phase === 'story' && screen.fig.kind === 'wall' ? screen.fig : undefined;
  const mid = Math.round((sc.min + sc.max) / 2 / sc.step) * sc.step;
  const judge = (value: number) => estimateOutcome(value, screen.answer, screen.tolerance, phase);
  const [saved] = useState(() => resumeEstimate(screen, restoredGuess, restoredMisses, restoredOutcome, judge));
  const [guess, setGuess] = useState(saved.guess ?? Number(mid.toFixed(6)));
  const [moved, setMoved] = useState(false);
  const [result, setResult] = useState(saved.result);
  const recover = useRef(saved.pendingGrade);
  const checked = result !== undefined;
  // A pan can queue one last update on the UI thread before Check disables it.
  const submitted = useRef(checked);
  const originalKnown = !saved.result || saved.guess !== undefined;
  const shortReview = checked && width <= 520 && height <= 680;
  // The prediction concerns A and C. Explain the controlled swap here, not in
  // standalone Practice, where the learner hasn't been shown C.
  const firstPair = estimateKey === 'collisions/stick' && phase === 'story';
  // The estimate asks only for speed. Show the joined pair on Check, then
  // introduce the two momentum rows on the following conservation screen.
  const joined = firstPair && checked && screen.after.kind === 'collide'
    ? { ...screen.after, at: 'after' as const, ledger: undefined } : undefined;
  const showEvidence = shortReview || !!joined || (checked && screen.showEvidenceAfterCheck === true);

  const said = withUnit(fixed(guess, sc.dp), sc.unit);
  const truth = withUnit(firstPair ? fixed(screen.answer, sc.dp) : sig(screen.answer, 3), sc.unit);

  const check = () => {
    if (!moved || checked || submitted.current) return;
    submitted.current = true;
    const o = judge(guess);
    if (o === 'independent') playRight();
    else if (o === 'revealed') feedback.wrong();
    if (onChecked) onChecked(guess, o);
    else {
      if (o !== 'independent') onWrong(String(guess));
      onOutcome(o);
    }
    setResult(o);
  };
  const continueAfterFeedback = () => {
    if (recover.current && result) {
      recover.current = false;
      if (restoredOutcome === undefined) onOutcome(result);
    }
    onNext();
  };

  let verdict: Verdict | null = null;
  if (result === 'independent') verdict = { tone: 'ok', title: 'Correct!', text: !originalKnown ? `The value is ${truth}.`
    : Math.abs(guess - screen.answer) <= estimateRoundoff(guess, screen.answer) ? `Exactly ${truth}.` : `You said ${said}, it is ${truth}.`, why: screen.why };
  else if (result) verdict = { tone: result === 'assisted' ? 'neutral' : 'bad', status: result === 'assisted' ? 'close' : 'incorrect', title: result === 'assisted' ? 'Nearly' : 'Not quite', text: originalKnown ? `You said ${said}, it is ${truth}.` : `The value is ${truth}.`, why: screen.why };

  // Keep the measured diagram, guess and true value at full size. The
  // complete derivation moves behind Why rather than covering the landing.
  // Two full-height answer drawings need a separate comparison beside
  // the measured ruler, not one more line squeezed into the sticky verdict.
  const placeRider = estimateKey === 'balance/seesaw';
  const compactPlacement = placeRider && width <= 520 && height <= 680 && !checked;
  const tallReview = shortReview && (screen.after.kind === 'lift' || placeRider);
  if (shortReview && verdict && !joined) {
    // Label the common scale once, just as on the graph. Repeating it on
    // both numbers hides the bottom axis under the animated 44 pt controls.
    const strain = strainRuler && originalKnown;
    const comparison = strain ? `ε / 10⁻³: you ${fixed(guess, sc.dp)}, actual ${sig(screen.answer, 3)}`
      : originalKnown ? `You: ${said} · ${sc.symbol} = ${truth}` : `${sc.symbol} = ${truth}`;
    verdict = { ...verdict, text: tallReview ? undefined : comparison };
  }

  if (joined && verdict && result === 'independent' && originalKnown &&
      Math.abs(guess - screen.answer) <= estimateRoundoff(guess, screen.answer)) {
    verdict = { ...verdict, text: 'Twice the mass is moving, at half the speed.' };
  }

  const ruler = (
    <Slider
      key="estimate-slider"
      value={guess}
      min={sc.min}
      max={sc.max}
      step={sc.step}
      tick={sc.tick}
      label={sc.label}
      format={(v) => `${sc.symbol} = ${withUnit(fixed(v, sc.dp), sc.unit)}`}
      formatEnd={(v) => withUnit(fixed(v, 0), sc.unit)}
      compact={strainRuler || compactPlacement || (!!wallData && !checked)}
      commitCurrent
      disabled={checked}
      truth={checked && !strainRuler ? { value: screen.answer, band: screen.tolerance, label: `${sc.symbol} = ${truth}` } : undefined}
      onChange={(v) => {
        if (submitted.current) return;
        feedback.step((v - sc.min) / (sc.max - sc.min));
        setGuess(v);
        setMoved(true);
      }}
    />
  );
  const figure = <Sheet key={joined ? 'joined' : undefined} fig={joined ?? (checked ? screen.after : screen.fig)} n={figN}
    live={placeRider && !checked ? guess : undefined} />;
  if (compactPlacement) return <Frame settleOnOpen footer={<CheckButton onPress={check} disabled={!moved} />}>
    <View>
      <Prompt compact>Drag Bruno to balance the plank.</Prompt>
      {figure}
      {ruler}
    </View>
  </Frame>;

  if (wallData && !checked) {
    return <Frame settleOnOpen footer={<CheckButton onPress={check} disabled={!moved} />}>
      <View style={{ gap: 10 }}>
        <Prompt compact={width <= 520}>Set A’s signed Δp</Prompt>
        <SignedVelocityLedger figure={wallData} />
        <Body>{`Your estimate: ${said}`}</Body>
        {ruler}
      </View>
    </Frame>;
  }
  return (
    <Frame
      fig={figure}
      figFirst={showEvidence}
      footer={<CheckButton onPress={check} disabled={!moved || checked} />}
      answerFooter={verdict ? <VerdictFooter verdict={verdict} previewWhy={!shortReview}
        announcement={tallReview ? (originalKnown ? 'You: ' + said + '. ' : '') + 'Actual: ' + truth : undefined} button={{ label: joined ? 'Compare momentum' : 'Continue', onPress: continueAfterFeedback }} /> : null}
    >
      {!showEvidence && <Prompt key="estimate-question">{placeRider && height <= 680
        ? 'Move Bruno to balance the light plank.'
        : firstPair ? 'Swap C for B, a stationary twin of A. A hits B at 1.5 m/s. How fast do they move once they stick?'
        : screen.prompt}</Prompt>}
      {!checked && !placeRider && <Instruction key="estimate-instruction">{isDesktopAnswer(width, height) ? 'Move the marker to your estimate.' : 'Tap or drag to set your estimate, then Check.'}</Instruction>}
      {tallReview && originalKnown && <Body>{`You: ${said} · ${sc.symbol} = ${truth}`}</Body>}
      {joined ? null : originalKnown ? (strainRuler ? (
        // Put the exponent in one normal-flow readout. A fixed-size bubble plus
        // two repeated powers of ten do not fit as the text grows.
        <View key="estimate-slider">
          <Body>{`ε / 10⁻³ · ${checked ? 'Your estimate' : 'Estimate'}: ${fixed(guess, sc.dp)}`}</Body>
          {ruler}
          <View style={{ flexDirection:'row', justifyContent:'space-between' }}>
            <Body>{fixed(sc.min, 0)}</Body>
            <Body>{fixed(sc.max, 0)}</Body>
          </View>
        </View>
      ) : ruler) : <Body key="estimate-truth">{`${sc.symbol} = ${truth}`}</Body>}
    </Frame>
  );
}
