import { useEffect, useReducer, useState } from 'react';
import { useIsFocused, usePreventRemove, useRouter } from 'expo-router';
import { BackHandler, Keyboard, Platform, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Art } from '@/ui/Art';
import { uiIcon } from '@/art/uiIcons';
import { MainButton } from '@/ui/parts';
import { ScreenEnter } from '@/ui/motion';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { Frame } from '@/lesson/Frame';
import { Body, Title } from '@/lesson/text';
import { MathDisplay } from '@/lesson/MathDisplay';
import { gateEquations } from '@/physics/braking-formula';
import { brakingEquationDisplay } from '@/lesson/motion/BrakingFormula';
import { liftTransfer } from '@/session/storage';
import { makeCue, type TutorIntent } from './coach';
import { MotionPrint } from './MotionPrint';
import { TutorEntrance } from './TutorEntrance';
import { TutorHeader } from './TutorHeader';
import { StepClinic } from './StepClinic';
import { clinicReducer, clinicStep, INITIAL_CLINIC } from './step-clinic';
import { BrakingExample, type DemoStage } from './BrakingExample';
import type { TutorAttempt } from './AttemptContext';

type Stage = 'start' | 'write' | 'prompts' | 'question' | 'attempt' | 'cue' | 'clinic' | DemoStage;

function MarginAction({ label, onPress, icon }: { label: string; onPress: () => void; icon?: 'tap' | 'why' }) {
  const {palette:p} = useTheme();
  return <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
    style={({ pressed }) => [styles.marginAction, {borderColor:p.line, backgroundColor:pressed ? p.selectBg : icon ? p.paper : 'transparent'}]}>
    {icon && <Art width={20} xml={uiIcon(icon)} color={p.select} />}
    <Text style={[styles.actionText, {color:p.ink}]}>{label}</Text>
    <Art width={17} xml={uiIcon('forward')} color={p.muted} />
  </Pressable>;
}

function AttemptSheet({ attempt }: { attempt: TutorAttempt }) {
  const { palette: p } = useTheme();
  const symbols = { u: 'u', s: 'Δx', a: 'a', t: 't' } as const;
  const units = {u:'m/s', s:'m', a:'m/s²', t:'s'} as const;
  const used = gateEquations.find(e => e.id === attempt.equation)?.needs ?? [];
  const values = used.filter(key => attempt.values[key]?.trim());
  return <View testID="tutor-formula" style={[styles.sheet, {borderColor:p.line, backgroundColor:p.paper}]}>
    <Text style={[styles.label,{color:p.muted}]}>Your working</Text>
    {attempt.equation && <MathDisplay {...brakingEquationDisplay[attempt.equation]} />}
    {!!values.length && <View style={[styles.values,{borderTopColor:p.line}]}>
      {values.map(key => <Text key={key} style={[styles.value,{color:p.ink}]}>{symbols[key]} = {attempt.values[key]} {units[key]}</Text>)}
    </View>}
    {!!attempt.answer.trim() && <Text style={[styles.value,{color:p.muted}]}>
      Submitted <Text style={{color:p.ink,fontFamily:font.bodySemi}}>{attempt.answer}</Text>
    </Text>}
  </View>;
}

function PrivateDraft({ children }: { children: string }) {
  const { palette:p } = useTheme();
  return <View style={[styles.draftNote,{borderColor:p.line,backgroundColor:p.paper}]}>
    <Text style={[styles.label,{color:p.muted}]}>Your draft</Text>
    <Text numberOfLines={2} style={[styles.draftText,{color:p.ink}]}>{children}</Text>
  </View>;
}

