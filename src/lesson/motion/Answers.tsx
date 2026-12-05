import { useState, type ReactNode } from 'react';
import { Text, TextInput, View } from 'react-native';
import type { ChallengeScreen, ResponseScreen } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import type { Outcome, Phase } from '@/session/logic';
import { checkMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Instruction, Prompt, Title } from '../text';
import { ToolButton } from './Controls';
import { LessonCalculator } from './LessonCalculator';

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
  question?: ReactNode; restored?:Outcome;draft?:string;onDraft?:(text:string)=>void;attempts?:number};
export function ResponseView({screen,figN,phase,onOutcome,onWrong,onNext,restored,draft,onDraft,attempts=0,question}:Props){
  const [entry,setEntry]=useState(draft??''),[result,setResult]=useState<Outcome|undefined>(restored);
  const [tries,setTries]=useState(attempts),[compare,setCompare]=useState(!!draft||!!restored);
  const [hint,setHint]=useState(false);const {palette:p}=useTheme();
  const written='criterion' in screen.answer;
  const answerUnit = 'unit' in screen.answer ? screen.answer.unit : null;
  const finish=(o:Outcome)=>{setResult(o);onOutcome(o);};
  function submit(){
    if(result)return onNext();
    if('criterion' in screen.answer){onDraft?.(entry);setCompare(true);return;}
    if(checkMeasurement(entry,screen.answer)){onDraft?.(entry);finish(tries?'assisted':'independent');return;}
    onWrong(entry.trim());setTries(tries+1);
    if(phase==='story'&&tries===0){setHint(true);return;}
    onDraft?.(entry);finish('revealed');
  }
  return <Frame fig={screen.fig?<Sheet fig={screen.fig} n={figN}/>:undefined}
    footer={<MainButton label={result?'Continue':written?'Compare with mark point':'Check answer'} disabled={!result&&(!entry.trim()||(written&&compare))} onPress={submit}/>}>
    {question ?? <Prompt>{screen.prompt}</Prompt>}
    <View style={{gap:8}}>
      <TextInput accessibilityLabel={written?'Your explanation':'Value and unit'} value={entry} onChangeText={setEntry}
        editable={!result&&(!written||!compare)} placeholder={written?'Write your explanation…':'Value and unit'} placeholderTextColor={p.muted}
        autoCapitalize="none" autoCorrect={written} multiline={written} style={{color:p.ink,backgroundColor:p.paper,borderColor:p.lineStrong,borderWidth:1.5,borderRadius:12,padding:14,minHeight:written?110:52,fontFamily:font.body,fontSize:18,textAlignVertical:'top'}}/>
      {question && !result && answerUnit && (
        <LessonCalculator onUseResult={value => setEntry(value + ' ' + answerUnit)} />
      )}
    </View>
    {hint&&!result&&<Instruction>{screen.hint+' Include the requested unit.'}</Instruction>}
    {written&&compare&&'criterion' in screen.answer&&<View style={{gap:10}}>
      <Instruction>Self-assessment · 1 mark</Instruction><Body>{screen.answer.criterion}</Body>
      {!result&&<><ToolButton label="My explanation covers this" onPress={()=>finish('independent')}/>
        <ToolButton label="I missed this point" onPress={()=>finish('revealed')}/></>}
    </View>}
    {result&&<View accessibilityLiveRegion="polite" style={{backgroundColor:p.paper,padding:16,borderRadius:14,gap:8}}>
      <Text style={{fontFamily:font.display,color:p.ink,fontSize:18}}>{written?'Self-assessed':result==='revealed'?'Worked answer':'Correct'}{phase==='check'?' · '+(result==='independent'?'1/1':'0/1'):''}</Text>
      <Body>{screen.why}</Body></View>}
  </Frame>;
}
