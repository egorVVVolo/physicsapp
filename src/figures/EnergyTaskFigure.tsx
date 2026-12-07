import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { EnergyTaskFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, type Palette } from '@/theme/tokens';
import { brakeGeometry, coasterGeometry, describeEnergyTask, stairsGeometry } from './energy-task';

type Ink = { p: Palette; accent: string; tint: string };
type LabelProps = { x: number; y: number; text: string; fill: string; size?: number; anchor?: 'start'|'middle'|'end'; bold?: boolean };
function Label({x,y,text,fill,size=15,anchor='start',bold=false}: LabelProps) {
  return <SvgText x={x} y={y} fill={fill} fontFamily={bold?font.displaySemi:font.bodyMedium} fontSize={size} textAnchor={anchor}>{text}</SvgText>;
}
function bracket(x1:number,y1:number,x2:number,y2:number) {
  return x1===x2 ? `M${x1-4} ${y1}h8 M${x1} ${y1}V${y2} M${x2-4} ${y2}h8`
    : `M${x1} ${y1-4}v8 M${x1} ${y1}H${x2} M${x2} ${y2-4}v8`;
}
function arrow(x:number,y:number,dx:number) {
  const end=x+dx, head=dx>0?-6:6;
  return `M${x} ${y}H${end} M${end+head} ${y-4} L${end} ${y}l${head} 4`;
}

function Stairs({f,p,accent,tint}:Ink & {f:Extract<EnergyTaskFig,{scene:'stairs'}>}) {
  const {left,base,right,top,points}=stairsGeometry(f.rise,f.run);
  const stair=points.map(({x,y})=>`L${x} ${y}`).join(' ');
  const landing=right+38, dim=landing+18;
  return <>
    <Path d={`M${left-29} ${base} ${stair} H${landing} V${base} Z`} fill={p.drawFill} />
    <Path d={`M${left-29} ${base} ${stair} H${landing}`} fill="none" stroke={p.ink} strokeWidth={2.8} strokeLinejoin="round" />
    <Line x1={left-29} x2={dim+5} y1={base} y2={base} stroke={p.lineStrong} strokeWidth={1} />
    {/* The figure establishes which two levels a student's mass actually moves between. */}
    <G transform={`translate(${right+19} ${top})`} strokeLinejoin="round" strokeLinecap="round">
      <Circle cx={0} cy={-25} r={4.3} fill={p.draw} />
      <Path d="M-1 -19q-4 0 -5 5l-2 6 4 1 4-7 4 5 5 1" stroke={p.draw} strokeWidth={3} fill="none"/>
      <Path d="M-1 -17l-3 9 2 6 -4 1 M-2 -8l6 7h4" stroke={p.draw} strokeWidth={3} fill="none"/>
      <Path d="M-1 -18l-3 8 6 1 2-7z" fill={tint} stroke={accent} strokeWidth={1.4}/>
    </G>
    <Label x={right-1} y={top-15} anchor="end" text={`${f.mass} kg`} fill={p.ink} bold />
    <Path d={bracket(dim,top,dim,base)} stroke={accent} strokeWidth={1.6} fill="none" />
    <Path d={bracket(left,base+12,right,base+12)} stroke={accent} strokeWidth={1.6} fill="none" />
    <Label x={dim+9} y={(base+top)/2+5} text={`${f.rise.toFixed(1)} m`} fill={accent} bold />
    <Label x={(left+right)/2} y={base+28} anchor="middle" text={`${f.run.toFixed(1)} m`} fill={accent} bold />
  </>;
}

function Braking({p,accent,tint}:Ink) {
  return <>
    <Line x1={157} y1={11} x2={157} y2={122} stroke={p.line} strokeWidth={1}/>
    {brakeGeometry.map(({x,speed,force},i)=><G key={i}>
      <Label x={x} y={23} anchor="middle" size={14} text={`Trial ${i+1}`} fill={p.muted} />
      <Path d={arrow(x-11,49,speed)} fill="none" stroke={p.ink} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"/>
      <Label x={x-11+speed/2} y={43} anchor="middle" size={14} bold text={i?'2v':'v'} fill={p.ink} />
      {/* Identical body and tire dimensions: the two lanes are trials of the same car. */}
      <G transform={`translate(${x} 78)`}>
        <Path d="M-29 1l2-8 9-2 8-8H7l12 9 11 2 3 6-1 5h-60z" fill={tint} stroke={p.ink} strokeWidth={1.7} strokeLinejoin="round"/>
        <Path d="M-12 -9l5-6H6l8 6z" fill={p.page} stroke={accent} strokeWidth={1.1}/>
        <Line x1={2} y1={-15} x2={2} y2={-9} stroke={accent} strokeWidth={1.1}/>
        {[-17,19].map(w=><G key={w}><Circle cx={w} cy={5} r={5} fill={p.ink}/><Circle cx={w} cy={5} r={2} fill={p.page}/></G>)}
      </G>
      <Line x1={x-37} x2={x+40} y1={88} y2={88} stroke={p.lineStrong}/>
      <Path d={arrow(x+6,104,force)} fill="none" stroke={p.forceText} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"/>
      <Label x={x+13} y={109} text="F" bold fill={p.forceText}/>
    </G>)}
    <Label x={158} y={141} text="Same car · same braking force" anchor="middle" size={14} fill={p.muted}/>
  </>;
}

