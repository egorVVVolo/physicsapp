// A graded question: answer cards (choice) or tap targets on the figure (tapFig).
// After Check, the footer reports the reason, then offers the next action.
// A retry gets a hint; the last miss shows the answer and is recorded as revealed.
import { BandWorkQuestion, bandMethods } from '../materials/BandWorkQuestion';
import { MidpointPull } from '@/lesson/materials/MidpointPull';
import { EvidenceComparison } from '@/lesson/motion/EvidenceComparison';
import { MotionEvidenceFigure } from '@/lesson/motion/MotionEvidenceFigure';
import { useMemo, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { shortFluidsChoice } from '@/content/fluids-display';
import type { Fig, Option, OptionQuestion } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { resumeQuestion } from '@/session/question-resume';
import { revealed } from '@/session/reveal';
import { shuffled } from '@/session/shuffle';
import { outcomeOf, STORY_TRIES, type Outcome, type Phase } from '@/session/logic';
import { useLessonType } from '../reading';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius } from '@/theme/tokens';
import { OptionCard, OptionList, VerdictFooter, type CardState, type Verdict } from '@/ui/parts';
import { verdictCopy } from '@/ui/verdict-copy';
import { asAnswerSentence } from '@/ui/answer-explanation';
import { feedback } from '@/ui/feedback';
import { useRightSound } from '../puzzle';
import { Frame } from '../Frame';
import { CheckButton } from './CheckButton';
import { Body, Instruction, Prompt } from '../text';

type Props = {
  questionKey?: string;
  screen: OptionQuestion;
  figN: number;
  phase: Phase;
  /** For a revisit: what the learner predicted earlier. */
  earlierPick?: Option;
  diagram?: ReactNode;
  restoredMisses?: readonly string[];
  restoredOutcome?: Outcome;
  onOutcome: (o: Outcome) => void;
  /** Every wrong Check, with the option picked. */
  onWrong: (optionId: string) => void;
  onNext: () => void;
};

type Status = 'answering' | 'retry' | 'right' | 'revealed';

// On these short-phone reviews the disabled option stack is taller than
// a whole page. Use the authored key (Practice salts the local screen ID).
const energyReviews = new Set([
  'work/mover', 'work/transfer', 'work/joule', 'ke-gpe/ke10', 'ke-gpe/van',
  'ke-gpe/half-speed', 'conservation/drop', 'conservation/ramps',
  'power/per-second', 'power/lift-power',
]);

const materialsReviews = new Set([
  'hooke/pull', 'hooke/coils', 'young/strain', 'young/long-thin', 'young/halved',
  'material-graphs/load', 'material-graphs/describe',
  'strain-energy/curve', 'strain-energy/softer', 'strain-energy/band',
]);