export function TutorPreview({ attempt, onClose }: { attempt?: TutorAttempt | null; onClose?: () => void }) {
  const {palette:p} = useTheme();
  const router = useRouter();
  const focused = useIsFocused();
  const {height} = useWindowDimensions();
  const [stage,setStage] = useState<Stage>(attempt ? 'attempt' : 'start');
  const [clinic, dispatchClinic] = useReducer(clinicReducer, INITIAL_CLINIC);
  const [question,setQuestion] = useState('');
  const [intent,setIntent] = useState<TutorIntent>('stuck');
  const [discard,setDiscard] = useState<{repeat?:()=>void}>();
  const cue = makeCue(intent,attempt ? 'braking' : 'homework',attempt?.status ?? 'unchecked');
  const axis = !!attempt && intent === 'why' && attempt.status === 'correct';
  // This guard covers the native stack and browser unload, not just our own
  // Back button. No route param, persistence or text analysis for the draft.
  usePreventRemove(question.length > 0, ({repeat}) => {
    Keyboard.dismiss();
    setDiscard({repeat});
  });

  function leave() {
    Keyboard.dismiss();
    if (onClose) onClose();
    else if (router.canGoBack()) router.back();
    else router.replace('/revise');
  }
  function back() {
    Keyboard.dismiss();
    if (discard) return setDiscard(undefined);
    switch (stage) {
      case 'start': case 'attempt': return leave();
      case 'cue': return setStage('attempt');
      case 'question': return setStage('prompts');
      case 'prompts': return setStage('write');
      case 'axis': return setStage('checked');
      case 'checked': return setStage('predict');
      case 'predict': return setStage('start');
      case 'clinic':
        if (clinic.page === 'diagnose' && !clinic.checked) return setStage('start');
        return dispatchClinic({ kind: 'back' });
      case 'write': return question.length ? setDiscard({}) : setStage('start');
    }
  }
  useEffect(()=>{
    if (!focused) return;
    if (Platform.OS === 'web') {
      const escape = (event:KeyboardEvent) => {
        if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return;
        event.preventDefault();
        back();
      };
      window.addEventListener('keydown',escape);
      return ()=>window.removeEventListener('keydown',escape);
    }
    const sub = BackHandler.addEventListener('hardwareBackPress',()=>{back();return true;});
    return ()=>sub.remove();
  });

  function showCue(next: TutorIntent) {
    if (attempt) void liftTransfer.consult().catch(() => undefined);
    setIntent(next);
    setStage(attempt ? 'cue' : 'question');
  }
  function confirmDiscard() {
    const repeat = discard?.repeat;
    setQuestion('');
    setDiscard(undefined);
    setStage('start');
    repeat?.();
  }
  const screen = (label:string, perform:()=>void) =>
    <MainButton label={label} onPress={perform}/>;

  function body() {
    if (discard) return <Frame center stillContent footer={screen('Keep editing',()=>{setDiscard(undefined);setStage('write');})}>
      <Title>Discard your draft?</Title>
      <Body>This will erase the question and your working from this screen.</Body>
      <MarginAction label="Discard draft" onPress={confirmDiscard}/>
    </Frame>;
    if (stage === 'predict' || stage === 'checked' || stage === 'axis') {
      return <BrakingExample stage={stage} change={setStage} onDone={leave} selfCheck={()=>setStage('write')}/>;
    }
    if (stage === 'clinic') return <StepClinic state={clinic} dispatch={dispatchClinic} onDone={()=>setStage('start')}/>;
    if (stage === 'write') return <Frame stillContent footer={<MainButton label="Show prompts" disabled={!question.trim()}
      onPress={()=>{Keyboard.dismiss();setStage('prompts');}}/>}>
      <Title>Self-check</Title>
      <Body>Write a step, then choose a prompt to review it yourself.</Body>
      <Text style={[styles.note,{color:p.muted}]}>Only on this screen. Nothing is sent or saved.</Text>
      {/* Last block stays beside Show prompts when the keyboard forces pagination. */}
      <View style={[styles.composer,{borderColor:p.lineStrong,backgroundColor:p.paper}]}>
        <Text style={[styles.label,{color:p.muted}]}>Your question or working</Text>
        <TextInput accessibilityLabel="Your question or working" value={question} onChangeText={setQuestion}
          placeholder="Write or paste a step here." placeholderTextColor={p.muted} selectionColor={p.select}
          autoCorrect={false} autoComplete="off" spellCheck={false} textContentType="none" importantForAutofill="no"
          multiline maxLength={700} style={[styles.input,{color:p.ink,height:height<650?76:120}]}/>
      </View>
    </Frame>;
    if (stage === 'prompts' || stage === 'question') return <Frame stillContent footer={screen('Edit draft',()=>setStage('write'))}>
      <Title>{stage === 'prompts' ? 'Self-check' : cue.title}</Title>
      <PrivateDraft>{question.trim()}</PrivateDraft>
      {stage === 'prompts' ? <>
        <MarginAction label="What am I trying to find?" onPress={()=>showCue('stuck')}/>
        <MarginAction label="Why does this step work?" onPress={()=>showCue('why')}/>
      </> : <>
        <Body testID="tutor-cue">{cue.body}</Body>
        <MarginAction label="Choose another prompt" onPress={()=>setStage('prompts')}/>
      </>}
      {stage === 'prompts' && <MarginAction label="Discard draft" onPress={()=>setDiscard({})}/>}
    </Frame>;
    if (!attempt) return null;
    return <Frame stillContent footer={screen('Back to lesson',leave)}>
      {stage === 'attempt' ? <>
        <AttemptSheet attempt={attempt}/>
        <MarginAction icon="tap" label="Check the signs" onPress={()=>showCue('stuck')}/>
        <MarginAction icon="why" label={attempt.status === 'correct' ? 'Flip the axis' : 'Compare velocities'} onPress={()=>showCue('why')}/>
      </> : <>
        <Title>{cue.title}</Title>
        <Body testID="tutor-cue" accessibilityLiveRegion="polite">{cue.body}</Body>
        <MotionPrint variant={axis ? 'why':'stuck'}/>
        <MarginAction label="Show my attempt" onPress={()=>setStage('attempt')}/>
      </>}
    </Frame>;
  }

  return <SafeAreaView style={[styles.screen,{ backgroundColor:p.page }]}>
    {stage === 'start'
      ? <TutorEntrance onBack={leave} onStart={target=>{
        if (target === 'clinic') { dispatchClinic({ kind: 'reset' }); setStage('clinic'); }
        else setStage(target==='braking'?'predict':'write');
      }}/>
      : <>
        <TutorHeader back={back} right={stage === 'clinic' && clinic.page !== 'done'
          ? <Text style={[styles.label,{color:p.muted}]} accessibilityLabel={`Step ${clinicStep(clinic.page)} of 3`}>{clinicStep(clinic.page)} / 3</Text>
          : stage === 'write' && !!question.length && !discard &&
          <Pressable accessibilityRole="button" accessibilityLabel="Discard draft" style={styles.discard}
            onPress={()=>{Keyboard.dismiss();setDiscard({});}}>
            <Text style={[styles.label,{color:p.muted}]}>Discard</Text>
          </Pressable>}/>
        <ScreenEnter key={discard?'discard':stage === 'checked'||stage === 'axis'?'predict':stage} axis="y" from={9} style={styles.stage}>
          {body()}
        </ScreenEnter>
      </>}
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  screen:{flex:1},
  stage:{flex:1,minHeight:0,overflow:'hidden'},
  label:{fontFamily:font.bodySemi,fontSize:15,lineHeight:21},
  note:{fontFamily:font.body,fontSize:16,lineHeight:22},
  sheet:{borderWidth:1,borderRadius:14,padding:12,gap:6},
  values:{flexDirection:'row',flexWrap:'wrap',columnGap:12,rowGap:4,borderTopWidth:1,paddingTop:7},
  value:{fontFamily:font.bodyMedium,fontSize:16,lineHeight:21},
  marginAction:{minHeight:53,paddingHorizontal:12,paddingVertical:8,borderWidth:1,borderRadius:12,
    flexDirection:'row',alignItems:'center',gap:10},
  actionText:{fontFamily:font.displaySemi,fontSize:18,lineHeight:23,flex:1},
  composer:{borderWidth:1,borderRadius:14,paddingTop:10,paddingHorizontal:12},
  discard:{minHeight:44,justifyContent:'center',paddingHorizontal:12},
  input:{paddingHorizontal:0,paddingVertical:8,
    fontFamily:font.body,fontSize:19,lineHeight:25,textAlignVertical:'top'},
  draftNote:{borderWidth:1,borderRadius:14,padding:12,gap:4},
  draftText:{fontFamily:font.body,fontSize:17,lineHeight:23},
});
