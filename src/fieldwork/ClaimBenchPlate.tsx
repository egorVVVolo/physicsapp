import {useState} from 'react';
import {StyleSheet,View} from 'react-native';
import Svg,{Circle,G,Line,Path,Rect,Text as SText} from 'react-native-svg';
import {font} from '@/theme/tokens';
import {getTrial,type ClaimCaseId,type TrialId} from './claimModel';

const color={back:'#142331',rule:'#66818D',pale:'#B9CAD5',ink:'#F4F7FA',water:'#20495D',teal:'#95E3CF',metal:'#A6C6FA',inside:'#303C49'};
function L({x,y,v,at='start',size=14,tint=color.ink}:{x:number;y:number;v:string;at?:'start'|'middle'|'end';size?:number;tint?:string}){return <SText x={x} y={y} textAnchor={at} fill={tint} fontSize={size} fontFamily={font.bodySemi}>{v}</SText>}
const idB=(t:TrialId)=>t==='B'||t==='D', idC=(t:TrialId)=>t==='C'||t==='D';
/** Both depictions use the same physical datum. Ballast changes internal pellets,
 * never the outside of the capsule; wet capsules stay clear of both surface and bottom. */
export function ClaimBenchPlate({id,trial,recorded=false,wide=false,compact=false,prior}:{prior?:{trial:TrialId;slot:0|1};id:ClaimCaseId;trial:TrialId;recorded?:boolean;wide?:boolean;compact?:boolean}){
 const [w,setW]=useState(300),h=wide?240:compact?135:185;const water=id==='floating-force',tr=getTrial(id,trial),long=idB(trial),thick=idC(trial);
 const overview=(water?'The capsule hangs freely from a force meter, first in air then fully under water, not touching the tank.':'A wire hangs from a fixed clamp. The alloy and the 20 newton load are fixed. The dial magnifies extension.');
 const earlier=prior?getTrial(id,prior.trial):null;
 const pin=prior&&earlier?'Pinned '+(prior.slot+1)+': '+(water?'air '+earlier.readings[0].value+' · water '+earlier.readings[1].value:earlier.readings[1].value+' stretch'):null;
 const info=(pin?pin+'. ':'')+`${overview} ${tr.group}, ${tr.setting}. `+(recorded?tr.readings.map(r=>`${r.label}: ${r.value}`).join('. '):'Unrecorded setup.');
 // Actual measured values appear only for a recorded trial. Geometry can be used to set up a trial without giving away the outcome.
 const drawCapsule=(cx:number,immersed:boolean)=>{const hh=h*.23*(thick?.93:1),cw=Math.min(56,w*.16)*(thick?.93:1),cy=h*.66,yy=cy-hh/2,sz=Math.min(4.5,cw/10),left=cx-cw/2,right=cx+cw/2;
  return <G key={String(immersed)}>
   {immersed&&<><Rect x={cx-w*.20} y={h*.48} width={w*.4} height={h*.37} fill={color.water}/><Path d={`M${cx-w*.2} ${h*.42}V${h*.85}H${cx+w*.2}V${h*.42}`} fill="none" stroke={color.rule} strokeWidth={2}/><Line x1={cx-w*.20} x2={cx+w*.20} y1={h*.48} y2={h*.48} stroke={color.teal} strokeWidth={1.6}/></>}
   <Line x1={cx-17} x2={cx+17} y1={h*.14} y2={h*.14} stroke={color.pale} strokeWidth={2.5}/><Rect x={cx-6} y={h*.14} width={12} height={h*.22} rx={4} fill={color.inside} stroke={color.pale} strokeWidth={1.5}/>
   <Path d={`M${cx} ${h*.16}l-3 ${h*.025} 6 ${h*.025} -6 ${h*.025} 6 ${h*.025} -3 ${h*.024}v${h*.03}`} fill="none" stroke={color.metal} strokeWidth={1.5}/>
   {recorded&&<Line x1={cx-9} x2={cx+9} y1={h*(.15+.19*parseFloat(tr.readings[immersed?1:0].value)/2.5)} y2={h*(.15+.19*parseFloat(tr.readings[immersed?1:0].value)/2.5)} stroke={color.teal} strokeWidth={2.2}/>}
   <Line x1={cx} x2={cx} y1={h*.36} y2={yy} stroke={color.ink} strokeWidth={2}/>
   <Rect x={left} y={yy} width={cw} height={hh} rx={hh*.46} fill={color.inside} stroke={color.metal} strokeWidth={2.6}/><Line x1={left+cw*.16} x2={right-cw*.16} y1={yy+hh*.24} y2={yy+hh*.24} stroke={color.rule}/>
   {(long?[-1,0,1]:[0]).map(k=><Circle key={k} cx={cx+k*sz*2.35} cy={cy+sz*.7} r={sz} fill={color.teal}/>)}
   <L x={cx} y={h-6} at="middle" size={15} v={(immersed?'Water':'Air')+(recorded?' · '+(tr.readings[immersed?1:0]?.value??''):'')}/>
  </G>};
 const wireX=w*.26,clampY=h*.18,rest=clampY+h*(long?.39:.195), extensionValue=recorded?(parseFloat(tr.readings.find(r=>r.label.toLowerCase().includes('extension'))?.value??'0')):0,dx=w*.68,dy=h*.51,rad=Math.min(w*.14,h*.27),dot=(j:number)=>{const a=(-155+j*130/4)*Math.PI/180;return [dx+Math.cos(a)*rad,dy+Math.sin(a)*rad]},needle=dot(Math.min(4,Math.max(0,extensionValue*10)));
 return <View style={[s.plate,{height:h}]} onLayout={e=>setW(e.nativeEvent.layout.width)} testID="claim-plate" accessible accessibilityRole="image" accessibilityLabel={info}>
  <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} aria-hidden>
   <Rect width={w} height={h} fill={color.back}/>{pin&&<L x={w/2} y={14} v={pin} at="middle" size={14} tint={color.teal}/>}
   {water?<>{drawCapsule(w*.26,false)}{drawCapsule(w*.74,true)}</>:<>
    <Path d={`M${wireX-27} ${clampY-4}h54v6h-54Z`} fill={color.rule}/><Line x1={wireX} x2={wireX} y1={clampY} y2={rest} stroke={color.metal} strokeWidth={thick?4.2:3}/>
    <Path d={`M${wireX} ${rest}v5m-8 0h16l6 18h-28Z`} stroke={color.ink} strokeWidth={1.5} fill={color.inside}/><L x={wireX} y={h-8} v="Load: 20 N" at="middle" size={15}/>
    <Path d={`M${dot(0).join(' ')} A${rad} ${rad} 0 0 1 ${dot(4).join(' ')}`} fill="none" stroke={color.rule} strokeWidth={2}/>
    {[0,1,2,3,4].map(j=>{const [a,b]=dot(j);return <Line key={j} x1={a} y1={b} x2={dx+(a-dx)*.83} y2={dy+(b-dy)*.83} stroke={color.pale} strokeWidth={2}/>})}
    {recorded&&<><Line x1={dx} x2={dx+(needle[0]-dx)*.82} y1={dy} y2={dy+(needle[1]-dy)*.82} stroke={color.teal} strokeWidth={3}/><Circle cx={dx} cy={dy} r={3} fill={color.teal}/></>}
    <L x={dx} y={dy+23} at="middle" v={recorded?tr.readings.find(r=>r.label.toLowerCase().includes('extension'))?.value??'':'Not measured'} size={recorded?20:14}/><L x={dx} y={h-8} at="middle" v="Extension dial" size={15}/>
   </>}
  </Svg></View>;
}
const s=StyleSheet.create({plate:{width:'100%',backgroundColor:color.back,borderRadius:14,overflow:'hidden'}});