export function QuestionView({ screen, questionKey, figN, phase, earlierPick, diagram, restoredMisses, restoredOutcome, onOutcome, onWrong, onNext }: Props) {
  const { palette: p } = useTheme();
  const desk = useLessonType();
  const { width, height, fontScale } = useWindowDimensions();
  const [initial] = useState(() => resumeQuestion(screen.options, restoredMisses, restoredOutcome, phase));
  const recover = useRef(initial.status === 'revealed' && restoredOutcome === undefined);
  const [sel, setSel] = useState(initial.selected);
  const [wrong, setWrong] = useState(initial.wrong); // ids missed so far
  const [status, setStatus] = useState<Status>(initial.status);
  const right = useMemo(() => screen.options.find((o) => o.correct)!, [screen]);
  // Choice cards in a fixed per-screen order; tapFig options are places on the figure, so they keep theirs.
  const shown = useMemo(() => (screen.kind === 'choice' ? shuffled(screen.options, screen.id) : screen.options), [screen]);
  const playRight = useRightSound(screen.id);
  const tries = phase === 'check' ? 1 : STORY_TRIES;
  const locked = status === 'right' || status === 'revealed';

  const check = () => {
    if (!sel || status !== 'answering' || wrong.includes(sel)) return;
    if (sel === right.id) {
      playRight();
      onOutcome(outcomeOf(wrong.length, phase));
      setStatus('right');
      return;
    }
    feedback.wrong();
    onWrong(sel);
    const missed = [...wrong, sel];
    setWrong(missed);
    if (missed.length >= tries) {
      onOutcome(outcomeOf(missed.length, phase));
      setStatus('revealed');
    } else setStatus('retry');
  };

  const stateOf = (id: string): CardState => {
    if (locked && id === right.id) return 'right';
    if (wrong.includes(id)) return status === 'retry' && id === sel ? 'wrong' : locked && id === sel ? 'wrong' : 'dim';
    if (locked) return 'dim';
    return sel === id ? 'selected' : 'idle';
  };

  let verdict: Verdict | null = null;
  if (status === 'right') verdict = { tone: 'ok', title: 'Correct!', why: screen.why };
  if (status === 'retry') verdict = { tone: 'bad', title: 'Not quite', text: screen.options.find((o) => o.id === sel)?.hint ?? 'Look again and try once more.' };
  if (status === 'revealed') verdict = { tone: 'bad', status: 'shown', title: 'Not quite', text: asAnswerSentence(`The answer is: ${right.label}`), why: screen.why };

  const shortPhone = width <= 520 && height <= 680;
  const shortFlow = shortPhone && screen.kind === 'tapFig' && questionKey === 'viscosity/flowTap';
  if (shortPhone && verdict && status !== 'answering') {
    const line = shortFluidsChoice(questionKey, status === 'revealed' ? { status, label: right.label } : { status });
    if (line) verdict = status === 'retry' ? { ...verdict, text: line } : { ...verdict, text: undefined, lead: line };
  }

  // Keep the five measured points in view. No new point is identified as
  // right while the pupil can still revise their choice.
  if (shortPhone && verdict && status === 'retry' && questionKey === 'material-graphs/elastic-limit') {
    const clue = sel === 'P' ? 'P marks the proportional limit.'
      : sel === 'Y' ? 'Yield is past the elastic limit.'
      : sel === 'U' ? 'At peak stress the wire has yielded.' : undefined;
    if (clue) verdict = { ...verdict, text: clue };
  }

  const pulleyReview = verdict && width <= 520 && height <= 680 && screen.kind === 'choice'
    && screen.id.split('|', 1)[0] === 'lab-a' && screen.fig?.kind === 'pulley';
  if (pulleyReview && verdict && locked) {
    // The checked figure and recap show the value. Keep the one-line reason
    // adjacent to them, including after a revealed answer.
    verdict = { ...verdict, text: undefined, lead: 'Same size, different directions.' };
  }

  const sheetButton =
    status === 'retry'
      ? {
          label: 'Try again',
          onPress: () => {
            setSel(null);
            setStatus('answering');
          },
        }
      : {
          label: 'Continue',
          onPress: () => {
            // Recover an interrupted final miss once, without regrading already saved verdicts.
            if (recover.current) {
              recover.current = false;
              if (restoredOutcome === undefined) onOutcome('revealed');
            }
            onNext();
          },
        };

  const tapMarks: Record<string, 'right' | 'wrong'> = {};
  if (screen.kind === 'tapFig') {
    // On a retry the rejected target still cannot be picked. Keep its
    // checked error visible without identifying any untried target as correct.
    if (status === 'answering') {
      for (const id of wrong) if (id !== right.id) tapMarks[id] = 'wrong';
    }
    if (locked) tapMarks[right.id] = 'right';
    if ((status === 'retry' || status === 'revealed') && sel && sel !== right.id) tapMarks[sel] = 'wrong';
  }
  const picked = screen.options.find((o) => o.id === sel);
  const bandCurve = questionKey === 'strain-energy/curve' && screen.kind === 'choice';
  if (bandCurve && status === 'answering') {
    return <Frame key="band-work" center settleOnOpen stillContent footer={<CheckButton onPress={check} disabled={!sel} />}>
      <BandWorkQuestion>
        <OptionList columns={2} accessibilityLabel="Choose a method for finding the work done">
          {shown.map(o => <OptionCard key={o.id} compact label={bandMethods[o.id] ?? o.label}
            spokenLabel={bandMethods[o.id] ? bandMethods[o.id] + ' — ' + o.label : o.label} state={stateOf(o.id)} checked={sel === o.id} disabled={wrong.includes(o.id)}
            onPress={() => { if (sel !== o.id && !wrong.includes(o.id)) { feedback.pick(); setSel(o.id); } }} />)}
        </OptionList>
      </BandWorkQuestion>
    </Frame>;
  }
  // At the marked coil the comparison is tension versus weight, not force
  // versus extension. Keep this one diagram with the four magnitudes; reuse
  // the normal shuffled options, Check handler, evidence and outcome records.
  if (questionKey === 'hooke/pull' && screen.kind === 'choice' && screen.fig?.kind === 'spring') {
    const spring = screen.fig.springs[0];
    const action = <CheckButton onPress={check} disabled={!sel || status !== 'answering'}/>;
    return <Frame key="midpoint-pull" settleOnOpen footer={verdict ? null : action}
      answerFooter={verdict && <VerdictFooter condense previewWhy={false}
        verdict={verdict} button={sheetButton} />}>
      <View style={styles.arrowTask}>
        <Prompt compact={shortPhone}>Upward pull at the mark?</Prompt>
        <MidpointPull weight={spring.load} checked={locked}/>
        {status === 'answering' ? <>
          <Instruction>The spring is at rest. Ignore its mass.</Instruction>
          <OptionList columns={2} accessibilityLabel="Upward pull at the marked midpoint">
            {shown.map(o => <OptionCard key={o.id} compact label={o.label.split(':')[0]} state={stateOf(o.id)}
              checked={sel === o.id} disabled={wrong.includes(o.id)}
              onPress={() => {
                if (o.id === sel || wrong.includes(o.id)) return;
                feedback.pick(); setSel(o.id);
              }}/>)}
          </OptionList>
        </> : picked && <Body>{`**Your choice:** ${picked.label.split(':')[0]}`}</Body>}
      </View>
    </Frame>;
  }
  const materialReview = !!questionKey && materialsReviews.has(questionKey);
  if (verdict && shortPhone && screen.kind === 'choice' && questionKey && (energyReviews.has(questionKey) || materialReview)) {
    // Keep the actual selection and the original hint on the first miss.
    // Only a final answer unlocks the correct label and worked explanation.
    // Offset Sheet's −12 margin inside the modal's narrower content column.
    return <Frame key={materialReview ? "materials-review" : "energy-review"} center footer={null} answerFooter={<VerdictFooter condense previewWhy={!materialReview}
      verdict={locked ? { ...verdict, text: undefined } : verdict} button={sheetButton}
      announcement={locked && materialReview ? 'Correct answer: ' + right.label : undefined}
      explanation={locked && screen.fig ? <View style={{ paddingHorizontal: 12 }}>
        <Sheet fig={revealed(screen.fig)} n={figN} />
      </View> : undefined} />}>
      {picked && picked.id !== right.id && <Body>{`**Your answer:** ${picked.label}`}</Body>}
      {locked && <Body>{`**Correct answer:** ${right.label}`}</Body>}
    </Frame>;
  }
  // The checked drawing already carries the measured answer. Keep it with
  // the pupil's wrong units and the hint rather than paging through inert options.
  const momentumChoice = questionKey === 'momentum/first-p' && screen.kind === 'choice';
  const momentumRecap = Math.min(width, height) <= 600 && !!verdict && momentumChoice;
  // The drawing already labels 1.20 kg m/s. Keep the one-line rule on
  // the receipt and put the full substitution behind the original Why?.
  if (momentumRecap && verdict && locked) {
    verdict = { ...verdict, text: 'Multiply mass by signed velocity.' };
  }
  // Four short, comparable quantities fit beside one readout; longer answer
  // prose and enlarged system type keep the ordinary single column.
  const momentumColumns = momentumChoice && width >= 320 && width <= 520 && fontScale <= 1.15;
  const mechanics = questionKey && /^(free-body|f-ma|normal-reaction|terminal-velocity|momentum|collisions|moments|balance)\//.test(questionKey);
  const motionChoice = questionKey && /^(average-speed|distance-direction|position-graph|velocity-graph|another-seat|constant-acceleration|measuring-g|adding-vectors|one-clock|motion-workout|acceleration-graph-pilot)\//.test(questionKey);
  if (shortPhone && !momentumRecap && (mechanics || motionChoice) && verdict && screen.kind === 'choice') {
    // At 320pt a read-only option stack can exceed the viewport by 190pt.
    // Explain the learner's choice instead, with checked evidence in Why.
    const reason = locked ? verdictCopy({ ...verdict, text: undefined }, 'settled').summary : verdict.text;
    const drawing = locked && screen.fig && <View style={{ paddingHorizontal: 12 }}>
      <Sheet fig={revealed(screen.fig)} n={figN} />
    </View>;
    // Keep the checked photo and its source graph together, still switchable.
    // Retry must never mount a checked comparison or disclose a correct answer.
    const evidence = locked && (screen.checkedEvidence && drawing
      ? <EvidenceComparison id={screen.checkedEvidence} original={drawing} />
      : drawing || diagram || (screen.evidence && <MotionEvidenceFigure id={screen.evidence} />));
    return <Frame key="choice-review" center footer={null} answerFooter={<VerdictFooter condense previewWhy={false}
      verdict={{ ...verdict, text: undefined }} button={sheetButton} explanation={evidence}
      announcement={status === 'revealed' ? [asAnswerSentence('Correct answer: ' + right.label), reason].filter(Boolean).join(' ') : reason} />}>
      {picked && picked.id !== right.id && <Body>{`**Your answer:** ${picked.label}`}</Body>}
      {locked && <Body>{`**Correct answer:** ${right.label}`}</Body>}
      {reason && <Body>{reason}</Body>}
    </Frame>;
  }
  const momentTarget = questionKey === 'moments/pole-x' ? 'Tap the lever arm about the wall pivot.'
    : questionKey === 'balance/beam-cg' ? 'Uniform beam: tap where its weight acts.' : null;
  // A named point only means something beside its loading curve. Keep the
  // unloading evidence (which the curve alone cannot give) on the same sheet.
  const materialTarget = questionKey === 'material-graphs/elastic-limit'
    ? { question: 'Where is the elastic limit?', cue: 'Unloading tests: full recovery ends between P and Y.' }
    : questionKey === 'material-graphs/uts'
      ? { question: 'Where is the tensile force largest?', cue: 'Compare stress at the same original area.' }
      : null;
  const guidedArrow = screen.kind === 'tapFig' &&
    (questionKey === 'free-body/wall' || questionKey === 'normal-reaction/slowing' || !!momentTarget || !!materialTarget);
  const fig = screen.fig && (
    <Sheet
      fig={locked ? revealed(screen.fig) : screen.fig}
      n={figN}
      caption={materialTarget ? (status === 'answering' ? materialTarget.cue : '') : guidedArrow && (status === 'answering' || momentTarget) ? '' : undefined}
      tap={
        screen.kind === 'tapFig'
          ? {
              selected: sel,
              marks: tapMarks,
              disabled: status !== 'answering',
              onTap: (id) => {
                if (status !== 'answering' || id === sel || wrong.includes(id)) return;
                feedback.pick();
                setSel(id);
              },
            }
          : undefined
      }
    />
  );

  if (shortPhone && (mechanics || materialTarget) && verdict && screen.kind === 'tapFig' && fig) {
    // Keep the checked arrow visible. Retrying restores the question and
    // earlier rejection; do not identify the right arrow before that.
    if (screen.fig.kind === 'lift') {
      verdict = locked ? { ...verdict, text: undefined, lead: 'Up but slowing: N is less than W.' }
        : { ...verdict, text: sel === 'equal' ? 'Equal forces mean a = 0.' : 'Would this make it slow down?' };
    }
    return <Frame key="arrow-review" center footer={null} answerFooter={<VerdictFooter verdict={verdict} button={sheetButton} />}>
      {fig}
    </Frame>;
  }

  if (guidedArrow && status === 'answering' && fig) {
    // Keep the question and its selectable marks together, rather than
    // making the learner tap before they know what the marks mean.
    return <Frame key="guided-arrow" settleOnOpen footer={<CheckButton onPress={check} disabled={!sel} />}>
      <View style={styles.arrowTask}>
        <Prompt compact={(!!momentTarget || !!materialTarget) && shortPhone}>{materialTarget?.question ?? momentTarget ?? screen.prompt}</Prompt>
        {fig}
      </View>
    </Frame>;
  }

  // Keep the authored speed and its unit. At 320pt the longer stem pushes
  // all four choices onto a second page in both the lesson and Practice.
  const prompt = shortPhone && questionKey === 'average-speed/recall-scale-trip'
    ? screen.prompt.replace('Its next trip covers twice the distance in three times the time. What is its new average speed?',
        'It flies twice as far in three times as long. New average speed?')
    : screen.prompt;

  return (
    <Frame
      scrollToTop={shortFlow && status === 'answering' && wrong.length > 0 ? wrong.length : undefined}
      fig={locked && screen.kind === 'choice' && screen.checkedEvidence && fig
        ? <EvidenceComparison id={screen.checkedEvidence} original={fig} /> : fig}
      figFirst={revealsAfterCheck(screen.fig) || (screen.kind === 'choice' && !!screen.checkedEvidence)}
      footer={<CheckButton onPress={check} disabled={!sel || status !== 'answering'} />}
      answerFooter={verdict ? <VerdictFooter condense={momentumRecap} verdict={verdict} button={sheetButton} /> : null}
    >
      {momentumRecap && picked && picked.id !== right.id && <Body>{`**Your answer:** ${picked.label}`}</Body>}
      {!momentumRecap && <Prompt>{prompt}</Prompt>}
      {!momentumRecap && (diagram ?? (screen.kind === 'choice' && screen.evidence ? <MotionEvidenceFigure id={screen.evidence} /> : null))}
      {!momentumRecap && earlierPick && (
        <View style={[styles.earlier, { backgroundColor: p.paper }]}>
          <Text style={[styles.earlierText, desk?.cue, { color: p.muted }]}>{desk ? 'Your prediction: ' : 'You said earlier: '}{midSentence(earlierPick.label)}</Text>
        </View>
      )}
      {!momentumRecap && screen.kind === 'tapFig' && (status === 'answering'
        ? <Instruction>{screen.instruction}</Instruction>
        : screen.fig.kind === 'beam' && <Instruction>Where does the beam’s own weight act?</Instruction>)}
      {momentumRecap ? null : pulleyReview ? (
        <Instruction>{locked ? `Acceleration: ${right.label}` : `Your answer: ${picked?.label ?? ''}`}</Instruction>
      ) : screen.kind === 'choice' ? (
        <OptionList columns={momentumColumns ? 2 : undefined}>
          {shown.map((o) => (
            <OptionCard
              key={o.id}
              label={o.label}
              compact={momentumColumns}
              state={stateOf(o.id)} checked={sel === o.id}
              disabled={status !== 'answering' || wrong.includes(o.id)}
              onPress={() => {
                if (o.id === sel || status !== 'answering' || wrong.includes(o.id)) return;
                feedback.pick();
                setSel(o.id);
              }}
            />
          ))}
        </OptionList>
      ) : (
        (!desk || picked) && <Text style={[styles.pickedLine, desk?.answer, { color: picked ? p.ink : p.faint }]}>{picked ? `Your answer: ${picked.label}` : 'Nothing picked yet'}</Text>
      )}
    </Frame>
  );
}

