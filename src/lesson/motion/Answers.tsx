import { MotionEvidenceFigure } from '@/lesson/motion/MotionEvidenceFigure';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, TextInput, View, useWindowDimensions } from 'react-native';
import type { ChallengeScreen, ResponseScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { outcomeOf, type Outcome, type Phase } from '@/session/logic';
import { checkMeasurement, hasMissingOrDifferentUnit, responseMissCue } from '@/session/measurement';
import { restoreResponseDraft, writeResponseDraft } from '@/session/response-draft';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton, VerdictFooter, type Verdict } from '@/ui/parts';
import { answerExplanation, shownMeasurement } from '@/ui/answer-explanation';
import { Frame } from '../Frame';
import { Body, Instruction, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { LessonCalculator } from './LessonCalculator';
import { BrakingFormula, type BrakingFormulaDraft } from './BrakingFormula';
import { useRouter } from 'expo-router';
import { useTutorAttempt } from '@/tutor/AttemptContext';
import { gateResponseHint } from '@/physics/braking-formula';
import { WorkoutInspectionClock, workoutResponseBrief } from './WorkoutFigures';

export function ChallengeView({screen,onNext}:{screen:ChallengeScreen;onNext:()=>void}){
  const [hint,setHint]=useState(false),[shown,setShown]=useState(false);
  return <Frame footer={<MainButton label={shown?'Continue':'Skip challenge'} onPress={onNext}/>}>
    <Title>Optional challenge</Title><Prompt>{screen.prompt}</Prompt>
    {!shown&&<View style={{gap:10}}>{hint?<Body>{screen.hint}</Body>:<ToolButton label="One hint" onPress={()=>setHint(true)}/>}
      <ToolButton label="Show reasoning" onPress={()=>setShown(true)}/></View>}
    {shown&&<Body>{screen.solution}</Body>}
  </Frame>;
}
type Props = {screen:ResponseScreen;figN:number;phase:Phase;onOutcome:(o:Outcome)=>void;onWrong:(v:string)=>void;onNext:()=>void;
  question?: ReactNode; diagram?: ReactNode; restored?:Outcome;draft?:string;onDraft?:(text:string)=>void;onCompare?:()=>void;attempts?:number;lastWrong?:string};
export function ResponseView({screen,figN,phase,onOutcome,onWrong,onNext,restored,draft,onDraft,onCompare,attempts=0,lastWrong,question,diagram}:Props){
  const written = 'criterion' in screen.answer;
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
  const phone = useWindowDimensions().width <= 520;

  function edit(text: string) {
    if (result || (written && compare)) return;
    setEntry(text);
    onDraft?.(writeResponseDraft(text, false));
  }

  const finish = (o: Outcome) => { setResult(o); onOutcome(o); };
  function submit() {
    if (result) return onNext();
    if (!entry.trim() || (written && compare)) return;
    Keyboard.dismiss();
    if ('criterion' in screen.answer) {
      onDraft?.(writeResponseDraft(entry, true));
      onCompare?.();
      setCompare(true);
      return;
    }
    onDraft?.(writeResponseDraft(entry, false));
    if (checkMeasurement(entry, screen.answer)) {
      finish(tries ? 'assisted' : 'independent');
      return;
    }
    const missed = entry.trim();
    setCheckedMiss(missed);
    onWrong(missed);
    setTries(tries + 1);
    if (outcomeOf(tries + 1, phase) === 'assisted') {
      setHint(true);
      return;
    }
    finish('revealed');
  }
  const marks = phase === 'check' ? ` · ${result === 'independent' ? '1/1' : '0/1'}` : '';
  const reference = result === 'revealed' && 'unit' in screen.answer
    ? shownMeasurement(screen.answer, screen.prompt, answerExplanation(screen.why, screen.feedback).reason) : undefined;
  const effectiveHint = () => {
    // Updating or restoring a draft cannot query diagnostic feedback for a new answer.
    if (!result && checkedMiss !== undefined && entry.trim() !== checkedMiss) return 'Check your revised answer.';
    const checkedEntry = checkedMiss ?? entry;
    if (answerUnit && hasMissingOrDifferentUnit(checkedEntry, answerUnit)) return `Use the requested unit: ${answerUnit}.`;
    const cue = braking ? gateResponseHint(checkedEntry) : responseMissCue(screen, checkedEntry);
    return cue ?? screen.hint;
  };
  const verdict: Verdict | undefined = result ? {
    tone: written ? 'neutral' : result === 'revealed' ? 'bad' : 'ok',
    title: (written ? 'Self-assessed' : result === 'revealed' ? 'Not correct' : result === 'assisted' ? 'Correct on retry' : 'Correct') + marks,
    text: keepWorkingBehindWhy ? (result === 'revealed' ? effectiveHint() : screen.feedback) : reference,
    why: screen.why,
    lead: screen.feedback,
  } : hint ? {
    tone: 'bad', title: 'Not quite',
    text: effectiveHint(),
  } : undefined;
  function openTutor() {
    if (!tutor || !braking || (!result && !hint)) return;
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
  // A settled verdict takes more height than Check. Let the question and
  // locked answer paginate independently rather than clipping the mobile input.
  const inspection = screen.id === 'inspection' && !written && !question && !diagram;
  const workoutBrief = (inspection || diagram || screen.evidence === 'runway-side-view') ? workoutResponseBrief(screen.id, Boolean(result)) : undefined;
  const splitSettledPrompt = phone && !workoutBrief && Boolean(result && (screen.missCues || (written && !question)));
  return <Frame key="response" fig={screen.fig?<Sheet fig={screen.fig} n={figN}/>:undefined} follow={written && compare ? 1 : 0}
    answerFooter={verdict && <VerdictFooter verdict={verdict} previewWhy={!keepWorkingBehindWhy} button={{label,onPress:submit,disabled:!result&&!entry.trim()}} />}
    footer={<MainButton label={label} disabled={!entry.trim()||(written&&compare)} onPress={submit}/>}
  >
    {workoutBrief ? <View style={{gap: 4}}>
      <Prompt>{workoutBrief.task}</Prompt>
      {workoutBrief.conditions && <Body>{workoutBrief.conditions}</Body>}
    </View> : question ?? (!phone && <Prompt>{screen.prompt}</Prompt>)}
    {inspection ? <WorkoutInspectionClock /> :
      diagram ?? (screen.evidence ? <MotionEvidenceFigure id={screen.evidence} /> : null)}
    {splitSettledPrompt && <View><Prompt>{screen.prompt}</Prompt></View>}
    <View style={{gap:8}}>
      {workoutBrief ? <Instruction>{workoutBrief.answer}</Instruction>
        : phone && !splitSettledPrompt && <Prompt>{screen.prompt}</Prompt>}
      <TextInput accessibilityLabel={written?'Your explanation':'Value and unit'} value={entry} onChangeText={text => {
          fromWorkbench.current = false;
          edit(text);
        }}
        editable={!result&&(!written||!compare)} placeholder={written?'Write your explanation…':'Value and unit'} placeholderTextColor={p.muted}
        autoCapitalize="none" autoCorrect={written} multiline={written} style={{color:p.ink,backgroundColor:p.paper,borderColor:p.lineStrong,borderWidth:1.5,borderRadius:12,padding:14,minHeight:written?110:52,fontFamily:font.body,fontSize:18,textAlignVertical:'top'}}/>
      {braking && !result && <ToolButton label="Build a formula" onPress={() => {
        Keyboard.dismiss();
        setBuilding(true);
      }}/>}
      {question && !result && answerUnit && !braking && (
        <LessonCalculator onUseResult={value => edit(value + ' ' + answerUnit)} />
      )}
    </View>
    {braking && tutor && (result || hint) && <ToolButton label="Review with Tutor" onPress={openTutor} />}
    {written&&compare&&'criterion' in screen.answer&&<View style={{gap:10}}>
      <Instruction>Self-assessment · 1 mark</Instruction><Body>{screen.answer.criterion}</Body>
      {!result&&<><ToolButton label="My explanation covers this" onPress={()=>finish('independent')}/>
        <ToolButton label="I missed this point" onPress={()=>finish('revealed')}/></>}
    </View>}
  </Frame>;
}
