import { MotionEvidenceFigure } from '@/lesson/motion/MotionEvidenceFigure';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, TextInput, View, useWindowDimensions } from 'react-native';
import type { ChallengeScreen } from '@/content/types';
import type { MotionResponseProjection } from '@/content/motion/response-display';
import { Sheet } from '@/figures/Sheet';
import { outcomeOf, type Outcome, type Phase } from '@/session/logic';
import { checkMeasurement, hasMissingOrDifferentUnit, readMeasurement, responseMissCue, sameMeasurement } from '@/session/measurement';
import { restoreResponseDraft, writeResponseDraft } from '@/session/response-draft';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton, VerdictFooter, type Verdict } from '@/ui/parts';
import { feedback } from '@/ui/feedback';
import { answerExplanation, shownMeasurement } from '@/ui/answer-explanation';
import { Frame } from '../Frame';
import { useRightSound } from '../puzzle';
import { Body, Instruction, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { LessonCalculator } from './LessonCalculator';
import { BrakingFormula, type BrakingFormulaDraft } from './BrakingFormula';
import { useRouter } from 'expo-router';
import { useTutorAttempt } from '@/tutor/AttemptContext';
import { gateResponseHint } from '@/physics/braking-formula';
import { WorkoutInspectionClock, workoutResponseBrief } from './WorkoutFigures';
import { CurvedBrakeWhy } from './CurvedBrakeEvidence';
import { OvertakeWhy } from './OvertakeWhy';
import { checkedOvertakeEvidence, restoredOvertakeEvidence } from './overtake-review';

export function ChallengeView({screen,onNext}:{screen:ChallengeScreen;onNext:()=>void}){
  const [hint,setHint]=useState(false),[shown,setShown]=useState(false);
  return <Frame footer={<MainButton label={shown?'Continue':'Skip challenge'} onPress={onNext}/>}>
    <Title>Optional challenge</Title><Prompt>{screen.prompt}</Prompt>
    {!shown&&<View style={{gap:10}}>{hint?<Body>{screen.hint}</Body>:<ToolButton label="One hint" onPress={()=>setHint(true)}/>}
      <ToolButton label="Show reasoning" onPress={()=>setShown(true)}/></View>}
    {shown&&<Body>{screen.solution}</Body>}
  </Frame>;
}
type Props = {screen:MotionResponseProjection;figN:number;phase:Phase;onOutcome:(o:Outcome)=>void;onWrong:(v:string)=>void;onNext:()=>void;
  question?: ReactNode; diagram?: ReactNode; restored?:Outcome;draft?:string;onDraft?:(text:string)=>void;onCompare?:()=>void;attempts?:number;lastWrong?:string};
export function ResponseView({screen,figN,phase,onOutcome,onWrong,onNext,restored,draft,onDraft,onCompare,attempts=0,lastWrong,question,diagram}:Props){
  const written = 'criterion' in screen.answer;
  const curvedBrake = written && screen.evidence === 'curved-brake-evidence';
  const braking = !written && screen.workbench === 'braking-exit';
  const keepWorkingBehindWhy = braking || Boolean(screen.missCues);
  const [building, setBuilding] = useState(false);
  const tutor = useTutorAttempt();
  const router = useRouter();
  const [formula, setFormula] = useState<BrakingFormulaDraft>({ values: {} });
  const fromWorkbench = useRef(false);
  const answerUnit = 'unit' in screen.answer ? screen.answer.unit : null;
  const [initial] = useState(() => restoreResponseDraft({ saved: draft, written, restored, attempts, phase }));
  const [entry, setEntry] = useState(initial.text);
  const [result, setResult] = useState<Outcome | undefined>(restored ?? initial.recovered);
  const [overtakeEvidence, setOvertakeEvidence] = useState(() =>
    restoredOvertakeEvidence(screen, result, initial.text, lastWrong));
  const [tries, setTries] = useState(attempts);
  const [compare, setCompare] = useState(initial.compared);
  const [hint, setHint] = useState(initial.hint);
  const [checkedMiss, setCheckedMiss] = useState(() => lastWrong ?? (attempts ? initial.text.trim() : undefined));
  // A crash between saving the final miss and saving its outcome must not grant an extra try.
  const recoverySaved = useRef(false);
  useEffect(() => {
    if (!initial.recovered || restored !== undefined || recoverySaved.current) return;
    recoverySaved.current = true;
    onOutcome(initial.recovered);
  }, [initial.recovered, onOutcome, restored]);
  const { palette: p } = useTheme();
  const { width, height } = useWindowDimensions();
  const phone = width <= 520;
  const playRight = useRightSound(screen.id);
  const submitted = useRef(compare);
  const settled = useRef(result !== undefined);
  const raw = entry.trim();
  const malformed = !written && !result && !!raw && readMeasurement(raw) === undefined;
  const formatHint = malformed && !/^[+−-]?[.,]?$/.test(raw) ? 'Enter a number followed by its unit.' : undefined;
  // The cue belongs to a checked value, not to the next draft. Formatting the
  // same measurement differently must not spend the learner's final attempt.
  const unchanged = hint && !result && checkedMiss !== undefined && sameMeasurement(raw, checkedMiss);
  const disabled = !result && (!raw || malformed || unchanged || (written && compare));

  function edit(text: string) {
    if (settled.current || (written && submitted.current)) return;
    submitted.current = false;
    setEntry(text);
    onDraft?.(writeResponseDraft(text, false));
  }

  const finish = (o: Outcome, checkedEntry?: string) => {
    if (settled.current) return;
    settled.current = true;
    if (written) feedback.pick();
    if (screen.workedExperiment === 'overtake') setOvertakeEvidence(checkedOvertakeEvidence(screen, o, checkedEntry));
    setResult(o);
    onOutcome(o);
  };
  function submit() {
    if (result) return onNext();
    if (disabled || submitted.current || settled.current) return;
    submitted.current = true;
    Keyboard.dismiss();
    if ('criterion' in screen.answer) {
      onDraft?.(writeResponseDraft(entry, true));
      onCompare?.();
      setCompare(true);
      return;
    }
    onDraft?.(writeResponseDraft(entry, false));
    if (checkMeasurement(entry, screen.answer)) {
      playRight();
      finish(tries ? 'assisted' : 'independent', raw);
      return;
    }
    feedback.wrong();
    setCheckedMiss(raw);
    onWrong(raw);
    setTries(tries + 1);
    if (outcomeOf(tries + 1, phase) === 'assisted') {
      setHint(true);
      return;
    }
    finish('revealed', raw);
  }
  const marks = phase === 'check' ? ` · ${result === 'independent' ? '1/1' : '0/1'}` : '';
  const reference = result === 'revealed' && 'unit' in screen.answer
    ? shownMeasurement(screen.answer, screen.prompt, answerExplanation(screen.why, screen.feedback).reason) : undefined;
  const effectiveHint = () => {
    const checkedEntry = checkedMiss ?? entry;
    if (answerUnit && hasMissingOrDifferentUnit(checkedEntry, answerUnit)) return `Use the requested unit: ${answerUnit}.`;
    const cue = braking ? gateResponseHint(checkedEntry) : responseMissCue(screen, checkedEntry);
    return cue ?? screen.hint;
  };
  const passEvidence = result && overtakeEvidence;
  const verdict: Verdict | undefined = result ? {
    tone: written ? 'neutral' : result === 'revealed' ? 'bad' : 'ok',
    // The grade is final even when the solution is still behind Why?.
    status: written ? 'self-assessed' : result !== 'revealed' ? 'correct' : keepWorkingBehindWhy ? 'incorrect' : 'shown',
    title: (written ? 'Self-assessed' : result === 'revealed' ? 'Not correct' : result === 'assisted' ? 'Correct on retry' : 'Correct') + marks,
    text: keepWorkingBehindWhy ? (result === 'revealed' ? effectiveHint() : screen.feedback) : reference,
    // These illustrations carry the reasoning on the first Why page.
    why: curvedBrake || passEvidence ? undefined : screen.why,
    lead: screen.feedback,
  } : unchanged ? {
    tone: 'bad', title: 'Not quite',
    text: effectiveHint(),
  } : undefined;
  function openTutor() {
    if (!tutor || !braking || !verdict) return;
    Keyboard.dismiss();
    tutor.setAttempt({
      status: result && result !== 'revealed' ? 'correct' : 'incorrect',
      equation: formula.equation,
      values: { ...formula.values },
      answer: entry,
    });
    router.navigate('/tutor-attempt');
  }
  const label = result ? 'Continue' : written ? 'Compare with mark point' : hint ? 'Check again' : 'Check answer';
  if (building && braking && answerUnit && !result) {
    return <Frame key="formula" footer={<MainButton label="Back to answer" onPress={() => setBuilding(false)} />}>
      <View style={{gap: 4}}>
        <Title>Build a formula</Title>
        <Body>8 m/s on entry. The cart slows at 2 m/s² over 4 m.</Body>
      </View>
      <BrakingFormula draft={formula} onChange={next => {
        setFormula(next);
        if (!fromWorkbench.current) return;
        fromWorkbench.current = false;
        edit('');
      }} onCalculate={value => {
        fromWorkbench.current = true;
        edit(value + ' ' + answerUnit);
        setBuilding(false);
      }}/>
    </Frame>;
  }
  // Practice salts a screen ID with the day. Keep the same evidence there.
  const [authoredId] = screen.id.split('|', 1);
  // Arithmetic is incidental to these checks. The scratchpad never receives
  // a worked expression, unit, or callback into the learner's response.
  const scratch = !written && !!answerUnit && !braking && (
    (authoredId === 'westbound-gate' && screen.evidence === 'westbound-gates') ||
    (authoredId === 'fit' && screen.evidence === 'drop-fit-points') ||
    (authoredId === 'runway-clearance' && screen.evidence === 'runway-side-view') ||
    (authoredId === 'cp1-raw-g' && !!diagram)
  );
  const inspection = authoredId === 'inspection' && !written && !question && !diagram;
  const workoutBrief = (inspection || diagram || screen.evidence === 'runway-side-view') ? workoutResponseBrief(authoredId, Boolean(result)) : undefined;
  // Prompt stays beside its field whenever they fit. Never put a long prompt
  // and a field inside a single unbreakable block above an expanded verdict.
  // The chosen train positions, the submitted value and the cue should stay
  // together on a short phone. Only the repeated prompt can go after grading.
  const stationReceipt = result && screen.evidence === 'station-frames' && height < 720 && !question && !diagram;
  const splitPrompt = phone && !curvedBrake && !workoutBrief && (!written || (result && !question));
  const fieldBorder = formatHint || unchanged || (!written && result === 'revealed') ? p.bad
    : result && !written ? p.ok : p.lineStrong;
  const entryField = <TextInput accessibilityLabel={written?'Your explanation':'Value and unit'} value={entry} onChangeText={text => {
      fromWorkbench.current = false;
      edit(text);
    }}
    editable={!result&&(!written||!compare)} placeholder={written?'Write your explanation…':'Value and unit'} placeholderTextColor={p.muted}
    aria-invalid={malformed} accessibilityHint={formatHint}
    autoCapitalize="none" autoCorrect={written} multiline={written}
    style={[{color:p.ink,backgroundColor:p.paper,borderColor:fieldBorder,borderWidth:1.5,borderRadius:12,padding:14,minHeight:written?110:52,fontFamily:font.body,fontSize:18,textAlignVertical:'top'},
      scratch && {flex:1,minWidth:0}]}/>;
  const rubric = compare && 'criterion' in screen.answer && <>
    <Instruction>Self-assessment · 1 mark</Instruction>
    <Body>{screen.answer.criterion}</Body>
  </>;
  const selfMark = rubric && !result && <>
    <ToolButton label="My explanation covers this" onPress={() => finish('independent')} />
    <ToolButton label="I missed this point" onPress={() => finish('revealed')} />
  </>;
  return <Frame key="response" fig={screen.fig?<Sheet fig={screen.fig} n={figN}/>:undefined} follow={written && compare ? 1 : 0}
    startAtEnd={initial.hint || initial.compared}
    answerFooter={verdict && <VerdictFooter verdict={verdict} previewWhy={!keepWorkingBehindWhy}
      explanation={curvedBrake && result ? <CurvedBrakeWhy /> : passEvidence ? <OvertakeWhy {...passEvidence} /> : undefined}
      button={{label,onPress:submit,disabled}} />}
    footer={written && compare ? null : <MainButton label={label} disabled={disabled} onPress={submit}/>}
  >
    {workoutBrief ? <View style={{gap: 4}}>
      <Prompt>{workoutBrief.task}</Prompt>
      {workoutBrief.conditions && <Body>{workoutBrief.conditions}</Body>}
    </View> : question ?? ((!phone || curvedBrake) && <Prompt>{screen.prompt}</Prompt>)}
    {inspection ? <WorkoutInspectionClock /> :
      diagram ?? (screen.evidence ? <MotionEvidenceFigure id={screen.evidence} /> : null)}
    {splitPrompt && !stationReceipt && <Prompt>{screen.prompt}</Prompt>}
    <View style={{gap:8}}>
      {workoutBrief ? <Instruction>{workoutBrief.answer}</Instruction>
        : phone && !curvedBrake && !splitPrompt && <Prompt>{screen.prompt}</Prompt>}
      {scratch ? <View style={{flexDirection: 'row', alignItems: 'center', gap: 8}}>
        {entryField}
        {!result && <LessonCalculator key={screen.id} />}
      </View> : entryField}
      {formatHint && <Body accessibilityLiveRegion="polite" style={{color:p.badText,fontSize:16,lineHeight:22}}>{formatHint}</Body>}
      {braking && !result && <ToolButton label="Build a formula" onPress={() => {
        Keyboard.dismiss();
        setBuilding(true);
      }}/>}
      {authoredId === 'photo-speed-si' && question && !result && answerUnit && !braking && (
        <LessonCalculator key={screen.id} onUseResult={value => edit(value + ' ' + answerUnit)} />
      )}
    </View>
    {braking && tutor && verdict && <ToolButton label="Review with Tutor" onPress={openTutor} />}
    {rubric && (curvedBrake
      // Keep the two honest choices together, but let the reader page from a
      // long mark point to its controls when text grows on a short phone.
      ? <>
        <View key="rubric" style={{gap:10}}>{rubric}</View>
        {selfMark && <View key="self-mark" style={{gap:10}}>{selfMark}</View>}
      </>
      : <View style={{gap:10}}>{rubric}{selfMark}</View>)}
  </Frame>;
}
