import {useRef,useState} from 'react';
import {View,StyleSheet, type GestureResponderEvent} from 'react-native';
import Svg,{G,Path,Rect,Circle,Line,Text as SText} from 'react-native-svg';
import {font} from '@/theme/tokens';
import {stageRun,stageAt,stageDesign,railRun,railAt,railDesign,type Point,type GraphCaseId} from './graphModel';

// The trace and its editable handles share the same coordinate transforms, in
// screen points. A larger instrument gets a larger drawing, not scaled labels.
const c={bg:'#142331',grid:'#45596A',axis:'#AEC1D0',ink:'#F1F6FA',active:'#8CE7D0',ref:'#ADC9FF',fill:'#28524F'};
const n=(x:number)=>String(Math.round(x*100)/100);
function Label({x,y,children,anchor='start',color=c.axis,size=14}:{x:number;y:number;children:string;anchor?:'start'|'middle'|'end';color?:string;size?:number}){
 return <SText x={x} y={y} textAnchor={anchor} fill={color} fontSize={size} fontFamily={font.bodySemi}>{children}</SText>;
}
type Handle={key:string;point:Point;axis:'x'|'y';lo:number;hi:number};
type PlateProps={id:GraphCaseId;phase:'explore'|'build'|'transfer';values:Record<string,number>;pinned:boolean;large:boolean;compact:boolean;slimResult:boolean;enabled:boolean;onDraft:(key:string,value:number)=>void;onRelease:(key:string,value:number)=>void;onCancel:()=>void};
export function GraphPlate({id,phase,values:v,pinned,large,compact,slimResult,enabled,onDraft,onRelease,onCancel}:PlateProps){
 const [w,setW]=useState(300);const h=large?268:slimResult?115:compact?135:190;
 const drag=useRef<{h:Handle;dx:number;dy:number;base:number;last:number}|null>(null);
 const stage=id==='stage-light',transfer=phase==='transfer',explore=phase==='explore';
 const tMax=transfer?4:stage?6:4, yMax=stage?(transfer?4:3):16;
 const track=stage&&transfer;
 const x0=32,x1=Math.max(x0+32,w-23),y0=h-(track?57:25),yt=32;
 const x=(t:number)=>x0+(x1-x0)*t/tMax, y=(a:number)=>y0-(y0-yt)*a/yMax;
 const trace=(ps:readonly Point[])=>ps.map((p,i)=>(i?'L':'M')+x(p.t)+' '+y(p.y)).join(' ');
 const peak=v.peak===4?4:2, sensor=v.sensor===1?'right':'left';
 const points=stage?(transfer?[{t:0,y:0},{t:4,y:4}]:explore?stageRun(peak):stageDesign(v.riseEnd,v.brakeStart)):
  explore?railRun(sensor):railDesign(v.start,v.end);
 const other=explore&&pinned?(stage?stageRun(peak===2?4:2):railRun(sensor==='left'?'right':'left')):!stage&&!explore&&!transfer?railRun('left'):null;
 const tickTimes=stage&&!transfer?[0,2,4,6]:[0,2,4];const ys=stage?[0,yMax]:[0,8,16];
 const t=transfer?3:v.cursor;const cursorY=stage?(transfer?3:stageAt(peak,t).speed):railAt(t)[sensor];
 const stageSlice=stage&&explore?[{t:0,y:0},{t:2,y:stageAt(peak,2).speed},{t:2,y:0}]:null;
 const handles:Handle[]=phase!=='build'?[]:stage?[{key:'riseEnd',point:{t:v.riseEnd,y:3},axis:'x',lo:1,hi:v.brakeStart},{key:'brakeStart',point:{t:v.brakeStart,y:3},axis:'x',lo:v.riseEnd,hi:5}]:[{key:'start',point:{t:0,y:v.start},axis:'y',lo:0,hi:16},{key:'end',point:{t:4,y:v.end},axis:'y',lo:0,hi:16}];
 const label=stage?(transfer?`New cart. Speed rises evenly from 0 to 4 metres per second in 4 seconds. Your switch is ${v.mark} metres from the start.`:explore?`Speed peaks at ${peak} seconds. At ${t} seconds, ${n(stageAt(peak,t).speed)} metres per second and ${n(stageAt(peak,t).distance)} metres travelled. Shading ends at the 2-second switch deadline.`:`Your speed trace rises to 3 metres per second at ${v.riseEnd} seconds and begins braking at ${v.brakeStart} seconds. Ends at rest at 6 seconds.`):transfer?`New rail: left sensor reads 5 metres at one second, right sensor reads 4 metres at four seconds. The cart moves east at two metres per second.`:explore?`${sensor} sensor, measuring distance to cart. At ${t} seconds: ${railAt(t)[sensor]} metres.`:`Your right sensor trace starts at ${v.start} metres and ends at ${v.end} metres after 4 seconds. Dashed trace is left sensor, from 2 to 10 metres.`;
 function position(e:GestureResponderEvent){const d=drag.current;if(!d)return;const delta=d.h.axis==='x'?(e.nativeEvent.pageX-d.dx)*tMax/(x1-x0):-(e.nativeEvent.pageY-d.dy)*yMax/(y0-yt);
  d.last=Math.min(d.h.hi,Math.max(d.h.lo,Math.round(d.base+delta)));onDraft(d.h.key,d.last);}
 const axisTitle=stage?'Speed (m/s)':compact&&phase==='build'?'Distance (m)':'Distance to sensor (m)';
 return <View style={[s.plate,{height:h}]} onLayout={e=>setW(e.nativeEvent.layout.width)} testID="graph-plate">
  <View accessible accessibilityRole="image" accessibilityLabel={label} pointerEvents="none" style={StyleSheet.absoluteFill}>
  <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} aria-hidden>
   <Rect width={w} height={h} fill={c.bg}/>
   {!stage&&transfer?<>
    <Label x={14} y={23} size={16} color={c.ink}>New rail · not to scale</Label>
    <Line x1={x0} x2={x1} y1={h*.54} y2={h*.54} stroke={c.grid} strokeWidth={4}/>
    {[x0,x1].map(cx=><Path key={cx} d={`M${cx} ${h*.54-12}v24`} stroke={c.ref} strokeWidth={5}/>)}
    {[.25,.68].map((k,i)=>{const a=x0+k*(x1-x0);return <G key={i}><Rect x={a-9} y={h*.54-12} width={18} height={8} rx={2} fill={c.active}/><Circle cx={a-5} cy={h*.54-3} r={2.6} fill={c.ink}/><Circle cx={a+5} cy={h*.54-3} r={2.6} fill={c.ink}/><Label x={a} y={h*.54+23} anchor="middle">{i?'4 s':'1 s'}</Label></G>})}
    <Label x={x0-18} y={h-10} color={c.ref}>Left: 5 m at 1 s</Label><Label x={x1+15} y={h-10} anchor="end" color={c.ref}>Right: 4 m at 4 s</Label>
   </>:<>
    <Label x={12} y={20} color={c.ink} size={15}>{axisTitle}</Label>
    {compact&&phase==='build'&&!stage&&<Label x={w-12} y={20} anchor="end" color={c.ref}>Dashed left: 2 to 10 m</Label>}
    {stage&&explore&&<Label x={w-12} y={20} anchor="end" color={c.active}>Shade: first 2 s</Label>}
    {pinned&&explore&&<Label x={x1-4} y={y0-5} anchor="end" color={c.ref} size={14}>{'Dashed: '+(stage?(peak===2?'late':'early'):(sensor==='left'?'right':'left'))}</Label>}
    {ys.map(v=><G key={v}><Line x1={x0} x2={x1} y1={y(v)} y2={y(v)} stroke={c.grid}/><Label x={x0-7} y={y(v)+4} anchor="end">{String(v)}</Label></G>)}
    {tickTimes.map(t=><G key={t}><Line x1={x(t)} x2={x(t)} y1={yt} y2={y0} stroke={c.grid} strokeDasharray="2 5"/><Label x={x(t)} y={y0+19} anchor="middle">{t+' s'}</Label></G>)}
    {stageSlice&&<Path d={trace(stageSlice)+' Z'} fill={c.fill}/>}
    {other&&<Path d={trace(other)} fill="none" stroke={c.ref} strokeWidth={2.5} strokeDasharray="6 5"/>}
    <Path d={trace(points)} fill="none" stroke={c.active} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round"/>
    {(explore||stage&&transfer)&&<><Line x1={x(t)} x2={x(t)} y1={yt} y2={y0} stroke={c.ink} strokeWidth={1.5} strokeDasharray="3 3"/><Circle cx={x(t)} cy={y(cursorY)} r={4.5} stroke={c.bg} strokeWidth={2} fill={c.ink}/></>}
    {track&&<G><Line x1={x0} x2={x1} y1={h-15} y2={h-15} stroke={c.grid} strokeWidth={3}/><Line x1={x0} x2={x0} y1={h-22} y2={h-8} stroke={c.axis}/><Line x1={x1} x2={x1} y1={h-22} y2={h-8} stroke={c.axis}/><Path d={`M${x0+(x1-x0)*v.mark/10-6} ${h-28}h12l-6 10Z`} fill={c.active}/><Label x={x0+2} y={h-1}>0 m</Label><Label x={x1-2} y={h-1} anchor="end">10 m</Label></G>}
    {handles.map((v,i)=>i===0?<Circle key={v.key} cx={x(v.point.t)} cy={y(v.point.y)} r={6} strokeWidth={2.3} stroke={c.ink} fill={c.bg}/>:<Rect key={v.key} x={x(v.point.t)-5.5} y={y(v.point.y)-5.5} width={11} height={11} stroke={c.ink} strokeWidth={2.3} fill={c.bg}/>)}
   </>}
  </Svg></View>
  {enabled&&handles.map(h=><View key={h.key} testID={'graph-drag-'+h.key} accessible={false} importantForAccessibility="no" aria-hidden style={[s.grip,{left:x(h.point.t)-22,top:y(h.point.y)-22}]}
    onStartShouldSetResponder={()=>true} onResponderGrant={e=>{drag.current={h,dx:e.nativeEvent.pageX,dy:e.nativeEvent.pageY,base:v[h.key],last:v[h.key]};}}
    onResponderMove={position} onResponderRelease={e=>{position(e);const d=drag.current;drag.current=null;if(d&&d.last!==d.base)onRelease(d.h.key,d.last);else onCancel();}} onResponderTerminationRequest={()=>false} onResponderTerminate={()=>{drag.current=null;onCancel();}}/>)}
 </View>;
}
const s=StyleSheet.create({plate:{width:'100%',backgroundColor:c.bg,borderRadius:14,overflow:'hidden'},grip:{position:'absolute',height:44,width:44}});