/** A new specimen, not a rescaled copy of either measured run. A pointer shows
 * the learner's proposed measurement; the target endpoint is not disclosed. */
export function ClaimTransferPlate({id,value,wide=false,compact=false}:{id:ClaimCaseId;value:number;wide?:boolean;compact?:boolean}){
 const [w,setW]=useState(300),water=id==='floating-force',h=wide?220:compact?120:153,x0=21,x1=w-21,y=h*.70;
 const lo=water?20:.4,hi=water?180:3.2,ticks=water?8:7,where=x0+(x1-x0)*(value-lo)/(hi-lo),unit=water?'cm³':'m';
 const info=water?`New sealed capsule. 2.5 newtons in air; 1.3 newtons when fully immersed. Water density 1 gram per cubic centimetre. Gravitational field strength 10 newtons per kilogram. Your volume: ${value} cubic centimetres.`:`New wire: a 0.80 metre wire stretches 0.24 millimetres. Keep the same alloy, load and area in the elastic range. Target extension: 0.60 millimetres. Your proposed original length: ${value} metres.`;
 return <View style={[s.plate,{height:h}]} onLayout={e=>setW(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={info} testID="claim-transfer-plate"><Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} aria-hidden>
   <L x={14} y={h*.23} size={16} v={water?'In air: 2.5 N':'0.80 m wire: 0.24 mm stretch'}/>{water&&<L x={w-14} y={h*.23} size={16} at="end" v="In water: 1.3 N"/>}
   <L x={14} y={h*.44} size={15} tint={color.pale} v={water?'Water: 1 g/cm³ · g = 10 N/kg':'Target stretch: 0.60 mm'}/>
   <Line x1={x0} x2={x1} y1={y} y2={y} stroke={color.rule} strokeWidth={2}/>
   {Array.from({length:ticks+1},(_,i)=><Line key={i} x1={x0+(x1-x0)*i/ticks} x2={x0+(x1-x0)*i/ticks} y1={y} y2={y+(i===0||i===ticks?9:5)} stroke={color.pale}/>)}
   <Path d={`M${where-6} ${y-12}h12l-6 10Z`} fill={color.teal}/>
   <L x={x0-6} y={h-6} v={lo+' '+unit} tint={color.pale}/><L x={x1+6} y={h-6} v={hi+' '+unit} tint={color.pale} at="end"/>
 </Svg></View>;
}
