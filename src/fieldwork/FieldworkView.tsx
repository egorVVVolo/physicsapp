import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { Frame } from '@/lesson/Frame';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { LessonRadio } from '@/ui/LessonRadio';
import { RadioGroup } from '@/ui/RadioGroup';
import { MainButton, VerdictButton } from '@/ui/parts';
import { CASEBOOK, CASE_IDS, readInstrument, type CaseId, type FieldCase, type FieldQuestion } from './cases';
import { FieldPlate, Scope } from './FieldInstrument';
import { CLAIM_CASES, type ClaimCaseId } from './claimModel';
import type { GraphCaseId } from './graphModel';
import type { FieldworkAction, FieldworkSession } from './state';

type Pick = 0|1|2;
type Apply = (a:FieldworkAction)=>Promise<boolean>;
type LessonLink = {kind:'loading'|'new'|'resume'|'finished'|'unavailable';open:()=>Promise<boolean>};
const narrowPrompt:Record<CaseId,Record<'prediction'|'transfer'|'coach',string>> = {
  'two-clocks': {
    prediction:'24 m at 3 m/s. Which clock counts an extra 4 s stop?',
    transfer:'60 m in 20 s. The rover moves at 4 m/s. How long can it stop?',
    coach:'A lift covers 36 m in 16 s, moving at 3 m/s. Which line first goes wrong?',
  },
  'turning-point': {
    prediction:'0 to 2 m east. Turn at 12 m east instead of 8. Which reading changes?',
    transfer:'30 m travelled; finish 10 m west of start. One turn, east first. Where did the cart turn?',
    coach:'', // The authored coach supplies its own givens.
  },
};
function useSize(){const {width,height,fontScale}=useWindowDimensions();return {wide:width>=850&&height>=530,compact:width<=365||height/Math.max(1,fontScale)<640};}
function T({children,role='body',live=false}:{children:ReactNode;role?:'title'|'question'|'body'|'note'|'value';live?:boolean}) {
  const {palette:p}=useTheme();return <Text accessibilityRole={role==='title'||role==='question'?'header':undefined}
    accessibilityLiveRegion={live?'polite':undefined} style={[s[role],{color:role==='note'?p.muted:p.ink}]}>{children}</Text>;
}
function Arrow({back=false}:{back?:boolean}){const {palette:p}=useTheme();return <Svg width={21} height={21} viewBox="0 0 24 24" aria-hidden><Path d={back?'M14.5 5.5 8 12l6.5 6.5':'M9 5.5l6.5 6.5L9 18.5'} stroke={p.muted} fill="none" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/></Svg>;}
export function FieldHeader({label,back,onBack}:{label:string;back:string;onBack:()=>void}){const {palette:p}=useTheme();return <View style={[s.nav,{borderBottomColor:p.chipLine}]}>
  <Pressable accessibilityRole="button" accessibilityLabel={back} onPress={onBack} style={({pressed})=>[s.back,{backgroundColor:pressed?p.paper:'transparent'}]}><Arrow back/></Pressable>
  <Text style={[s.navTitle,{color:p.ink}]}>{label}</Text></View>;}
function Link({label,onPress,disabled=false}:{label:string;onPress:()=>void;disabled?:boolean}){const {palette:p}=useTheme();return <Pressable
  accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
  style={({pressed})=>[s.link,{backgroundColor:pressed?p.paper:'transparent'}]}>
  <Text style={[s.linkText,{color:disabled?p.faint:p.forceText}]}>{label}</Text></Pressable>;}
