import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import type { Experiment } from '@/content/types';
import { G as gravity, position, velocity } from '@/physics/kinematics';
import { flightTime, projectilePosition } from '@/physics/projectile';
import { chase, outAndBack, rangeAt, rounded, slowing, triangle, trolley } from '@/physics/motion-lab';
import { Arrow, blue, Cart, grid, ink, Label, orange, paper, Plot, sample, teal, type Point } from './plot';

type Props = { experiment: Experiment; t: number; value: number; alternate: boolean };
const fmt=(n:number)=>rounded(n,1).toString();
function Track({ y }: {y:number}) {
  return <G><Rect x={21} y={y} width={308} height={5} rx={2} fill="#C5D2E0"/>{Array.from({length:13},(_,i)=><Line key={i} x1={23+i*25} x2={23+i*25} y1={y+6} y2={y+10} stroke="#8397A9"/>)}</G>;
}
function diagram({experiment:e,t,value,alternate}:Props) {
  if(e==='route'){
    const {x,distance}=outAndBack(t),end=35+22*x;
    return <><Label x={18} y={30} bold>East is positive →</Label><Track y={128}/><Cart x={end} y={125}/>
      <Label x={35} y={159} size={13}>Gate · 0 m</Label><Label x={298} y={159} anchor="end" size={13}>Turn · 12 m</Label>
      <Arrow x={35} y={91} toX={end} toY={91}/><Label x={18} y={208} bold>Path {fmt(distance)} m</Label><Label x={332} y={208} anchor="end" color={blue} bold>Δx = {fmt(x)} m</Label></>;
  }
  if(e==='crossing'){
    const a=trolley(t).x,b=8-2*t;
    return <><Track y={41}/><Cart x={35+a*17} y={38}/><Cart x={35+b*17} y={51} color={orange}/>
      <Plot top={87} bottom={200} xMax={4} max={16} yLabel="Position (m)" curves={[
        {points:sample(4,k=>trolley(k).x),color:blue},{points:[[0,8],[4,0]],color:orange,dashed:true}
      ]} dots={[{p:[t,a],color:blue},{p:[t,b],color:orange}]}/>
      <Label x={17} y={242} size={13}>A: {fmt(a)} m · B: {fmt(b)} m</Label></>;
  }
  if(e==='position'||e==='slope'){
    const point=trolley(t), lo=Math.max(0,t-.65),hi=Math.min(4,t+.65);
    const tangent:Point[]=[[lo,point.x+(lo-t)*point.v],[hi,point.x+(hi-t)*point.v]];
    return <><Track y={36}/><Cart x={35+point.x*17} y={33}/>
      <Plot top={82} bottom={200} xMax={4} max={18} yLabel="Position (m)" curves={[
        {points:sample(e==='position'?t:4,k=>trolley(k).x),color:blue},
        ...(e==='slope'?[{points:[[0,0],[4,16]] as Point[],color:teal,dashed:true},{points:tangent,color:orange}]:[]),
      ]} dots={[{p:[t,point.x],color:orange}]}/>
      <Label x={17} y={241} size={13}>{e==='slope'?`Tangent: ${fmt(point.v)} m/s · chord: 4 m/s`:`Trolley at ${fmt(point.x)} m`}</Label></>;
  }
  if(e==='velocity'){
    if(alternate) return <><Plot xMax={4} max={8} top={64} bottom={186} yLabel="Acceleration (m/s²)" curves={[
      {points:[[0,0],[4,8]],color:blue},{points:[[0,0],[Math.min(4,t),2*Math.min(4,t)]],color:teal,area:true}]} />
      <Label x={17} y={236} bold>Velocity gained: {fmt(Math.min(4,t)**2)} m/s</Label></>;
    const points:Point[]=[[0,3],[4,3],[4,-2],[7,-2]],end=Math.min(t,7);
    const partial:Point[]=end<=4?[[0,3],[end,3]]:[[0,3],[4,3],[4,-2],[end,-2]];
    return <><Plot xMax={7} min={-4} max={4} top={55} bottom={184} yLabel="Velocity (m/s)" curves={[{points,color:blue},{points:partial,color:teal,area:true}]}/>
      <Label x={17} y={236} bold>Signed area = {fmt(3*Math.min(t,4)-2*Math.max(t-4,0))} m</Label></>;
  }
  if(e==='chase'||e==='brakes'){
    const isChase=e==='chase',run=chase(t);
    const a=isChase?{x:run.leader,v:run.vA}:slowing(t,4),b=isChase?{x:run.follower,v:run.vB}:slowing(t,8);
    const scale=isChase?6.8:17;
    return <><Label x={17} y={25} size={13} bold color={teal}>A · {fmt(a.v)} m/s</Label><Label x={332} y={25} anchor="end" size={13} bold color={blue}>B · {fmt(b.v)} m/s</Label>
      <Track y={50}/><Cart x={34+scale*a.x} y={47} color={teal}/><Track y={79}/><Cart x={34+scale*b.x} y={76}/>
      {!isChase&&<Line x1={34+4*scale} x2={34+4*scale} y1={34} y2={86} stroke={orange} strokeWidth={2} strokeDasharray="4 3"/>}
      <Plot top={120} bottom={199} xMax={isChase?6:4} max={isChase?12:8} yLabel="Velocity (m/s)"
        curves={[{points:sample(t,k=>isChase?chase(k).vA:slowing(k,4).v),color:teal,area:true},{points:sample(t,k=>isChase?chase(k).vB:slowing(k,8).v),color:blue,area:true}]}/>
      <Label x={17} y={239} size={14} bold>Separation: {fmt(Math.abs(a.x-b.x))} m</Label></>;
  }
  if(e==='frame'){
    const train=4*t, groundWalker=(4-value)*t;
    const world=(x:number)=>72+(x-(alternate?train:0))*6;
    const carriageX=world(train)-59, walkerX=world(groundWalker)+48;
    return <><Label x={17} y={30} bold>{alternate?'Carriage camera':'Platform camera'}</Label>
      <Path d="M0 148 L0 120 Q70 74 140 119 T280 104 T350 98 V160Z" fill="#D9E7EB"/>
      {[-12,0,12,24,36,48].map(n=><G key={n}><Line x1={world(n)} x2={world(n)} y1={80} y2={157} stroke="#69869A" strokeWidth={3}/><Rect x={world(n)-7} y={77} rx={2} width={14} height={5} fill={ink}/></G>)}
      <Rect x={carriageX} y={99} width={170} height={58} rx={12} fill="#2449A8"/><Rect x={carriageX+7} y={105} width={152} height={40} rx={6} fill="#D5EBFF"/>
      {[16,128].map(off=><Circle key={off} cx={carriageX+off} cy={160} r={8} fill={ink}/>)}
      <Circle cx={walkerX} cy={116} r={5} fill={orange}/><Path d={`M${walkerX} 123 v11 l-5 8 m5 -8 l5 8`} stroke={orange} strokeWidth={3} fill="none"/>
      <Line x1={0} x2={350} y1={169} y2={169} stroke={ink} strokeWidth={2}/>
      <Label x={17} y={209} bold>Passenger: {fmt(alternate?-value:4-value)} m/s</Label><Label x={17} y={232} size={13}>Signed velocity in this camera · east is positive</Label></>;
  }
  if(e==='equations') {
    const u=2,a=2,v=u+a*t;
    return <><Plot xMax={4} max={10} yLabel="Velocity (m/s)" top={54} bottom={181} curves={[
      {points:[[0,u],[4,10]],color:blue},{points:[[0,u],[t,v]],color:blue,area:true},{points:[[0,u],[t,u]],color:teal,area:true}]} dots={[{p:[t,v],color:blue}]}/>
      <Label x={17} y={235} bold>Area: {fmt(u*t)} + {fmt(.5*a*t*t)} = {fmt(u*t+.5*a*t*t)} m</Label></>;
  }
  if(e==='throw'){
    const motion={s0:0,u:gravity,a:-gravity}, h=position(t,motion),v=velocity(t,motion);
    const y=(k:number)=>190-position(k,motion)*24;
    return <><Label x={18} y={29} bold>Vertical film · up is positive</Label>
      <Line x1={40} x2={173} y1={191} y2={191} stroke={ink} strokeWidth={3}/>
      {Array.from({length:9},(_,i)=><Circle key={i} cx={96} cy={y(i/4)} r={4} fill="#91A7BE"/>)}
      <Circle cx={96} cy={y(t)} r={14} fill={blue}/><Arrow x={125} y={y(t)} toX={125} toY={y(t)-4*v} color={teal}/>
      <Label x={181} y={89} bold>h = {fmt(h)} m</Label><Label x={181} y={122} color={teal} bold>v = {fmt(v)} m/s</Label><Label x={181} y={155} color={orange} bold>a = −9.81 m/s²</Label>
      <Label x={17} y={230} size={13}>Grey dots mark equal time intervals.</Label></>;
  }
  if(e==='map'||e==='components'){
    const map=e==='map', east=map?6:triangle(10,value,false).east,north=map?value:triangle(10,value,false).north;
    const x=59+east*15,y=198-north*15;
    return <><Label x={17} y={24} bold>{map?'Survey route':'Displacement components'}</Label>
      {Array.from({length:17},(_,i)=><Line key={'v'+i} x1={44+15*i} x2={44+15*i} y1={39} y2={205} stroke={grid}/>)}
      {Array.from({length:11},(_,i)=><Line key={'h'+i} y1={48+15*i} y2={48+15*i} x1={41} x2={286} stroke={grid}/>)}
      <Arrow x={59} y={198} toX={x} toY={198} color={teal}/><Arrow x={x} y={198} toX={x} toY={y} color={orange}/><Arrow x={59} y={198} toX={x} toY={y}/>
      {!map&&alternate&&<Line x1={59} x2={59} y1={198} y2={43} stroke={ink} strokeDasharray="4 3"/>}
      {!map&&<Path d={`M${59+25*Math.cos(value*Math.PI/180)} ${198-25*Math.sin(value*Math.PI/180)} A25 25 0 0 ${alternate?0:1} ${alternate?59:84} ${alternate?173:198}`} fill="none" stroke={ink}/>}
      <Label x={329} y={54} anchor="end" size={13}>N ↑</Label><Label x={329} y={197} anchor="end" size={13}>E →</Label>
      <Label x={17} y={232} bold size={14}>{map?`Resultant: ${fmt(Math.hypot(east,north))} m`:`${fmt(alternate?90-value:value)}° from ${alternate?'north':'east'}`}</Label>
      <Label x={335} y={232} anchor="end" size={13}>{fmt(east)} m E · {fmt(north)} m N</Label></>;
  }
  if(e==='bench'||e==='flight'){
    const bench=e==='bench', h=bench?2:value, angles=bench?[0,0]:[30,60], v=bench?[0,4]:[12,12];
    const x=(m:number)=>38+m*(bench?81:14),y=(m:number)=>193-m*(bench?62:14);
    return <><Label x={17} y={26} bold>{bench?'Released together':`Landing surface: ${h} m below launch`}</Label>
      <Rect x={0} y={193} width={350} height={8} fill="#BDCFD6"/><Line x1={17} x2={335} y1={y(h)} y2={y(h)} stroke="#ACB9C9" strokeDasharray="4 4"/>
      {angles.map((angle,i)=>{
        const launch={angle,h,u:v[i]}, end=flightTime(launch),tm=Math.min(t,end),p=projectilePosition(tm,launch),color=i?blue:orange;
        const line=sample(tm,k=>k).map(([k],j)=>{const a=projectilePosition(k,launch);return (j?'L':'M')+x(a.x)+' '+y(a.y);}).join(' ');
        return <G key={i}><Path d={line} fill="none" stroke={color} strokeWidth={2.5}/><Circle cx={x(p.x)} cy={y(p.y)} r={i?6:8} fill={color}/></G>;
      })}
      <Label x={17} y={231} size={14} color={orange} bold>{bench?'Drop':`30° · ${fmt(rangeAt(30,h))} m`}</Label>
      <Label x={332} y={231} size={14} color={blue} bold anchor="end">{bench?'Horizontal launch':`60° · ${fmt(rangeAt(60,h))} m`}</Label></>;
  }
  return null;
}
export function Diagram(props:Props){
  return <Svg width="100%" height="100%" viewBox="0 0 350 248"><Rect width={350} height={248} rx={18} fill={paper}/>{diagram(props)}</Svg>;
}