function Coaster({f,p,accent,tint}:Ink & {f:Extract<EnergyTaskFig,{scene:'coaster'}>}) {
  const {base,startY,crestY}=coasterGeometry(f.start,f.crest);
  const left=66,peak=222;
  const rail=`M45 ${startY}H${left} C96 ${startY},108 ${base},141 ${base} S189 ${crestY},${peak} ${crestY} Q238 ${crestY},252 ${crestY+16}`;
  return <>
    <Path d={rail+` V${base} H45 Z`} fill={tint}/>
    <Path d={rail} fill="none" stroke={p.ink} strokeWidth={2.9} strokeLinecap="round"/>
    <Path d={`M18 ${base}H306`} stroke={p.muted} strokeWidth={1.4}/>
    <G transform={`translate(${left-5} ${startY})`}>
      <Path d="M-11 -12h21l-2 7h-16z" fill={accent} stroke={p.ink} strokeWidth={1.1}/>
      <Circle cx={-6} cy={-2.7} r={2.5} fill={p.ink}/><Circle cx={5} cy={-2.7} r={2.5} fill={p.ink}/>
    </G>
    <Circle cx={peak} cy={crestY} r={3.5} fill={accent} stroke={p.page} strokeWidth={1}/>
    <Label x={left+10} y={startY-12} bold text="A" fill={p.ink} />
    <Label x={peak-2} y={crestY-11} bold text="B" fill={p.ink} />
    <Path d={bracket(31,startY,31,base)} stroke={accent} strokeWidth={1.7} fill="none"/>
    <Line x1={35} y1={startY} x2={46} y2={startY} stroke={p.lineStrong} strokeDasharray="3 3"/>
    <Label x={40} y={(base+startY)/2+5} text={f.start+' m'} bold fill={accent} />
    <Path d={bracket(263,crestY,263,base)} stroke={accent} strokeWidth={1.7} fill="none"/>
    <Line x1={peak+5} y1={crestY} x2={259} y2={crestY} stroke={p.lineStrong} strokeDasharray="3 3"/>
    <Label x={273} y={(base+crestY)/2+5} text={f.crest+' m'} bold fill={accent} />
    <Label x={158} y={147} text="Reference level" anchor="middle" size={14} fill={p.muted}/>
  </>;
}

function Crane({f,p,accent,tint}:Ink & {f:Extract<EnergyTaskFig,{scene:'crane'}>}) {
  const x=184;
  return <>
    {/* Supply reading is connected to the hoist. The clock is a separate observation, not an energy flow. */}
    <Rect x={16} y={22} width={88} height={45} rx={6} fill={p.page} stroke={p.lineStrong} strokeWidth={1.3}/>
    <Label x={26} y={39} text="Mains input" fill={p.muted} size={13}/>
    <Label x={26} y={59} text={f.inputW/1000+' kW'} fill={p.ink} bold size={18}/>
    <Path d={`M104 44 H121 V28 H${x-13}`} fill="none" stroke={p.muted} strokeWidth={1.6} strokeLinejoin="round"/>
    <Line x1={148} x2={225} y1={18} y2={18} stroke={p.ink} strokeWidth={3} strokeLinecap="round"/>
    <Rect x={x-14} y={21} width={28} height={18} rx={3} fill={tint} stroke={p.ink} strokeWidth={1.7}/>
    <Circle cx={x} cy={30} r={5} fill={p.page} stroke={accent} strokeWidth={1.5}/>
    <Path d={`M${x} 36V52l-16 12m16-12 16 12`} fill="none" stroke={p.ink} strokeWidth={1.5}/>
    <Rect x={x-26} y={64} width={52} height={24} rx={2} fill={tint} stroke={accent} strokeWidth={1.7}/>
    <Label x={x} y={81} text={f.mass+' kg'} anchor="middle" fill={p.ink} bold size={14}/>
    <Path d={`M${x-28} 90h56`} fill="none" stroke={p.ink} strokeWidth={2.5}/>
    <Rect x={x-26} y={117} width={52} height={24} rx={2} stroke={p.muted} strokeDasharray="4 4" fill="none"/>
    <Line x1={140} y1={143} x2={232} y2={143} stroke={p.lineStrong}/>
    <Path d={bracket(237,90,237,143)} fill="none" stroke={accent} strokeWidth={1.6}/>
    <Label x={246} y={120} text={f.rise.toFixed(1)+' m'} bold fill={accent}/>
    <Circle cx={27} cy={109} r={8} stroke={p.muted} strokeWidth={1.5} fill="none"/>
    <Path d="M24 98h6m-3 11 3-4" stroke={p.muted} strokeWidth={1.5} fill="none" strokeLinecap="round"/>
    <Label x={43} y={114} text={f.time.toFixed(1)+' s'} bold fill={p.ink}/>
  </>;
}

export function EnergyTaskFigure({fig,compact=false}:{fig:EnergyTaskFig;compact?:boolean}) {
  const {palette:p,level}=useTheme();
  const c=level(levelColors.energy), ink={p,accent:c.text,tint:c.soft};
  const height=fig.scene==='braking'?150:158;
  return <View style={[styles.paper,{backgroundColor:p.paper,borderColor:p.paperLine,maxWidth:compact?340:500}]} accessible accessibilityRole="image" accessibilityLabel={describeEnergyTask(fig)} testID={'energy-task-'+fig.scene}>
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:'100%',aspectRatio:320/height}}>
      <Svg viewBox={`0 0 320 ${height}`} width="100%" height="100%">
        {fig.scene==='stairs'?<Stairs f={fig} {...ink}/>:fig.scene==='braking'?<Braking {...ink}/>:fig.scene==='coaster'?<Coaster f={fig} {...ink}/>:<Crane f={fig} {...ink}/>}
      </Svg>
    </View>
  </View>;
}
const styles=StyleSheet.create({paper:{alignSelf:'center',width:'100%',borderWidth:1,borderRadius:15,overflow:'hidden'}});