function Sheet({art,blocks,footer,wideArt=true}:{art?:ReactNode;blocks:ReactNode[];footer?:ReactNode;wideArt?:boolean}) {
  const {wide}=useSize();
  if(wide) return <View style={s.deskWrap}><View style={[s.deskBody,!art&&s.deskSingle]}>
    {art&&<View style={[s.deskArt,wideArt&&{flex:1.04}]}>{art}</View>}
    <View style={s.deskColumn}>{blocks}{footer&&<View style={s.deskFoot}>{footer}</View>}</View>
  </View></View>;
  return <Frame center stillContent settleOnOpen footer={footer??<View/>}>
    {art&&<View key="instrument">{art}</View>}{blocks}
  </Frame>;
}
function FieldStamp({id}:{id:CaseId}) {
  const {dark}=useTheme(), ink=dark?'#A5C3FF':'#284F9D', mint=dark?'#77DDC8':'#006B65';
  return <Svg width={52} height={48} viewBox="0 0 52 48" aria-hidden>{id==='two-clocks'?<>
    <Circle cx={22} cy={23} r={13} fill="none" stroke={ink} strokeWidth={2.5}/>
    <Path d="M22 14v9l6 3M17 6h10M22 6v4" stroke={ink} fill="none" strokeWidth={2.5} strokeLinecap="round"/>
    <Rect x={31} y={28} width={16} height={12} rx={4} fill={mint}/><Path d="M36 32v4m5-4v4" stroke={dark?'#10252D':'#FFF'} strokeWidth={2}/></>:<>
    <Path d="M4 35V11h37v13H13m5-4-5 4 5 4" stroke={ink} strokeWidth={2.6} strokeLinejoin="round" fill="none"/>
    <Path d="M4 36h11m-4-3 4 3-4 3" stroke={mint} fill="none" strokeWidth={2.8} strokeLinecap="round"/><Circle cx={4} cy={36} r={2.6} fill={mint}/>
    </>}</Svg>;
}
function Tile({c,visited,onPress,disabled}:{c:FieldCase;visited:boolean;onPress:()=>void;disabled:boolean}) {
  const {palette:p}=useTheme(); const {compact}=useSize();
  return <Pressable testID={'case-'+c.id} accessibilityRole="button" accessibilityLabel={(visited?'Resume ':'Open ')+c.title} disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.tile,{backgroundColor:pressed?p.selectBg:p.paper,opacity:disabled?.6:1}]}>
    <FieldStamp id={c.id}/>
    <View style={s.tileWords}><Text style={[s.tileTitle,{color:p.ink}]}>{c.title}</Text>
      {!compact&&<Text style={[s.tileHook,{color:p.muted}]}>{visited?'Resume your investigation':c.hook}</Text>}</View><Arrow/>
  </Pressable>;
}
const graphTiles = {
  'stage-light': {title:'Stage lights',hook:'Build a speed graph that hits the mark.'},
  'rail-sensors': {title:'Rail sensors',hook:'Reconstruct a cart’s journey from two sensors.'},
} as const;
const claimTiles=CLAIM_CASES;
export const claimTitle=(id:ClaimCaseId)=>claimTiles[id].title;
export const graphTitle=(id:GraphCaseId)=>graphTiles[id].title;
function LabTile({id,visited,onPress,disabled}:{id:GraphCaseId|ClaimCaseId;visited:boolean;onPress:()=>void;disabled:boolean}) {
  const {palette:p}=useTheme(),{compact}=useSize(),claim=id==='floating-force'||id==='stretch-test',c=claim?claimTiles[id]:graphTiles[id];
  return <Pressable testID={'case-'+id} accessibilityRole="button" accessibilityLabel={(visited?'Resume ':'Open ')+c.title} disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.tile,{backgroundColor:pressed?p.selectBg:p.paper,opacity:disabled?.6:1}]}>
    <Svg width={52} height={48} viewBox="0 0 52 48" aria-hidden>
       {claim?<>{id==='floating-force'?<>
        <Path d="M6 8v29h40V8M7 25h38" fill="none" stroke={p.muted} strokeWidth={2}/>
        <Rect x={18} y={17} width={16} height={13} rx={2} fill="none" stroke={p.forceText} strokeWidth={2.5}/>
        <Path d="M26 3v11m-3-3 3 3 3-3" stroke={p.ink} fill="none" strokeWidth={2}/>
      </>:<>
        <Path d="M8 5h36M18 6v17m16-17v24" fill="none" stroke={p.muted} strokeWidth={2}/>
        <Rect x={12} y={23} width={12} height={9} rx={2} fill="none" stroke={p.forceText} strokeWidth={2}/>
        <Rect x={28} y={30} width={12} height={9} rx={2} fill="none" stroke={p.ink} strokeWidth={2}/>
      </>}</>:<><Path d="M5 6v32h42" fill="none" stroke={p.muted} strokeWidth={1.8} strokeLinecap="round"/>
      <Path d={id==='stage-light'?'M6 37 17 10h13l14 27':'M8 32 43 12'} fill="none" stroke={p.forceText} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round"/>
      {id==='rail-sensors'&&<Path d="m8 12 35 20" fill="none" stroke={p.ink} strokeWidth={2} strokeDasharray="4 3"/>}</>}
    </Svg>
    <View style={s.tileWords}><Text style={[s.tileTitle,{color:p.ink}]}>{c.title}</Text>
      {!compact&&<Text style={[s.tileHook,{color:p.muted}]}>{visited?(claim?'Resume your experiment':'Resume your construction'):c.hook}</Text>}</View><Arrow/>
  </Pressable>;
}
type Shelf=''|'graphs'|'claims';
export function FieldCasebook({visited,busy,onChoose,unavailable,shelf,onShelf,visitedGraph,onGraph,visitedClaim,onClaim}:{
  visited:(id:CaseId)=>boolean;busy:boolean;onChoose:(id:CaseId)=>void;unavailable:boolean;shelf:Shelf;
  onShelf:(s:Shelf)=>void;visitedGraph:(id:GraphCaseId)=>boolean;onGraph:(id:GraphCaseId)=>void;
  visitedClaim:(id:ClaimCaseId)=>boolean;onClaim:(id:ClaimCaseId)=>void;
}) {
  const {wide,compact}=useSize(),{palette:p}=useTheme(),graphs=shelf==='graphs',claims=shelf==='claims';
  const tabs=<View key="shelf" style={{flexDirection:'row',flexWrap:'wrap',gap:4}}>{(['','graphs','claims'] as const).map((value,i)=>{
    const selected=shelf===value,full=['Case files','Graph lab','Test a claim'][i],short=['Cases','Graphs','Claims'][i];
    return <Pressable key={full} testID={['case-shelf','graph-shelf','claim-shelf'][i]} accessibilityLabel={full} accessibilityRole="button" accessibilityState={{selected}} onPress={()=>onShelf(value)}
      style={({pressed})=>({minHeight:44,justifyContent:'center',paddingHorizontal:compact?7:10,borderBottomWidth:2,borderBottomColor:selected?p.select:'transparent',backgroundColor:pressed?p.selectBg:'transparent'})}>
      <Text style={{fontFamily:font.bodySemi,fontSize:17,color:selected?p.ink:p.muted}}>{compact?short:full}</Text></Pressable>;
  })}</View>;
  const tiles=claims?(Object.keys(claimTiles) as ClaimCaseId[]).map(id=><LabTile key={id} id={id} visited={visitedClaim(id)} disabled={busy} onPress={()=>onClaim(id)}/>):
    graphs?(Object.keys(graphTiles) as GraphCaseId[]).map(id=><LabTile key={id} id={id} visited={visitedGraph(id)} disabled={busy} onPress={()=>onGraph(id)}/>):
    CASE_IDS.map(id=><Tile key={id} c={CASEBOOK[id]} visited={visited(id)} disabled={busy} onPress={()=>onChoose(id)}/>);
  if(compact&&!wide)return <View style={s.compactBook}><T role="question">{claims?'Test a claim':graphs?'Build a graph':'Pick a case'}</T>
    {tabs}{tiles}{unavailable&&<T role="note">Device saving unavailable this visit.</T>}</View>;
  const intro=<View style={s.group}><T role="title">{claims?'Test a claim':graphs?'Graph lab':'Physics Fieldwork'}</T>{!compact&&<T>{claims?'Choose two trials that test one idea.':graphs?'Adjust a graph and see what your model predicts.':'Make a prediction, then choose what to measure.'}</T>}</View>;
  return <Sheet art={wide?<View style={s.group}>{intro}{!graphs&&!claims&&<FieldPlate id="two-clocks" preview/>}</View>:undefined}
    blocks={[...(!wide?[<View key="intro">{intro}</View>]:[]),tabs,...tiles,
      ...(unavailable?[<T key="save" role="note">Device saving unavailable. You can still explore this visit.</T>]:[])]}/>;
}
function Choices({q,pick,onPick,busy}:{q:FieldQuestion;pick:Pick|null;onPick:(i:Pick)=>void;busy:boolean}) {
  const {palette:p}=useTheme();
  return <RadioGroup style={s.choices} accessibilityLabel="Answer options">{q.choices.map((o,i)=>{
    const checked=i===pick;
    return <LessonRadio key={i} testID={'field-option-'+i} accessibilityLabel={o.label} disabled={busy}
      accessibilityState={{checked,disabled:busy}} onPress={()=>{feedback.pick();onPick(i as Pick);}}
      style={({pressed})=>[s.option,{borderColor:checked?p.select:p.line,backgroundColor:checked||pressed?p.selectBg:p.page}]}>
      <View style={[s.dot,{borderColor:checked?p.select:p.lineStrong}]}>{checked&&<View style={[s.dotIn,{backgroundColor:p.select}]}/>}</View>
      <Text style={[s.choiceText,{color:p.ink}]}>{o.label}</Text></LessonRadio>;
  })}</RadioGroup>;
}
/** Show the question with every answer when it fits. On a smaller split-screen
 * or text size beyond the tested range, fall back to the existing measured pager. */
