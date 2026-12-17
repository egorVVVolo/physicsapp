// Build the solution: (optionally) pick the equation, then put the values into its boxes; the app does the arithmetic.
// Check marks each wrong box (the first wrong chip's hint shows); Try again empties only the wrong boxes.
// Right: confirm the chosen equation without revealing substitutions; the final result has its authored reason.
// Tries: two in the story, one in the Skill check, for the equation and for the boxes each; after the last miss of a stage
// its answer is put in (honest "revealed"). Right after any miss counts as "assisted".
import { useEffect, useId, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { AccessibilityInfo, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { BuildScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { materialsUnitCue } from '@/content/materials-display';
import { materialsPlacement, metreFormat } from '../materials/materials-fill';
import { sig } from '@/physics/format';
import { allFilled, checkBuild, emptyBox, fillBox, firstHint, parseEquation, restoreBuild, solvedFilled, writeBuildDraft, type BuildDraft, type Filled } from '@/session/build';
import { outcomeOf, STORY_TRIES, type Outcome, type Phase } from '@/session/logic';
import { revealed } from '@/session/reveal';
import { alternateMomentumBoxes, matchingMomentumBuild } from '@/session/momentum-build-orders';
import { shuffled, shuffledChips } from '@/session/shuffle';
import { useLessonType } from '../reading';
import { useTheme } from '@/theme/ThemeContext';
import { font, LIP, motion, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { verdictCopy } from '@/ui/verdict-copy';
import { useRightSound } from '../puzzle';
import { ScreenEnter, useReducedMotionPref } from '@/ui/motion';
import { MainButton, Mark, OptionCard, OptionList, VerdictFooter, type CardState, type Verdict } from '@/ui/parts';
import { Frame, type ResultPhase } from '../Frame';
import { CheckButton } from './CheckButton';
import { Body, Instruction, Prompt } from '../text';

type Props = {
  screen: BuildScreen;
  /** Stable lesson/question id. Practice adds a date to screen.id for display order only. */
  buildKey?: string;
  figN: number;
  phase: Phase;
  onNext: () => void;
  /** The first build of the story or of the Skill check: only it explains how the boxes are filled. */
  explain?: boolean;
  /** A question-specific convention that must stay beside the values on paged phones. */
  fillCue?: string;
  question?: ReactNode;
  diagram?: ReactNode;
  restored?: Outcome;
  saved?: string;
  historicalMisses?: readonly string[];
} & (
  // Lessons save atomically; Practice and the component gallery report local answers only.
  | { onProgress: (draft: string, wrong: string[], outcome?: Outcome) => void; onOutcome?: never; onWrong?: never }
  | { onProgress?: never; onOutcome: (outcome: Outcome) => void; onWrong: (id: string) => void }
);

const EQUATION_CONFIRMED = 'Put the values in.';
const shortReviews = new Map([
  ['momentum/skaters', 'West counts as negative. The eastward momentum is slightly larger.'],
  ['collisions/head-on', 'The trolleys stick. Divide their total momentum by their combined mass.'],
  ['balance/box', 'Sana and the box both turn the plank anticlockwise. Bruno balances their combined moment.'],
  ['balance/painter', 'Take moments about the left trestle. Its own push has no turning effect there.'],
]);
// These ordinary boards need the same measured feedback layout on short
// phones, but have no interchangeable momentum or moment terms.
const ordinaryReviews = new Map([
  ['momentum/stop-build', 'B stops. Its final momentum is zero, so its change is the negative of its starting momentum.'],
  ['momentum/head-on', 'The trolleys have equal and opposite momenta. Their total is zero.'],
  ['terminal-velocity/cyclist', 'At steady speed, the driving force balances drag. Drag grows as the square of speed.'],
  ['ke-gpe/hook-again', 'Compare the squares of the speeds. This stage needs three times the work of the first.'],
  ['young/gradient', 'Use distant points on the fitted line. Convert the gradient from N/mm to N/m.'],
  ['young/hook-again', 'Doubling the length doubles the stretch. Four times the area divides it by four.'],
  ['strain-energy/hook-again', 'Twice the compression and twice the force give four times the area.'],
  ['density-upthrust/weigh', 'Upthrust equals the weight of the water displaced. The meter supplies the rest: T = W − U.'],
  ['viscosity/castor', 'Use radius = half the diameter. Subtract the oil density to account for upthrust.'],
  ['viscosity/lab', 'At steady speed, drag and upthrust balance weight. Use F = W − U with r in m and v in m s⁻¹.'],
  ['density-upthrust/hook-again', 'The boat displaces extra water to support the load. Once sunk, the block displaces only its own volume.'],
  ['conservation/slide', 'Some of the lost GPE becomes kinetic energy. Friction transfers the rest by heating.'],
  ['conservation/hook-again', 'The launch speeds and vertical drops match. The launch angles do not change the final speeds.'],
  ['power/winch', 'The useful power is the bricks’ gain in GPE per second, not the electrical input power.'],
  ['power/efficient', 'Compare useful power with the whole input, including the part that heats the motor.'],
]);

/** The result as written: "600 J" (sig figs, a non-breaking space before the unit). */
export function resultText(r: BuildScreen['result']): string {
  return `${sig(r.value, r.sf ?? 3)} ${r.unit}`;
}

export function BuildView({ screen, buildKey, figN, phase, onProgress, onOutcome, onWrong, onNext, explain = false, fillCue, question, diagram, restored, saved, historicalMisses }: Props) {
  const playRight = useRightSound(screen.id);
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const values = useRef<ComponentRef<typeof View>>(null);
  const tries = phase === 'check' ? 1 : STORY_TRIES;
  const options = useMemo(() => (screen.choose ? shuffled(screen.choose.options, screen.id) : []), [screen]);
  const rightEq = screen.choose?.options.find((o) => o.correct);
  const confirmedCue = fillCue ?? EQUATION_CONFIRMED;
  const shownCue = fillCue;

  const [draft, setDraft] = useState(() => restoreBuild(screen, tries, saved, historicalMisses, restored, buildKey));
  const { equation, equationMisses, boxMisses, status } = draft;
  const stage = equation === 'confirmed' || equation === 'shown' ? 'fill' : 'choose';
  const [pick, setPick] = useState<string | null>(() => equation === 'retry' || equation === 'reveal' ? equationMisses.at(-1) ?? null : null);
  const [active, setActive] = useState<string | null>(null); // a box tapped first: the next chip goes there
  const alternate = useMemo(() => alternateMomentumBoxes(buildKey, screen), [buildKey, screen]);
  const target = matchingMomentumBuild(buildKey, screen, draft.filled);
  const filled = status === 'revealed' ? solvedFilled(target) : draft.filled;
  const wrongBoxes = (status === 'retry' || status === 'revealed') ? checkBuild(target, draft.filled).wrongBoxes : [];
  const locked = status === 'right' || status === 'revealed';
  const placement = materialsPlacement(buildKey, draft.filled, wrongBoxes);
  const unitCue = buildKey ? materialsUnitCue(buildKey) : undefined;
  const onPaper = Boolean(question);
  const compact = onPaper || Boolean(diagram);

  const desk = useLessonType();
  const { width, height } = useWindowDimensions();
  const phone = Math.min(width, height) <= 600;
  const resultPhase = useResultPhase(locked, reduced || onPaper);
  const placeResult = phone || resultPhase === 'ready';

  const persist = (next: BuildDraft, wrong: string[] = [], outcome?: Outcome) => {
    setDraft(next);
    if (onProgress) onProgress(writeBuildDraft(next, alternate ? buildKey : undefined), wrong, outcome);
    else {
      wrong.forEach(onWrong);
      if (outcome) onOutcome(outcome);
    }
  };

  const checkEquation = () => {
    if (!pick || !rightEq || equation !== 'choosing') return;
    if (pick === rightEq.id) {
      feedback.right();
      persist({ ...draft, equation: 'confirmed' });
      if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(`Equation correct. ${confirmedCue}`);
      return;
    }
    feedback.wrong();
    const misses = [...equationMisses, pick];
    const exhausted = misses.length >= tries;
    // The reveal counts immediately, but the saved stage must keep substitution unfilled.
    persist({ ...draft, equationMisses: misses, equation: exhausted ? 'reveal' : 'retry' }, [pick], exhausted ? 'revealed' : undefined);
  };

  const checkBoxes = () => {
    if (status !== 'answering' || !allFilled(filled)) return;
    const res = checkBuild(target, filled);
    if (res.ok) {
      if (equation !== 'shown') playRight();
      const hadHelp = equationMisses.length > 0 || boxMisses > 0 || Boolean(historicalMisses?.length);
      persist({ ...draft, status: 'right' }, [], equation === 'shown' ? undefined : outcomeOf(hadHelp ? 1 : 0, phase));
      return;
    }
    feedback.wrong();
    const n = boxMisses + 1;
    const exhausted = n >= tries;
    const wrong = res.wrongBoxes.flatMap(b => filled[b] === null ? [] : [filled[b]]);
    persist({ ...draft, boxMisses: n, status: exhausted ? 'revealed' : 'retry' }, wrong, exhausted && equation !== 'shown' ? 'revealed' : undefined);
  };

  const tapChip = (chipId: string) => {
    if (status !== 'answering') return;
    const nextFilled = fillBox(filled, chipId, active);
    if (nextFilled === filled) return;
    feedback.pick();
    persist({ ...draft, filled: nextFilled });
    setActive(null);
  };
  const tapBox = (box: string) => {
    if (status !== 'answering') return;
    feedback.pick();
    if (filled[box] !== null) {
      persist({ ...draft, filled: emptyBox(filled, box) });
      setActive(box);
    } else setActive(active === box ? null : box);
  };

  // ── verdict ──
  let verdict: Verdict | null = null;
  let button = { label: 'Continue', onPress: onNext };
  const result = `${screen.result.symbol} = ${resultText(screen.result)}`;
  const scored = onPaper && phase === 'check';
  const fullCredit = restored === 'independent' || (!restored && !equationMisses.length && !boxMisses && !historicalMisses?.length);
  if (equation === 'retry') {
    verdict = { tone: 'bad', title: 'Not quite', text: screen.choose?.options.find((o) => o.id === pick)?.hint ?? 'Look again and try once more.' };
    button = {
      label: 'Try again',
      onPress: () => {
        setPick(null);
        persist({ ...draft, equation: 'choosing' });
      },
    };
  } else if (equation === 'reveal') {
    verdict = { tone: 'bad', status: 'shown', title: 'Not quite', text: `The equation is ${rightEq?.label}. Now put the values in.` };
    button = { label: 'Continue', onPress: () => {
      persist({ ...draft, equation: 'shown' });
      if (Platform.OS === 'ios' && shownCue) AccessibilityInfo.announceForAccessibility(`Equation shown. ${shownCue}`);
    } };
  } else if (status === 'retry') {
    verdict = { tone: 'bad', title: 'Not quite', text: placement === 'misplaced'
      ? 'Match each value to its quantity before converting the length.' : firstHint(target, filled) ?? 'Look at the marked boxes again.' };
    button = {
      label: 'Try again',
      onPress: () => {
        let f = filled;
        for (const b of wrongBoxes) f = emptyBox(f, b);
        persist({ ...draft, filled: f, status: 'answering' });
      },
    };
  } else if (placeResult && status === 'right') verdict = equation === 'shown'
    ? { tone: 'neutral', status: 'partial', title: 'Values correct', text: 'The equation was shown.', why: screen.why }
    : { tone: 'ok', title: scored ? `Correct · ${fullCredit ? '1/1' : '0/1'}` : 'Correct!', why: screen.why };
  else if (placeResult && status === 'revealed' && target !== screen && !wrongBoxes.length)
    verdict = { tone: 'neutral', status: 'valid-order', title: 'This order is valid', text: 'Your earlier score is unchanged.', why: screen.why };
  else if (placeResult && status === 'revealed') verdict = { tone: 'bad', status: 'shown', title: scored ? 'Not correct · 0/1' : 'Not quite', text: placement === 'metres'
    ? metreFormat : onPaper ? undefined : `The answer is ${result}.`, why: screen.why };

  const eqState = (id: string): CardState => {
    if (equation === 'reveal' && id === rightEq?.id) return 'right';
    if (equationMisses.includes(id)) return id === pick && equation !== 'choosing' ? 'wrong' : 'dim';
    if (equation === 'reveal') return 'dim';
    return pick === id ? 'selected' : 'idle';
  };

  const boxState = (b: string): BoxState => {
    if (locked) return status === 'revealed' && wrongBoxes.includes(b) ? 'shown' : 'right';
    if (wrongBoxes.includes(b)) return 'wrong';
    if (active === b) return 'active';
    return filled[b] === null ? 'empty' : 'filled';
  };
  const used = new Set(Object.values(filled).filter((c): c is string => c !== null));

  const standaloneFill = !question && stage === 'fill' && !verdict && !locked;
  // With feedback open the full lift is taller than the first page of a short phone.
  // Keep the directions beside the original prompt (mass and acceleration). Try again
  // restores the full sheet, with its unknown reaction, for the next attempt.
  const liftReview = verdict && width <= 520 && height <= 680
    && (screen.id.split('|', 1)[0] === 'calc' || screen.id.split('|', 1)[0] === 'down-slow')
    && screen.fig?.kind === 'lift';
  // The checked board already retains the selected/solved values. Do not recrowd
  // a narrow review page with disabled copies of the original choices.
  const closedLiftValues = locked && liftReview && screen.id.split('|', 1)[0] === 'down-slow';
  if (closedLiftValues && verdict) {
    // The checked equation already names the numerical result. Keep the
    // reason beside it and reserve the complete derivation for Why.
    verdict = { ...verdict, text: undefined, lead: 'Slowing down: a points up.' };
  }
  const shortBoard = width <= 520 && height <= 680 && (!compact || buildKey === 'moments/pedal' || buildKey === 'free-body/pole');
  const unitEquation = buildKey === 'hooke/stiffness' || buildKey === 'young/stress' || buildKey === 'strain-energy/energy';
  if (shortBoard && (unitEquation || buildKey === 'hooke/hook-again') && status === 'retry' && verdict && placement) {
    const divisor = buildKey === 'young/stress' ? 1000 : 100;
    verdict = { ...verdict, text: placement === 'metres'
      ? `Right length. For metres, divide by ${divisor}.`
      : 'Match quantities first. Then convert to metres.' };
  }
  // The straight unloading line is now visible. Keep it above the checked
  // footer and leave the subtraction and length calculation in Why.
  const seeReturn = shortBoard && locked && buildKey === 'material-graphs/hook-again';
  if (seeReturn && verdict && verdict.tone !== 'neutral') {
    verdict = { ...verdict, text: undefined, lead: 'Recovered strain = σ ÷ E.' };
  }
  // The full-size diagram and a checked equation each need the height taken by
  // a multi-line verdict on a short phone. Replace the disabled value bank with
  // a measured answer and reason. Keep the actual substitutions one part back,
  // all original hints on retries, and the complete derivation behind Why.
  const reason = buildKey ? shortReviews.get(buildKey) ?? ordinaryReviews.get(buildKey) : undefined;
  const review = shortBoard && verdict
    ? locked && verdict.tone !== 'neutral' && placement !== 'metres'
      ? reason ?? verdict.lead ?? verdictCopy({ ...verdict, text: undefined }, 'settled').summary
      : verdict.text
    : undefined;
  const guide = width <= 600 && stage === 'fill' && status === 'answering' && (standaloneFill || buildKey === 'moments/pedal')
    ? quantityGuide(filled, active, tapBox) : undefined;
  const cue = rightEq && status === 'answering' && stage === 'fill'
    ? equation === 'confirmed' ? confirmedCue : shownCue : undefined;
  const equationStatus = !rightEq || stage !== 'fill' || status !== 'answering' ? undefined
    : equation === 'confirmed' ? 'equation-correct' : 'shown';
  // As on exam cards, the checked board already contains the solved values.
  // Do not put a page of disabled chips after the answer on phones.
  const followResult = locked && phone;
  const footer =
    stage === 'choose' ? (
      <CheckButton onPress={checkEquation} disabled={!pick || equation !== 'choosing'} />
    ) : (
      <View style={styles.fillFooter}>
        {cue && (
          <Text accessibilityLiveRegion="polite" style={[styles.equationConfirmed, desk?.answer, { color: equation === 'confirmed' ? p.okText : p.ink }]}>{cue}</Text>
        )}
        <CheckButton onPress={checkBoxes} disabled={!allFilled(filled) || status !== 'answering'}
          resultStatus={equationStatus} />
      </View>
    );

  return (
    <Frame
      fig={diagram ?? (liftReview
        ? <Instruction>On the rider: N up, W down.</Instruction>
        : screen.fig && <Sheet fig={locked ? revealed(screen.fig) : screen.fig} n={figN} />)}
      footer={footer}
      nextPartStatus={equationStatus}
      calculation={phone ? resultPhase : null}
      answerFooter={verdict ? <VerdictFooter measuring={resultPhase === 'revealing'} verdict={review ? { ...verdict, text: undefined } : verdict}
        announcement={review ? (locked ? result + '. ' + review : review) : undefined}
        previewWhy={!review} button={button} /> : null}
      figFirst={seeReturn || (!!review && locked && buildKey === 'density-upthrust/hook-again')}
      follow={review ? 1 : followResult ? 2 : undefined}
      startAtEnd={(!!review || followResult) && !seeReturn && buildKey !== 'density-upthrust/hook-again'}
      // A learner needs time to read the diagram. Follow only once they place a value;
      // screens without a diagram keep their ordinary first-arrival behavior.
      endInView={standaloneFill ? (used.size > 0 ? 2 : 1) : undefined}
      hiddenTailFooter={standaloneFill ? jump => <MainButton label="Choose values" resultStatus={equationStatus} onPress={() => {
        jump();
        // Keyboard users should land among the newly visible values, not on a footer
        // being replaced by the disabled Check button. Do not steal focus on arrival.
        if (typeof HTMLElement !== 'undefined' && values.current instanceof HTMLElement) {
          values.current.querySelector<HTMLElement>('[role="button"]:not([aria-disabled="true"])')?.focus({ preventScroll: true });
        }
      }} /> : undefined}
    >
      {question ?? <Prompt>{screen.prompt}</Prompt>}
      {stage === 'choose' && screen.choose && !review ? (
        <View style={styles.block}>
          <Text style={[styles.sub, desk?.body, { color: p.ink }]}>{screen.choose.prompt}</Text>
          <OptionList>
            {options.map((o) => (
              <OptionCard
                key={o.id}
                label={o.label}
                state={eqState(o.id)} checked={pick === o.id}
                disabled={equation !== 'choosing' || equationMisses.includes(o.id)}
                onPress={() => {
                  if (equation !== 'choosing' || pick === o.id || equationMisses.includes(o.id)) return;
                  feedback.pick();
                  setPick(o.id);
                }}
              />
            ))}
          </OptionList>
        </View>
      ) : null}
      {stage === 'fill' && status === 'answering' && explain ? (
        <Instruction>{desk ? 'Choose a value to fill the next box. Select a filled box to clear it.' : compact ? 'Tap values to fill the boxes.' : 'Tap a value to put it in the next empty box. Tap a box to empty it.'}</Instruction>
      ) : null}
      {stage === 'fill' ? (
        <EquationBoard build={screen} filled={filled} boxState={boxState} disabled={status !== 'answering'} onTapBox={tapBox} resultPhase={review ? null : resultPhase} compact={compact || !!review} />
      ) : null}
      {review ? <View key="review" style={styles.block}>
        {stage === 'choose' && pick && <Body>{`You chose **${screen.choose?.options.find(o => o.id === pick)?.label}**.`}</Body>}
        {locked && <Text style={[styles.result, { color: p.ink }]}>{result}</Text>}
        <Body>{review}</Body>
      </View> : stage === 'fill' && !followResult && !closedLiftValues && (!onPaper || !locked)
        ? <ChipRow guide={guide} rowRef={values} unitCue={unitCue} chips={screen.chips} boxes={screen.boxes} alternate={alternate} order={screen.id} used={used} dim={locked} disabled={status !== 'answering'} onTap={tapChip} compact={compact || !!guide} /> : null}
    </Frame>
  );
}

/** Give the learner the same beat to read the substitution before the verdict.
 * The calculation itself must be correct on every frame, including the first. */
export function useResultPhase(checked: boolean, instant: boolean): ResultPhase {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!checked || instant) {
      setReady(checked);
      return;
    }
    const timer = setTimeout(() => setReady(true), motion.celebrate);
    return () => clearTimeout(timer);
  }, [checked, instant]);
  if (!checked) return null;
  return instant || ready ? 'ready' : 'revealing';
}

type BuildParts = Pick<BuildScreen, 'equation' | 'chips' | 'result'>;

/**
 * The equation on drawing paper with its boxes and, once checked, the exact result.
 * The fill stage of a build step, and the body of a build part of an exam-style card.
 */
export function EquationBoard({ build, boxLabels, filled, boxState, disabled, onTapBox, resultPhase, compact = false }: { build: BuildParts; boxLabels?: Readonly<Record<string, string>>; filled: Filled; boxState: (box: string) => BoxState; disabled: boolean; onTapBox: (box: string) => void; resultPhase: ResultPhase; compact?: boolean }) {
  const { palette: p } = useTheme();
  const pieces = useMemo(() => parseEquation(build.equation), [build.equation]);
  const label = (chipId: string | null) => build.chips.find((c) => c.id === chipId)?.label ?? null;
  const r = build.result;
  const result = `${r.symbol} = ${resultText(r)}`;
  return (
    <View style={[styles.sheet, compact && styles.compactSheet, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
      <View style={[styles.equation, compact && styles.compactGap]}>
        {lineItems(pieces).map((item, i) => {
          const box = item.box;
          return (
            <View key={i} style={[styles.glue, compact && styles.compactGap]}>
              {item.lead !== undefined && <Text style={[styles.eqText, { color: p.ink }]}>{item.lead}</Text>}
              {item.text !== undefined && <Text style={[styles.eqText, { color: p.ink }]}>{item.text}</Text>}
              {box !== undefined && <Box name={boxLabels?.[box] ?? box} label={label(filled[box])} state={boxState(box)} disabled={disabled} onPress={() => onTapBox(box)} compact={compact} />}
              {item.after !== undefined && <Text style={[styles.eqText, { color: p.ink }]}>{item.after}</Text>}
            </View>
          );
        })}
      </View>
      {resultPhase !== null && (
        <ScreenEnter from={0} still={resultPhase === 'ready'} style={styles.resultLine}>
          <Text style={[styles.result, { color: p.ink }]} accessibilityLabel={result} accessibilityLiveRegion="polite">
            {result}
          </Text>
        </ScreenEnter>
      )}
    </View>
  );
}

// The board and values can end up on different parts. Identify the actual
// next slot (including a manual choice) where the learner taps, and let them
// clear a value there without having to leave the page or lose their draft.
export function quantityGuide(filled: Filled, active: string | null, onClear: (name: string) => void,
  names?: Readonly<Record<string, string>>) {
  const keys = Object.keys(filled);
  const target = active ?? keys.find(name => filled[name] === null);
  const count = keys.filter(name => filled[name] !== null).length;
  return {
    text: target ? `Choose ${names?.[target] ?? target} · ${count} of ${keys.length} placed` : 'Tap a placed value to clear it.',
    clear: (id: string) => {
      const box = keys.find(name => filled[name] === id);
      if (box) onClear(box);
    },
  };
}

/** The values to place, in a wrapping row. */
export function ChipRow({ rowRef, guide, unitCue, chips, boxes, alternate, order, used, dim, disabled, onTap, compact = false }: { rowRef?: Ref<ComponentRef<typeof View>>; guide?: ReturnType<typeof quantityGuide>; unitCue?: string; chips: BuildScreen['chips']; boxes: BuildScreen['boxes']; alternate?: BuildScreen['boxes']; /** The key the chips are shuffled by (the step's id). */ order: string; used: Set<string>; dim: boolean; disabled: boolean; onTap: (chipId: string) => void; compact?: boolean }) {
  const desk = useLessonType();
  const shown = useMemo(() => shuffledChips(chips, boxes, order, alternate), [chips, boxes, order, alternate]);
  const { palette: p } = useTheme();
  // A full board accepts edits via a filled box or the matching placed chip.
  // An unused chip has no destination until one of those values is cleared.
  const full = used.size === Object.keys(boxes).length;
  const cueId = useId();
  const cue = unitCue && !disabled ? { id: cueId, text: unitCue } : undefined;
  return (
    <View ref={rowRef} style={[styles.chips, compact && styles.compactGap]} accessibilityLabel="Values">
      {guide && <Text testID="build-next-quantity" accessibilityLiveRegion="polite" style={[styles.unitCue, desk?.cue, { color: p.ink }]}>{guide.text}</Text>}
      {cue && <Text nativeID={cue.id} style={[styles.unitCue, desk?.cue, { color: p.ink }]}>{cue.text}</Text>}
      {shown.map((c) => {
        const placed = used.has(c.id);
        return <ChipCard key={c.id} cue={cue} label={c.label} used={placed} dim={dim || (full && !placed)}
          disabled={disabled || (placed ? !guide : full)}
          onPress={() => guide && placed ? guide.clear(c.id) : onTap(c.id)} compact={compact} />;
      })}
    </View>
  );
}

/**
 * What wraps as one unit on the equation's line: a word of text, or a box with what is written right against it: a bracket
 * or a function name before it ("cos", "√(", "(") and a power or bracket after it ("²)"). Those never part at a line end.
 * An operator goes to the next line together with what follows it, so no line ends on a hanging "÷".
 */
type LineItem = { lead?: string; text?: string; box?: string; after?: string };
const OPERATOR = /^[=×÷+−·]$/;
function leadOperators(items: LineItem[]): LineItem[] {
  const out: LineItem[] = [];
  let lead: string[] = [];
  items.forEach((item, i) => {
    if (item.box === undefined && item.text !== undefined && OPERATOR.test(item.text) && i < items.length - 1) lead.push(item.text);
    else {
      out.push(lead.length ? { ...item, lead: lead.join(' ') } : item);
      lead = [];
    }
  });
  return out;
}
function lineItems(pieces: ReturnType<typeof parseEquation>): LineItem[] {
  const items: LineItem[] = [];
  let open = false; // the last item is a word with nothing after it, written right against the box that comes next
  for (const piece of pieces) {
    if ('text' in piece) {
      const startsSpace = /^\s/.test(piece.text);
      const endsSpace = /\s$/.test(piece.text);
      const words = piece.text.split(/\s+/).filter(Boolean);
      words.forEach((word, j) => {
        const prev = items[items.length - 1];
        if (j === 0 && !startsSpace && prev && prev.box !== undefined) prev.after = (prev.after ?? '') + word;
        else items.push({ text: word });
      });
      open = words.length > 0 && !endsSpace;
      continue;
    }
    const last = items[items.length - 1];
    const glued = last && last.box === undefined && last.text !== undefined && (open || /^(sin|cos|tan|√|ln|log)$/.test(last.text));
    if (glued) last.box = piece.box;
    else items.push({ box: piece.box });
    open = false;
  }
  return leadOperators(items);
}

export type BoxState = 'empty' | 'active' | 'filled' | 'wrong' | 'right' | 'shown';

/** One box of the equation: dashed while empty, blue when chosen, red after a wrong Check. */
function Box({ name, label, state, disabled, onPress, compact = false }: { name: string; label: string | null; state: BoxState; disabled: boolean; onPress: () => void; compact?: boolean }) {
  const { palette: p } = useTheme();
  const border = state === 'active' ? p.select : state === 'wrong' ? p.bad : state === 'right' ? p.ok : state === 'shown' ? p.ok : state === 'filled' ? p.lineStrong : p.lineStrong;
  const bg = state === 'active' ? p.selectBg : state === 'wrong' ? p.badBg : state === 'right' || state === 'shown' ? p.okBg : p.page;
  const color = state === 'wrong' ? p.badText : state === 'right' || state === 'shown' ? p.okText : p.ink;
  const said = state === 'wrong' ? ', incorrect' : state === 'right' ? ', correct' : state === 'shown' ? ', the right value' : '';
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${name}: ${label ?? 'empty'}${said}`}
        accessibilityHint={compact && !disabled && label ? 'Clears this value' : undefined}
        accessibilityState={{ selected: state === 'active', disabled }}
        disabled={disabled}
        onPress={onPress}
        hitSlop={4}
        style={[styles.box, compact && styles.compactBox, { borderColor: border, backgroundColor: bg, borderStyle: label === null && state !== 'active' ? 'dashed' : 'solid' }]}
      >
        <Text style={[styles.boxText, { color: label ? color : p.faint }]}>{label ?? name}</Text>
      </Pressable>
      {(state === 'wrong' || state === 'right') && (
        <View style={styles.boxMark} pointerEvents="none">
          <Mark kind={state === 'right' ? 'ok' : 'bad'} color={state === 'right' ? p.ok : p.bad} size={14} />
        </View>
      )}
    </View>
  );
}

/** A value to place. Once placed it leaves a dashed gap, so the row does not jump. */
function ChipCard({ label, cue, used, dim, disabled, onPress, compact }: { label: string; cue?: {id: string; text: string}; used: boolean; dim: boolean; disabled: boolean; onPress: () => void; compact: boolean }) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={used ? `${label}, placed` : label}
      accessibilityHint={used && !disabled ? 'Clears this value from the equation' : cue?.text}
      aria-describedby={Platform.OS === 'web' ? cue?.id : undefined}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        compact && styles.compactChip,
        used ? { borderColor: p.line, borderStyle: 'dashed', backgroundColor: p.page } : { borderColor: p.line, backgroundColor: pressed ? p.selectBg : p.page, borderBottomWidth: disabled ? 2 : 2 + LIP },
      ]}
    >
      <Text style={[styles.chipText, desk?.answer, { color: used && !disabled ? p.muted : used || dim ? p.faint : p.ink, opacity: used && disabled ? 0.5 : 1 }]} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fillFooter: { gap: 7 },
  equationConfirmed: { fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 20, textAlign: 'center' },
  block: { gap: 12 },
  sub: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 23 },
  sheet: { borderWidth: 1, borderRadius: radius.m, paddingHorizontal: 14, paddingVertical: 18, gap: 14 },
  equation: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
  eqText: { fontFamily: font.display, fontSize: 24, lineHeight: 32 },
  glue: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  box: { minWidth: touch, minHeight: touch, borderWidth: 2, borderRadius: radius.s, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  boxText: { fontFamily: font.display, fontSize: 20 },
  boxMark: { position: 'absolute', top: -7, right: -7 },
  resultLine: { alignSelf: 'stretch' },
  result: { fontFamily: font.display, fontSize: 28, lineHeight: 34, textAlign: 'center' },
  unitCue: { width: '100%', fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22, textAlign: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center' },
  chip: { minHeight: touch + 6, minWidth: 64, borderWidth: 2, borderRadius: radius.m, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontFamily: font.bodyMedium, fontSize: 17 },
  compactSheet: { paddingHorizontal: 8, paddingVertical: 12 },
  compactGap: { gap: 5 },
  compactBox: { paddingHorizontal: 5 },
  compactChip: { minWidth: 58, paddingHorizontal: 11 },
});
