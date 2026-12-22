import {useState,type ReactNode} from 'react';
import {Pressable,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {useTheme} from '@/theme/ThemeContext';
import {font} from '@/theme/tokens';
import {feedback} from '@/ui/feedback';
import {MainButton,VerdictButton} from '@/ui/parts';
import {stageAt,railAt,graphFeedback} from './graphModel';
import {GraphPlate} from './GraphPlate';
import type {GraphSession,GraphAction} from './graphState';

type Props={session:GraphSession;apply:(action:GraphAction)=>Promise<boolean>;busy:boolean;temporary:boolean;onCases:()=>void};
const fmt=(n:number)=>String(Math.round(n*100)/100);
function Words({children,body=false,muted=false,live=false}:{children:ReactNode;body?:boolean;muted?:boolean;live?:boolean}){
 const {palette:p}=useTheme();return <Text style={[body?s.body:s.heading,{color:muted?p.muted:p.ink}]} accessibilityRole={body?undefined:'header'} accessibilityLiveRegion={live?'polite':undefined}>{children}</Text>;
}
function SmallButton({id,label,a11y,run,disabled=false,selected}:{id:string;label:string;a11y?:string;run:()=>void;disabled?:boolean;selected?:boolean}){
 const {palette:p}=useTheme();return <Pressable testID={'graph-'+id} accessibilityRole="button" accessibilityLabel={a11y||label} accessibilityState={{selected,disabled}} disabled={disabled}
  onPress={run} style={({pressed})=>[s.smallBtn,{backgroundColor:pressed||selected?p.selectBg:p.paper,opacity:disabled?.6:1}]}><Text style={[s.smallCopy,{color:selected?p.forceText:p.ink}]}>{label}</Text></Pressable>;
}
function Stepper({field,title,unit,value,min,max,step=1,change,busy}:{field:string;title:string;unit:string;value:number;min:number;max:number;step?:number;change:(k:string,n:number)=>void;busy:boolean}){
 const {palette:p}=useTheme();function button(sign:-1|1){const next=value+step*sign,disabled=next<min||next>max;return <Pressable testID={`graph-${field}-${sign<0?'minus':'plus'}`} accessibilityRole="button" accessibilityState={{disabled,busy}} disabled={disabled} accessibilityLabel={(sign<0?'Decrease ':'Increase ')+title.toLowerCase()} onPress={()=>{if(busy)return;feedback.step((next-min)/Math.max(max-min,1));change(field,next);}}
  style={({pressed})=>[s.nudge,{backgroundColor:pressed?p.selectBg:disabled?'transparent':p.paper}]}><Svg width={22} height={22} viewBox="0 0 24 24" aria-hidden><Path d={sign<0?'M5 12h14':'M5 12h14m-7-7v14'} fill="none" stroke={disabled?p.lineStrong:p.ink} strokeWidth={2} strokeLinecap="round"/></Svg></Pressable>;}
 return <View style={[s.row,{borderBottomColor:p.chipLine}]}>{button(-1)}<View style={s.setting}><Text style={[s.controlName,{color:p.muted}]}>{title}</Text><Text testID={'graph-value-'+field} accessibilityLiveRegion="polite" style={[s.settingValue,{color:p.ink}]}>{fmt(value)+' '+unit}</Text></View>{button(1)}</View>;
}
function Shell({board,title,controls,footer,wide,compact}:{board:ReactNode;title:ReactNode;controls:ReactNode;footer:ReactNode;wide:boolean;compact:boolean}){
 const column=<View style={[s.controls,compact&&{gap:4}]}>{title}{controls}</View>;
 if(wide)return <View style={s.desktop}><View style={s.spread}><View style={s.boardWide}>{board}</View><View style={s.columnWide}>{column}<View style={s.footWide}>{footer}</View></View></View></View>;
 return <View style={[s.frame,compact&&s.frameNarrow]}><View style={[s.stack,compact&&{gap:5}]}>{title}{board}{controls}</View><View style={s.footer}>{footer}</View></View>;
}
export function GraphInvestigation({session:g,apply,busy,temporary,onCases}:Props){
 const {width,height,fontScale}=useWindowDimensions(),{palette:p}=useTheme();
 const compact=width<365||height/Math.max(1,fontScale)<660,wide=width>=840&&height>=525;
 const [overlay,setOverlay]=useState<'hint'|'why'|null>(null);
 const [draft,setDraft]=useState<{key:string;value:number}|null>(null);
 const v=draft?{...g.values,[draft.key]:draft.value}:g.values;
 const stage=g.id==='stage-light', explore=g.phase==='explore', result=g.phase==='result'||g.phase==='transfer-result';
 const task=g.phase==='transfer'||g.phase==='transfer-result'?'transfer':'build',transfer=task==='transfer';
 const first=g.first,correct=g.checked==='correct',act=(a:GraphAction)=>void apply(a);
 const change=(key:string,value:number)=>{void apply({type:'set',key,value}).finally(()=>setDraft(null));};
 const hint=stage?(transfer?'At 3 s, read the speed. The distance is the area of a triangle, not the height of its tip.':'Compare the time spent speeding up and slowing down. Then add the area of the two triangles and the rectangle.'):(transfer?'The two readings were taken at different times. Sketch the distance the cart covers between them.':'At any one instant, the two sensors’ distances add up to the length of the rail. Use that at each end of the trace.');
 const why=stage?(transfer?'At 3 s the cart is moving at 3 m/s. The area under its speed graph so far is ½ × 3 s × 3 m/s = 4.5 m. Place the switch there.':'Two seconds up and two down leave two seconds at full speed. Each ramp covers ½ × 2 × 3 = 3 m. The flat section adds 6 m, for 12 m in total.'):(transfer?'From 1 s to 4 s the cart goes 2 × 3 = 6 m east. The full rail is 5 m + 6 m + 4 m = 15 m long.':'The left reading rises from 2 m to 10 m. Since both simultaneous readings span 16 m, the right sensor falls from 14 m to 6 m. The cart still moves east.');
 const obj=stage?(explore?'Which run reaches the 2 m switch by 2 s?':transfer?'New cart: 0 to 4 m/s evenly in 4 s. Where should the switch be at 3 s?':'Cover 12 m in 6 s. Reach 3 m/s with equal ramp times.'):(explore?'The cart moves east. What does each sensor see?':transfer?'New rail, same cart speed: 2 m/s east. How long is the rail?':'Build the right sensor’s trace. The rail is 16 m long.');
 const reasoning=graphFeedback(g.id,task,v).feedback;
 const peak=v.peak===4?4:2, sensor=v.sensor===1?'right':'left';
 const short=compact&&!wide;
 const liveReading=short?(stage?`${peak===2?'Early':'Late'} · ${fmt(stageAt(peak,v.cursor).distance)} m · ${stageAt(peak,v.cursor).lit?'on':'off'}`:`${sensor==='left'?'Left':'Right'}: ${fmt(railAt(v.cursor)[sensor])} m`):stage?`${peak===2?'Early':'Late'} peak: ${fmt(stageAt(peak,v.cursor).distance)} m · light ${stageAt(peak,v.cursor).lit?'on':'off'}`:`${sensor==='left'?'Left':'Right'} sensor: ${fmt(railAt(v.cursor)[sensor])} m`;
 const shortWhy=stage?(transfer?'At 3 s, the area is ½ × 3 s × 3 m/s = 4.5 m. The height is a speed, not a length.':'Each ramp covers ½ × 2 × 3 = 3 m. Cruising adds 6 m. That makes 12 m.'):(transfer?'5 m from the left + 6 m rolled east + 4 m to the right = 15 m.':'Each pair sums to 16 m: 2 + 14 at the start; 10 + 6 at the end. Right range falls as the cart rolls east.');
 const reference=stage?`Dashed: ${peak===2?'late':'early'} peak`:`Dashed: ${sensor==='left'?'right':'left'} sensor`;
 const step=(field:string,title:string,unit:string,min:number,max:number,by=1)=><Stepper key={field} {...{field,title,unit,min,max,busy,change}} value={v[field]} step={by}/>;
 const board=<View style={[s.art,compact&&{gap:4}]}><GraphPlate id={g.id} phase={explore?'explore':task} values={v} pinned={g.pinned} large={wide} compact={compact} slimResult={short&&result} enabled={!busy&&!result&&overlay===null} onDraft={(key,value)=>setDraft({key,value})} onRelease={change} onCancel={()=>setDraft(null)}/>
  {explore?<View><Text testID="graph-reading" style={[s.reading,{color:p.ink}]} accessibilityLiveRegion="polite">{liveReading}</Text>{g.pinned&&!short&&<Text style={[s.note,{color:p.muted}]}>{reference}</Text>}</View>:!stage&&!transfer&&!short?<Text style={[s.note,{color:p.muted}]}>Dashed left: 2 m to 10 m in 4 s.</Text>:null}</View>;
 // A hint / full working gets its own screen. Even very large text never pushes
 // the graph off a construction screen to make room for a paragraph of prose.
 if(overlay){return <View style={s.explanation}><View style={s.explainBody}><Words>{overlay==='hint'?'One useful step':'Read the graph'}</Words><Words body>{overlay==='hint'?hint:short?shortWhy:why}</Words>{overlay==='why'&&first!==null&&<Words body muted>{`${temporary?'First check this visit':'First check'}: ${first==='correct'?'correct':'not quite'}.${g.helped?' Hint used on this task.':''}`}</Words>}</View><MainButton testID="graph-overlay-back" label={overlay==='hint'?'Back to my graph':'Back to result'} onPress={()=>setOverlay(null)}/></View>;}
 const showHint=()=>{feedback.reveal();if(g.helped){setOverlay('hint');return;}void apply({type:'hint'}).then(ok=>{if(ok)setOverlay('hint');});};
 let controls:ReactNode,footer:ReactNode;
 if(explore){controls=<View style={[s.controls,compact&&{gap:3}]}>{step('cursor','Read at','s',0,stage?6:4)}
  <View style={s.tools}><SmallButton id="alt" label={stage?(peak===2?(short?'Late peak':'Try late peak'):(short?'Early peak':'Try early peak')):(sensor==='left'?(short?'Use right':'Right sensor'):(short?'Use left':'Left sensor'))} run={()=>{feedback.pick();change(stage?'peak':'sensor',stage?(peak===2?4:2):(v.sensor===0?1:0));}} disabled={busy}/>
  <SmallButton id="pin" label={g.pinned?(short?'Hide overlay':'Hide overlay'):(short?'Compare':'Overlay both')} selected={g.pinned} run={()=>{feedback.pick();act({type:'pin'});}} disabled={busy}/></View></View>;
 footer=<MainButton testID="graph-primary" label={short?'Build the graph':stage?'Build a speed graph':'Build a sensor graph'} onPress={()=>act({type:'build'})} disabled={busy}/>;
 }else if(!result){controls=<View style={[s.controls,compact&&{gap:2}]}>{transfer?stage?step('mark','Switch position','m',0,10,.5):step('length','Rail length','m',0,24):stage?<>{step('riseEnd',short?'Reach 3 m/s':'Reach top speed','s',1,Math.min(5,v.brakeStart))}{step('brakeStart',short?'Brake at':'Start braking','s',Math.max(1,v.riseEnd),5)}</>:<>{step('start',short?'At 0 s':'Distance at 0 s','m',0,16)}{step('end',short?'At 4 s':'Distance at 4 s','m',0,16)}</>}
 <View style={s.links}><SmallButton id="hint" label="Hint" a11y="Show a hint" run={showHint} disabled={busy}/>{!transfer&&<SmallButton id="explore" label={short?"Review run":"See experiment"} run={()=>act({type:'explore'})} disabled={busy}/>}</View></View>;
 footer=<MainButton testID="graph-primary" label={transfer?(stage?'Check switch':'Check rail length'):'Check my graph'} disabled={busy||!g.edited||draft!==null} onPress={()=>{const expected=graphFeedback(g.id,task,g.values).correct;void apply({type:'check'}).then(ok=>{if(ok){if(expected)feedback.right();else feedback.wrong();}});}}/>;
 }else{controls=<View style={[s.controls,compact&&{gap:4}]}><Words body live>{reasoning}</Words>
 {g.helped&&!short&&<Text style={[s.note,{color:p.muted}]}>Hint used on this task</Text>}
 {!short&&g.first!==null&&g.first!==g.checked&&<Text style={[s.note,{color:p.muted}]}>{temporary?'First check this visit: ':'First check: '}{first==='correct'?'correct':'not quite'}</Text>}
 <View style={s.links}>{correct&&<SmallButton id="why" label="Why?" run={()=>{feedback.reveal();setOverlay('why');}}/>}
 {correct&&transfer&&<SmallButton id="rerun" label="Replay" run={()=>act({type:'replay'})} disabled={busy}/>}
 {!correct&&!short&&<SmallButton id="hint-result" label="Back to cases" run={onCases}/>}</View></View>;
 footer=<VerdictButton testID="graph-primary" label={!correct?'Adjust my answer':transfer?'Back to cases':'Try a new problem'} resultStatus={correct?'correct':'incorrect'} disabled={busy} onPress={!correct?()=>act({type:'retry'}):transfer?onCases:()=>act({type:'transfer'})}/>;
 }
 const compactObj=stage?(explore?'Reach 2 m by 2 s?':transfer?'Where will the cart be at 3 s?':'12 m in 6 s. Equal ramps to 3 m/s.'):(explore?'Which sensor distance falls?':transfer?'Find the rail length. Cart: 2 m/s east.':'A 16 m rail. Build the right trace.');
 const title=short&&result&&!transfer?null:<Words>{result?(transfer?(stage?'Your switch: '+fmt(v.mark)+' m':'Your rail: '+fmt(v.length)+' m'):'Your graph'):(short?compactObj:obj)}</Words>;
 return <Shell wide={wide} compact={compact} board={board} title={title} controls={controls} footer={footer}/>;
}
const s=StyleSheet.create({
 frame:{flex:1,minHeight:0,width:'100%',maxWidth:620,alignSelf:'center',paddingHorizontal:18,paddingTop:8,paddingBottom:8,gap:6},frameNarrow:{paddingHorizontal:12,paddingTop:4,paddingBottom:6,gap:3},
 stack:{flex:1,minHeight:0,justifyContent:'center',gap:12},footer:{width:'100%'},heading:{fontFamily:font.displaySemi,fontSize:21,lineHeight:26,letterSpacing:-.3},body:{fontFamily:font.body,fontSize:18,lineHeight:24},
 art:{gap:8},reading:{fontFamily:font.displaySemi,fontSize:19,lineHeight:24},note:{fontFamily:font.bodyMedium,fontSize:15,lineHeight:20},row:{minHeight:45,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:3,borderBottomWidth:1},
 nudge:{height:44,width:44,borderRadius:10,alignItems:'center',justifyContent:'center'},setting:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',paddingHorizontal:4,columnGap:6},
 controlName:{fontFamily:font.bodyMedium,fontSize:16,lineHeight:21,flexShrink:1},settingValue:{fontFamily:font.displaySemi,fontSize:19,lineHeight:24},controls:{gap:8},tools:{flexDirection:'row',gap:6,alignItems:'stretch'},
 smallBtn:{minHeight:44,flexShrink:1,justifyContent:'center',alignItems:'center',borderRadius:10,paddingHorizontal:9,paddingVertical:3},smallCopy:{fontFamily:font.bodySemi,fontSize:16,lineHeight:21,textAlign:'center'},links:{flexDirection:'row',alignItems:'stretch',gap:7},
 desktop:{flex:1,justifyContent:'center',paddingHorizontal:32,paddingVertical:10},spread:{alignSelf:'center',width:'100%',maxWidth:1040,flexDirection:'row',alignItems:'center',gap:48},boardWide:{flex:1.15},columnWide:{flex:1},footWide:{marginTop:18},
 explanation:{flex:1,alignSelf:'center',width:'100%',maxWidth:580,padding:16,gap:16},explainBody:{flex:1,justifyContent:'center',gap:12},
});