/** True when the figure shows something new once answered (a flight that plays, the number on the scales): keep it in view. */
function revealsAfterCheck(fig: Fig | undefined): boolean {
  return (
    (fig?.kind === 'throw' && fig.play === 'afterCheck') ||
    (fig?.kind === 'lift' && fig.reading === 'afterCheck') ||
    (fig?.kind === 'road' && fig.play === 'afterCheck') ||
    (fig?.kind === 'equations' && fig.leftOut === 'afterCheck') ||
    (fig?.kind === 'graph' && (fig.areas ?? []).some((area) => area.value === 'afterCheck')) ||
    (fig?.kind === 'track' && fig.disp === 'afterCheck') ||
    (fig?.kind === 'vectors' && (fig.resultant === 'afterCheck' || fig.angle === 'afterCheck')) ||
    (fig?.kind === 'sledge' && (fig.forward === 'afterCheck' || fig.up === 'afterCheck')) ||
    (fig?.kind === 'hill' && (fig.along === 'afterCheck' || fig.into === 'afterCheck')) ||
    (fig?.kind === 'resolve' && fig.answer === 'afterCheck') ||
    (fig?.kind === 'crate' && ((fig.ask ?? []).some((a) => a.answer === 'afterCheck') || fig.fbdAfterCheck === true || fig.accel === 'afterCheck')) ||
    (fig?.kind === 'pulley' && (fig.play === 'afterCheck' || fig.tension === 'afterCheck' || fig.accel === 'afterCheck')) ||
    (fig?.kind === 'fall' && (fig.askD === 'afterCheck' || fig.speeds === 'afterCheck')) ||
    (fig?.kind === 'ladder' && fig.askF === 'afterCheck') ||
    (fig?.kind === 'wall' && (fig.p === 'afterCheck' || fig.ledger === 'afterCheck')) ||
    (fig?.kind === 'bodies' && (fig.p === 'afterCheck' || fig.total === 'afterCheck')) ||
    (fig?.kind === 'collide' && (fig.play === 'afterCheck' || fig.ledger === 'afterCheck')) ||
    (fig?.kind === 'spanner' && (fig.perp === 'afterCheck' || fig.moment === 'afterCheck')) ||
    (fig?.kind === 'pole' && fig.moment === 'afterCheck') ||
    (fig?.kind === 'bar' && fig.moments === 'afterCheck') ||
    (fig?.kind === 'beam' && fig.answer === 'afterCheck') ||
    (fig?.kind === 'broom' && fig.pieces === 'afterCheck') ||
    (fig?.kind === 'platform' && fig.work === 'afterCheck') ||
    (fig?.kind === 'ramp' && fig.push === 'afterCheck') ||
    (fig?.kind === 'kinetic' && (fig.square === 'afterCheck' || fig.energy === 'afterCheck')) ||
    (fig?.kind === 'cliff' && fig.landing === 'afterCheck') ||
    (fig?.kind === 'slide' && (fig.heat === 'afterCheck' || fig.friction === 'afterCheck')) ||
    (fig?.kind === 'ride' && fig.power === 'afterCheck') ||
    (fig?.kind === 'winch' && (fig.useful === 'afterCheck' || fig.efficiency === 'afterCheck')) ||
    (fig?.kind === 'tank' && (fig.drop === 'afterCheck' || fig.pushed === 'afterCheck')) ||
    (fig?.kind === 'dunk' && (fig.reading === 'afterCheck' || fig.overflow === 'afterCheck')) ||
    (fig?.kind === 'tube' && (fig.play === 'afterCheck' || fig.ask === 'afterCheck')) ||
    (fig?.kind === 'material' && fig.unload === 'afterCheck') ||
    (fig?.kind === 'launcher' && (fig.ask === 'afterCheck' || fig.speed === 'afterCheck')) ||
    (fig?.kind === 'wire' && (fig.ask?.hide === 'afterCheck' || fig.stretch === 'afterCheck')) ||
    (fig?.kind === 'spring' && (fig.ask?.hide === 'afterCheck' || fig.springs.some((s) => s.hung === 'afterCheck' || s.pull === 'afterCheck'))) ||
    (fig?.kind === 'bench' && (fig.play === 'afterCheck' || fig.range === 'afterCheck')) ||
    (fig?.kind === 'kick' && (fig.play === 'afterCheck' || fig.path === 'afterCheck' || fig.range === 'afterCheck' || fig.height === 'afterCheck' || fig.topV === 'afterCheck'))
  );
}