function CompactQuestion({prompt,choices,action}:{prompt:string;choices:ReactNode;action:ReactNode}){
  const {palette:p}=useTheme();
  const [room,setRoom]=useState(0),[need,setNeed]=useState(0);
  const title=<Text accessibilityRole="header" style={[s.compactQuestion,{color:p.ink}]}>{prompt}</Text>;
  if(room&&need>room+1)return <Sheet blocks={[<View key="prompt">{title}</View>,<View key="options">{choices}</View>]} footer={action}/>;
  return <View style={s.fixedFrame}><View style={s.scopeBody} onLayout={e=>setRoom(Math.round(e.nativeEvent.layout.height))}>
    <View style={{gap:8,flexShrink:0}} onLayout={e=>setNeed(Math.ceil(e.nativeEvent.layout.height))}>{title}{choices}</View>
  </View>{action}</View>;
}
function KeyReadings({id,setting}:{id:CaseId;setting:0|1}) {
  const {palette:p}=useTheme(); const v=readInstrument(id,setting);
  return <View style={s.readings}>{v.metrics.map(m=><View key={m.label} style={[s.reading,{borderBottomColor:p.line}]}>
    <Text style={[s.readName,{color:p.muted}]}>{m.label}</Text><Text style={[s.readValue,{color:p.ink}]}>{m.value}</Text></View>)}</View>;
}
function LessonAction({c,link}:{c:FieldCase;link:LessonLink}) {
  const title=link.kind==='finished'?'View lesson result':link.kind==='resume'?'Resume related lesson':link.kind==='new'?'Open related lesson':'Lesson unavailable';
  const unavailable=link.kind==='loading'||link.kind==='unavailable';
  const [failed,setFailed]=useState(false);
  return <View style={s.group}><T role="question">{c.lessonTitle}</T><T>{c.lessonBridge}</T>
    <Link label={link.kind==='loading'?'Checking lesson…':title} disabled={unavailable} onPress={()=>{setFailed(false);void link.open().then(ok=>setFailed(!ok));}}/>
    {link.kind==='unavailable'?<T role="note">Your lesson record couldn’t be confirmed. No lesson was opened.</T>:failed&&<T role="note">The lesson record changed. Check the updated option above.</T>}</View>;
}
export function Investigation({session,apply,busy,lesson,onCases,temporary}:{
  session:FieldworkSession;apply:Apply;busy:boolean;lesson:LessonLink;onCases:()=>void;temporary:boolean
}) {
  const {wide,compact}=useSize(), c=CASEBOOK[session.id], id=c.id, phase=session.phase;
  const [panel,setPanel]=useState<'main'|'why'|'readings'|'lesson'|'more'>('main');
  const [previous,setPrevious]=useState<'main'|'readings'>('main');
  const showWhy=(where:'main'|'readings'='main')=>{setPrevious(where);setPanel('why');};
  const act=(a:FieldworkAction)=>{void apply(a).then(ok=>{if(ok)setPanel('main');});};
  const isCoach=phase==='coach'||phase==='coach-result',isPredict=phase==='prediction'||phase==='instrument';
  const q=isCoach?c.coach:isPredict?c.prediction:c.transfer;
  const picked=isCoach?session.coach:isPredict?session.prediction:session.transfer;
  const chosen=picked===null?undefined:q.choices[picked];
  const first=isCoach?session.firstCoach:session.firstTransfer;
  const status=chosen?.right?'correct':'incorrect';
  const title=isCoach?'Find the first mistake':isPredict?c.title:'Try it in a new setting';
  const compactPrompt=narrowPrompt[id][isCoach?'coach':isPredict?'prediction':'transfer']||q.prompt;
  if(panel==='lesson')return <Sheet blocks={[<LessonAction key="lesson" c={c} link={lesson}/>]}
    footer={<MainButton label="Back to fieldwork" onPress={()=>setPanel('main')}/>}/>;
  if(panel==='why')return <Sheet blocks={[<T key="why" role="question">{isPredict?'What the readings mean':isCoach?'Check the working':'Why this answer works'}</T>,<T key="reason">{q.why}</T>]}
    footer={<MainButton label="Back to result" onPress={()=>setPanel(previous)}/>}/>;
  if(panel==='more')return <Sheet blocks={[<T key="heading" role="question">Keep exploring</T>,
    <Link key="lesson" label="Related lesson" onPress={()=>setPanel('lesson')}/>,
    <Link key="replay" label="Replay this case" onPress={()=>act({type:'replay'})} disabled={busy}/>,
    <Link key="book" label="Back to cases" onPress={onCases}/>]}
    footer={<MainButton label="Back to result" onPress={()=>setPanel('main')}/>}/>;
  if(phase==='prediction'||phase==='transfer'||phase==='coach'){
    if(compact&&!wide)return <CompactQuestion prompt={compactPrompt}
      choices={<Choices q={q} pick={picked} busy={busy} onPick={pick=>{void apply({type:'pick',pick});}}/>}
      action={<MainButton label={phase==='prediction'?'Test prediction':phase==='coach'?'Check the line':'Check answer'} disabled={busy||picked===null} onPress={()=>act({type:'check'})}/>}/>;
    const left=wide?<View style={s.group}><T role="title">{title}</T>{phase==='prediction'?<FieldPlate id={id} preview/>:
      <T role="note">{isCoach?'Read the three lines in order.':'Use the idea from your measurement, not the numbers from the first case.'}</T>}</View>:undefined;
    return <Sheet art={left} blocks={[
      ...(!wide&&!compact&&phase==='prediction'?[<FieldPlate key="preview" id={id} preview small/>]:[]),
      <T key="prompt" role="question">{compact?compactPrompt:q.prompt}</T>,
      <Choices key="choices" q={q} pick={picked} busy={busy} onPick={pick=>{void apply({type:'pick',pick});}}/>]}
      footer={<MainButton label={phase==='prediction'?'Test prediction':phase==='coach'?'Check the line':'Check answer'} disabled={busy||picked===null} onPress={()=>act({type:'check'})}/>}/>;
  }
  if(phase==='instrument'){
    const scope=<Scope compact={compact&&!wide} id={id} setting={session.setting} lens={session.lens} onLens={value=>{void apply({type:'lens',value});}} disabled={busy} onSet={value=>{void apply({type:'setting',value});}}/>;
    if(compact&&!wide&&panel==='main') return <View style={s.fixedFrame}><View style={s.scopeBody}>{scope}</View>
      <VerdictButton label="Readings" resultStatus={status} onPress={()=>setPanel('readings')}/></View>;
    if(!wide && panel==='main') return <Sheet blocks={[<View key="scope">{scope}</View>]} footer={
      <VerdictButton label="Review measurements" resultStatus={status} onPress={()=>setPanel('readings')}/>}/>;
    return <Sheet art={wide?scope:undefined} blocks={[
      <T key="title" role="question">{chosen?.right?'Your prediction fits':'Compare your prediction'}</T>,
      <T key="hint">{chosen?.hint}</T>,<T key="setting" role="note">{id==='two-clocks'?'Time at the gate: '+c.instrument.settings[session.setting]:'Turning point: '+c.instrument.settings[session.setting]}</T>,<KeyReadings key="record" id={id} setting={session.setting}/>,
      <View key="links" style={s.linkRow}>
        <Link label="Why?" onPress={()=>showWhy(wide?'main':'readings')}/>
        {!wide&&<Link label="Adjust instrument" onPress={()=>setPanel('main')}/>}
        <Link label="Related lesson" onPress={()=>setPanel('lesson')}/>
      </View>]}
      footer={<VerdictButton label={session.compared?'Try a new problem':'Skip to new problem'} resultStatus={status} disabled={busy} onPress={()=>act({type:'transfer'})}/>}/>;
  }
  const continued=first!==null&&picked!==null&&first!==picked;
  return <Sheet art={wide?<View style={s.group}><T role="title">{title}</T><T role="note">{q.prompt}</T></View>:undefined}
    blocks={[<T key="verdict" role="title" live>{chosen?.right?'Correct':'Not quite'}</T>,
      <View key="receipt" style={s.group}>
        <T role="question">{chosen?.label}</T><T>{chosen?.hint}</T>
        {continued&&<T role="note">{(temporary?'Earlier answer this visit: ':'First recorded answer: ')+q.choices[first!].label}</T>}
      </View>,
      <View key="links" style={s.linkRow}>
        <Link label="Why?" onPress={()=>showWhy()}/><Link label="Try again" disabled={busy} onPress={()=>act({type:'retry'})}/>
        {!isCoach&&<Link label="Worked example" onPress={()=>act({type:'coach'})} disabled={busy}/>}
        <Link label="More options" onPress={()=>setPanel('more')}/>
      </View>]}
    footer={<VerdictButton label={isCoach?'Back to problem':'Back to cases'} resultStatus={status} disabled={busy} onPress={isCoach?()=>act({type:'back-to-result'}):onCases}/>}/>;
}
const s=StyleSheet.create({
  compactQuestion:{fontFamily:font.displaySemi,fontSize:18,lineHeight:24},fixedFrame:{flex:1,minHeight:0,paddingHorizontal:12,paddingTop:6,paddingBottom:8,gap:6},scopeBody:{flex:1,minHeight:0,justifyContent:'center'},compactBook:{flex:1,justifyContent:'center',gap:12,paddingHorizontal:12,paddingVertical:8},
  nav:{width:'100%',maxWidth:1050,minHeight:52,flexDirection:'row',alignItems:'center',alignSelf:'center',gap:4,borderBottomWidth:1,paddingHorizontal:9},
  navTitle:{fontFamily:font.displaySemi,fontSize:17,lineHeight:22,flex:1},back:{minHeight:44,width:44,borderRadius:12,alignItems:'center',justifyContent:'center'},
  deskWrap:{flex:1,justifyContent:'center',paddingHorizontal:30,paddingVertical:16},deskBody:{width:'100%',maxWidth:980,alignSelf:'center',flexDirection:'row',alignItems:'center',gap:48},
  deskSingle:{maxWidth:560},deskColumn:{flex:1,gap:14},deskArt:{flex:1},deskFoot:{marginTop:8},group:{gap:10},
  title:{fontFamily:font.display,fontSize:33,lineHeight:39,letterSpacing:-.65},question:{fontFamily:font.displaySemi,fontSize:21,lineHeight:27,letterSpacing:-.2},
  body:{fontFamily:font.body,fontSize:18,lineHeight:25},note:{fontFamily:font.bodyMedium,fontSize:16,lineHeight:22},value:{fontFamily:font.mono,fontSize:21,lineHeight:27},
  tile:{borderRadius:16,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:15,paddingVertical:16},tileWords:{gap:5,flex:1},tileTitle:{fontFamily:font.displaySemi,fontSize:21,lineHeight:26},
  tileHook:{fontFamily:font.body,fontSize:16,lineHeight:22},mini:{width:92,height:76,justifyContent:'center',overflow:'hidden',borderRadius:8},
  choices:{gap:7},option:{borderWidth:1.5,borderRadius:12,flexDirection:'row',alignItems:'center',gap:10,minHeight:48,paddingHorizontal:10,paddingVertical:8},
  choiceText:{fontFamily:font.bodySemi,fontSize:17,lineHeight:23,flex:1},dot:{width:18,height:18,borderRadius:9,borderWidth:2,alignItems:'center',justifyContent:'center'},dotIn:{width:8,height:8,borderRadius:4},
  link:{minHeight:44,paddingHorizontal:7,paddingVertical:7,justifyContent:'center',borderRadius:9},linkText:{fontFamily:font.bodySemi,fontSize:16,lineHeight:22},
  linkRow:{flexDirection:'row',flexWrap:'wrap',gap:3,alignItems:'center'},reading:{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline',gap:5,minHeight:36,borderBottomWidth:1,paddingVertical:4},
  readings:{width:'100%'},readName:{fontFamily:font.bodyMedium,fontSize:16,lineHeight:22},readValue:{fontFamily:font.mono,fontSize:18,lineHeight:24},
});
