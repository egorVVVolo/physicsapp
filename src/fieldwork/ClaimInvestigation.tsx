import {useEffect,useState,type ReactNode} from 'react';
import {Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {useTheme} from '@/theme/ThemeContext';
import {font} from '@/theme/tokens';
import {feedback} from '@/ui/feedback';
import {MainButton,VerdictButton} from '@/ui/parts';
import {LessonRadio} from '@/ui/LessonRadio';
import {RadioGroup} from '@/ui/RadioGroup';
import {CLAIM_CASES,CONCLUSIONS,checkClaim,checkClaimTransfer,getTrial,trialFromFactors,type ClaimCaseId,type Conclusion,type TrialId} from './claimModel';
import {ClaimBenchPlate,ClaimTransferPlate} from './ClaimBenchPlate';
import type {ClaimSession,ClaimAction} from './claimState';
type Props={session:ClaimSession;apply:(a:ClaimAction)=>Promise<boolean>;busy:boolean;temporary:boolean;onCases:()=>void};
const names:Record<Conclusion,string>={supports:'Supports the claim',challenges:'Challenges the claim',inconclusive:'Not enough evidence'};
const readable=(v:number)=>String(Number(v.toFixed(5)));
function Copy({children,title=false,muted=false,live=false}:{children:ReactNode;title?:boolean;muted?:boolean;live?:boolean}){const {palette:p}=useTheme();return <Text accessibilityRole={title?'header':undefined} accessibilityLiveRegion={live?'polite':undefined} style={[title?s.heading:s.body,{color:muted?p.muted:p.ink}]}>{children}</Text>;}
function Btn({id,label,fn,selected=false,a11y,compact=false}:{id:string;label:string;fn:()=>void;selected?:boolean;a11y?:string;compact?:boolean}){const {palette:p}=useTheme();return <Pressable testID={'claim-'+id} accessibilityRole="button" accessibilityLabel={a11y||label} accessibilityState={{selected}} onPress={fn} style={({pressed})=>[s.link,compact&&{paddingHorizontal:6},{backgroundColor:pressed||selected?p.selectBg:p.paper}]}><Text style={[s.buttonText,{color:selected?p.forceText:p.ink}]}>{label}</Text></Pressable>;}
function Knob({id,label,value,fn,other}:{id:string;label:string;value:string;fn:()=>void;other:string}){const {palette:p}=useTheme();return <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}. Change to ${other}`} testID={'claim-'+id} onPress={fn} style={({pressed})=>[s.knob,{borderBottomColor:p.chipLine,backgroundColor:pressed?p.selectBg:'transparent'}]}><Text style={[s.controlName,{color:p.muted}]}>{label}</Text><View style={s.knobValue}><Text testID={'claim-value-'+id} style={[s.measure,{color:p.ink}]}>{value}</Text><Svg width={19} height={19} viewBox="0 0 24 24" aria-hidden><Path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4" fill="none" stroke={p.muted} strokeWidth={1.6} strokeLinejoin="round"/></Svg></View></Pressable>;}
function Numeric({value,unit,limits,fn,busy,label}:{value:number;unit:string;limits:readonly[number,number,number];fn:(n:number)=>void;busy:boolean;label:string}){const {palette:p}=useTheme();const [lo,hi,step]=limits;const button=(plus:boolean)=>{const next=Number((value+(plus?1:-1)*step).toFixed(5)),blocked=next<lo||next>hi;return <Pressable testID={'claim-answer-'+(plus?'plus':'minus')} disabled={blocked} accessibilityRole="button" accessibilityState={{disabled:blocked,busy}} accessibilityLabel={(plus?'Increase ':'Decrease ')+label} onPress={()=>{if(!busy){feedback.step((next-lo)/(hi-lo));fn(next);}}} style={({pressed})=>[s.nudge,{backgroundColor:pressed?p.selectBg:p.paper}]}><Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden><Path d={plus?'M4 12h16m-8-8v16':'M4 12h16'} stroke={blocked?p.lineStrong:p.ink} strokeWidth={2.2} strokeLinecap="round"/></Svg></Pressable>;};return <View style={[s.knob,{borderBottomColor:p.chipLine}]}>{button(false)}<Text accessibilityLiveRegion="polite" testID="claim-answer-value" style={[s.measure,{color:p.ink}]}>{readable(value)+' '+unit}</Text>{button(true)}</View>;}
function Choice({value,picked,fn}:{value:Conclusion;picked:boolean;fn:()=>void}){const {palette:p}=useTheme();return <LessonRadio accessibilityState={{checked:picked}} testID={'claim-pick-'+value} onPress={fn} style={({pressed})=>[s.option,{borderColor:picked?p.select:p.line,backgroundColor:pressed||picked?p.selectBg:p.page}]}><View style={[s.dot,{borderColor:picked?p.select:p.lineStrong}]}>{picked&&<View style={[s.fill,{backgroundColor:p.select}]}/>}</View><Text style={[s.optionLabel,{color:p.ink}]}>{names[value]}</Text></LessonRadio>;}
function Layout({title,art,children,footer,wide,short}:{title?:ReactNode;art?:ReactNode;children?:ReactNode;footer:ReactNode;wide:boolean;short:boolean}){if(wide&&art)return <View style={s.desktop}><View style={s.spread}><View style={s.bigArt}>{art}</View><View style={s.bigBody}>{title}{children}<View style={s.deskFoot}>{footer}</View></View></View></View>;
 return <View style={[s.frame,short&&s.short]}><View style={[s.stack,short&&{gap:5}]}>{title}{art}{children}</View>{footer}</View>;}
function Evidence({id,pins,onOpen,short}:{id:ClaimCaseId;pins:readonly [TrialId,TrialId];onOpen:(index:0|1)=>void;short:boolean}){const {palette:p}=useTheme(),water=id==='floating-force',a=getTrial(id,pins[0]),b=getTrial(id,pins[1]);const row=(label:string,left:string,right:string)=><View key={label} accessible accessibilityLabel={`${label}, run 1: ${left}, run 2: ${right}`} style={[s.tableRow,{borderBottomColor:p.chipLine}]}><Text style={[s.cellLabel,{color:p.muted}]}>{label}</Text>{[left,right].map((x,i)=><Text key={i} style={[s.cellValue,{color:p.ink}]}>{x.split(' ')[0]}</Text>)}</View>;return <View testID="claim-evidence"><View style={s.tableHead}><View style={s.cellLabel}/>{([0,1] as const).map(i=><View key={i} style={s.headerCell}><Btn id={'inspect-'+i} label={'Run '+(i+1)} fn={()=>onOpen(i)} a11y={'Inspect run '+(i+1)} compact={short}/></View>)}</View>
 {row(water?'Mass (g)':'Length (m)',a.group,b.group)}{row(water?'Volume (cm³)':'Area (mm²)',a.setting,b.setting)}{row(water?'Air (N)':'Load (N)',a.readings[0].value,b.readings[0].value)}{row(water?'Water (N)':'Stretch (mm)',a.readings[1].value,b.readings[1].value)}</View>;}
export function ClaimInvestigation({session:g,apply,busy,temporary,onCases}:Props){
 const {width,height,fontScale}=useWindowDimensions(),{palette:p}=useTheme(),wide=width>=840&&height>=525,short=!wide&&(width<365||height/Math.max(1,fontScale)<660);
 const [overlay,setOverlay]=useState<'rig'|'hint'|'why'|'record'|0|1|null>(null),[nested,setNested]=useState(false);
 useEffect(()=>{setOverlay(null);setNested(false);},[g.id,g.phase,g.runs[0],g.runs[1]]);
 const water=g.id==='floating-force',c=CLAIM_CASES[g.id],t=getTrial(g.id,g.trial),isTransfer=g.phase==='transfer'||g.phase==='transfer-result';
 const pins=g.runs[0]&&g.runs[1]?[g.runs[0],g.runs[1]] as const:null;
 const act=(a:ClaimAction)=>{if(!busy)void apply(a);},edit=(a:ClaimAction)=>{if(!busy){feedback.pick();void apply(a);}};
 const openHint=()=>{if(busy)return;if(g.helped){setOverlay('hint');return;}void apply({type:'hint'}).then(ok=>{if(ok){feedback.reveal();setOverlay('hint');}});};
 const primary=(label:string,fn:()=>void,disabled=false)=><MainButton testID="claim-primary" label={label} onPress={fn} disabled={disabled||busy}/>;
 const check=(correct:boolean)=>{if(!busy)void apply({type:'check'}).then(ok=>{if(ok){if(correct)feedback.right();else feedback.wrong();}});};
 const altTarget=trialFromFactors(!(g.trial==='B'||g.trial==='D'),g.trial==='C'||g.trial==='D'), altControl=trialFromFactors(g.trial==='B'||g.trial==='D',!(g.trial==='C'||g.trial==='D'));
 const compare=()=>{setNested(false);setOverlay('record');};
 const shortClaim=water?'More ballast, more upthrust?':'Double length, double stretch?';
 const question=short?shortClaim:(water?'Does adding ballast increase upthrust?':'Does doubling wire length double extension?');
 const guess=g.choice??'inconclusive',pairResult=pins?checkClaim(g.id,pins[0],pins[1],guess):null,transferResult=checkClaimTransfer(g.id,g.answer);
 const detail=overlay==='rig'?c.setup:overlay==='hint'?(isTransfer?c.transferHint:c.hint):null;
 if(overlay!==null){const inspect=typeof overlay==='number'?g.runs[overlay]:null;
  const first=g.first,whyText=isTransfer?transferResult.feedback:pairResult?.feedback;
  const history=first?`${isTransfer?'First transfer check':'First pair checked'}${temporary?' this visit':''}: ${first==='correct'?'correct':'not quite'}.${g.helped?' Hint used on this task.':''}`:'';
  if(overlay==='record'&&pins)return <Layout short={short} wide={wide} title={<Copy title>Your readings</Copy>} footer={<MainButton testID="claim-overlay-back" label={g.phase==='judge'?'Back to my conclusion':'Back to result'} onPress={()=>setOverlay(null)}/>}><Evidence id={g.id} pins={pins} onOpen={n=>{setNested(true);setOverlay(n);}} short={short}/></Layout>;
  return <Layout wide={wide} short={short} title={<Copy title>{typeof overlay==='number'?'Pinned run '+(overlay+1):overlay==='rig'?'The apparatus':overlay==='hint'?'One useful step':'Your evidence'}</Copy>}
    art={inspect?<ClaimBenchPlate id={g.id} trial={inspect} recorded wide={wide} compact={short}/>:undefined}
    footer={<MainButton testID="claim-overlay-back" label={overlay==='why'?'Back to result':overlay==='hint'?'Back to my answer':'Back'} onPress={()=>{if(nested){setNested(false);setOverlay('record');}else setOverlay(null);}}/> }>
    {inspect&&<Copy>{getTrial(g.id,inspect).label}</Copy>}{detail&&<Copy>{detail}</Copy>}
    {overlay==='why'&&<><Copy>{whyText}</Copy>{history&&<Copy muted>{history}</Copy>}</>}
  </Layout>;
 }
 if(g.phase==='setup'){
  const first=!!g.runs[0],other=(g.slot===0?1:0) as 0|1;
  const prior=g.runs[other];
  const plate=<ClaimBenchPlate prior={prior?{trial:prior,slot:other}:undefined} id={g.id} trial={g.trial} recorded={g.runs[g.slot]===g.trial} wide={wide} compact={short}/>;
  return <Layout wide={wide} short={short} title={<Copy title>{question}</Copy>} art={plate} footer={primary('Record run '+(g.slot+1),()=>edit({type:'run'}))}>
   <View><Knob id="target" label={water?'Total mass':'Wire length'} value={t.group} other={getTrial(g.id,altTarget).group} fn={()=>edit({type:'set',trial:altTarget})}/><Knob id="nuisance" label={water?'Volume':'Wire area'} value={t.setting} other={getTrial(g.id,altControl).setting} fn={()=>edit({type:'set',trial:altControl})}/></View>
   <View style={s.links}>{prior?<Btn id={'pinned-'+other} label={'View run '+(other+1)} fn={()=>{setNested(false);setOverlay(other);}}/>:<Btn id="rig" label="Apparatus" fn={()=>setOverlay('rig')}/>}{first&&<Btn id={'slot-'+other} label={'Edit run '+(other+1)} fn={()=>edit({type:'slot',slot:other})}/>}</View>
  </Layout>;
 }
 if(g.phase==='evidence'&&pins){return <Layout wide={wide} short={short} title={<Copy title>{short?'Your readings':'Compare your two recorded runs'}</Copy>} art={wide?<ClaimBenchPlate id={g.id} trial={pins[1]} recorded wide/>:undefined} footer={primary('Judge the claim',()=>act({type:'judge'}))}>
   <Evidence id={g.id} pins={pins} onOpen={setOverlay} short={short}/><View style={s.links}><Btn id="setup" label="Change a run" fn={()=>{act({type:'setup'});}}/></View>
  </Layout>;}
 if(g.phase==='judge'&&pins){return <Layout wide={wide} short={short} title={<Copy title>{question}</Copy>} art={wide?<Evidence id={g.id} pins={pins} onOpen={setOverlay} short={short}/>:undefined} footer={primary('Check conclusion',()=>{if(pairResult)check(pairResult.correct);},!g.choice)}>
  <RadioGroup accessibilityLabel="Conclusion from recorded runs" style={s.options}>{CONCLUSIONS.map(opt=><Choice key={opt} value={opt} picked={g.choice===opt} fn={()=>edit({type:'pick',choice:opt})}/>)}</RadioGroup>
  <View style={s.links}><Btn id="read" label="Readings" fn={compare}/><Btn id="hint" label="Hint" a11y="Show a hint" fn={openHint}/></View></Layout>;}
 if(g.phase==='transfer'){return <Layout wide={wide} short={short} title={<Copy title>{water?'Size the new capsule':'Choose the wire length'}</Copy>}
   art={<ClaimTransferPlate id={g.id} value={g.answer} wide={wide} compact={short}/>} footer={primary(water?'Check volume':'Check length',()=>check(transferResult.correct),!g.edited)}>
    <Copy>{water?'Find the volume fully under water.':'Keep the same alloy, load and area.'}</Copy>
    <Numeric label={water?'volume':'wire length'} fn={value=>act({type:'answer',value})} unit={c.transferUnit} limits={[c.transferMin,c.transferMax,c.transferStep]} value={g.answer} busy={busy}/>
    <View style={s.links}><Btn id="hint" label="Hint" a11y="Show a hint" fn={openHint}/></View></Layout>;}
 const yes=g.checked==='correct',matched=g.matched&&yes,remakePair=!isTransfer&&yes&&!matched;
 const after=()=>{if(!yes)act({type:'retry'});else if(isTransfer)onCases();else if(remakePair){act({type:'setup'});}else act({type:'transfer'});};
 return <Layout short={short} wide={wide} title={<Copy title>{isTransfer?`Your ${water?'volume':'length'}: ${readable(g.answer)} ${c.transferUnit}`:yes&&remakePair?'This pair is inconclusive':names[guess]}</Copy>}
  art={wide&&pins?(isTransfer?<ClaimTransferPlate id={g.id} value={g.answer} wide/>:<Evidence id={g.id} pins={pins} onOpen={setOverlay} short={short}/>):undefined}
  footer={<VerdictButton testID="claim-primary" resultStatus={yes?'correct':'incorrect'} label={!yes?'Try again':isTransfer?'Back to cases':remakePair?'Change a run':'Try a new problem'} disabled={busy} onPress={after}/>}>
  <Copy live>{isTransfer?transferResult.feedback:pairResult?.feedback}</Copy>
  <View style={s.links}>{yes&&<Btn id="why" label="My checks" fn={()=>setOverlay('why')}/>}{!isTransfer&&pins&&<Btn id="record" label="Run record" fn={()=>{compare();}}/>}
   {yes&&isTransfer&&<Btn id="replay" label="Replay" fn={()=>act({type:'replay'})}/>}</View>
 </Layout>;
}
const s=StyleSheet.create({frame:{flex:1,minHeight:0,width:'100%',maxWidth:620,alignSelf:'center',paddingHorizontal:18,paddingTop:8,paddingBottom:8,gap:6},short:{paddingHorizontal:12,paddingTop:3,paddingBottom:5,gap:3},stack:{minHeight:0,flex:1,justifyContent:'center',gap:12},heading:{fontFamily:font.displaySemi,fontSize:21,lineHeight:26,letterSpacing:-.3},body:{fontFamily:font.body,fontSize:18,lineHeight:24},links:{flexDirection:'row',gap:6,alignItems:'stretch'},link:{minHeight:44,flexShrink:1,borderRadius:10,paddingHorizontal:9,paddingVertical:3,alignItems:'center',justifyContent:'center'},buttonText:{fontFamily:font.bodySemi,fontSize:16,lineHeight:21,textAlign:'center'},knob:{flexDirection:'row',minHeight:46,alignItems:'center',justifyContent:'space-between',borderBottomWidth:1,columnGap:5},knobValue:{flexDirection:'row',alignItems:'center',gap:9},controlName:{fontFamily:font.bodyMedium,fontSize:17,lineHeight:22,flexShrink:1},measure:{fontFamily:font.displaySemi,fontSize:21,lineHeight:26},nudge:{width:44,height:44,borderRadius:10,alignItems:'center',justifyContent:'center'},desktop:{flex:1,justifyContent:'center',paddingHorizontal:32,paddingVertical:10},spread:{alignSelf:'center',maxWidth:1040,width:'100%',flexDirection:'row',alignItems:'center',gap:48},bigArt:{flex:1.04},bigBody:{flex:1,gap:12},deskFoot:{marginTop:8},tableHead:{flexDirection:'row',alignItems:'stretch'},headerCell:{flex:1},tableRow:{flexDirection:'row',alignItems:'center',minHeight:36,borderBottomWidth:1,paddingVertical:4},cellLabel:{flex:1.5,fontFamily:font.bodyMedium,fontSize:16,lineHeight:22},cellValue:{flex:1,textAlign:'center',fontFamily:font.displaySemi,fontSize:18,lineHeight:24},options:{gap:6},option:{minHeight:46,flexDirection:'row',gap:10,alignItems:'center',borderWidth:1.5,borderRadius:12,paddingHorizontal:10,paddingVertical:5},optionLabel:{fontFamily:font.bodySemi,fontSize:17,lineHeight:22,flex:1},dot:{width:17,height:17,borderRadius:9,borderWidth:2,alignItems:'center',justifyContent:'center'},fill:{width:7,height:7,borderRadius:4}});