/** The people in the lessons' stories: an option that starts with one keeps its capital ("Omar: his pull…"). */
const NAMES = new Set(['Mia', 'Leo', 'Ana', 'Ben', 'Zoe', 'Kai', 'Rose', 'Nadia', 'Omar', 'Ella', 'Noor', 'Dana', 'Tariq', 'Zara', 'Theo', 'Iris', 'Hugo', 'Bo', 'Momo', 'Ines', 'Ravi', 'Priya', 'Tom', 'Maya', 'Joel', 'Dev', 'Sana', 'Bruno', 'Pia', 'Jonas']);

/** An option label continued after "Your prediction:": lower-case first letter, except for "I" and names ("Mia's"). */
function midSentence(label: string): string {
  const firstWord = label.split(' ')[0];
  if (/^I('|$)/.test(firstWord) || /^[A-Z][a-z]*'s\b/.test(firstWord) || NAMES.has(firstWord.replace(/[:,]$/, ''))) return label;
  return label.charAt(0).toLowerCase() + label.slice(1);
}


const styles = StyleSheet.create({
  arrowTask: { gap: 4 },
  earlier: { borderRadius: radius.s, paddingHorizontal: 14, paddingVertical: 10, alignSelf: 'flex-start', marginTop: -6 },
  earlierText: { fontFamily: font.bodyMedium, fontSize: 15 },
  pickedLine: { fontFamily: font.bodyMedium, fontSize: 16, textAlign: 'center' },
});
