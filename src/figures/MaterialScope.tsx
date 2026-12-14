import { Circle, G, Line, Path } from 'react-native-svg';
import { LabText, useBench } from './MaterialsBench';
import { SCOPE, scopePoint } from './material-print';

type Scope = {
  x: number; y: number;
  xAxis: { max: number; ticks: readonly number[]; label: string };
  yAxis: { max: number; ticks: readonly number[]; label: string };
  target?: number; matched?: boolean;
  reference?: { x: number; y: number };
};

// The plot is the readout of the apparatus above it, not a second panel
// with its own normalization. Grid marks use these same two scales.
export function MaterialScope({ x,y,xAxis,yAxis,target,matched,reference }: Scope) {
  const { p, guide, trace, bronze, leaf, detail } = useBench();
  const { left,right,top,bottom } = SCOPE;
  const point = (a:number,b:number) => scopePoint(a,b,xAxis.max,yAxis.max);
  const pos = point(x,y);
  const initial = reference && x !== reference.x ? point(reference.x, reference.y) : undefined;
  const targetX = target===undefined ? undefined : point(target,0).x;
  return <G>
    <LabText x={left} y={90} anchor="start" text={yAxis.label} size={16}/>
    {yAxis.ticks.map(v=>{
      const {y}=point(0,v);
      return <G key={v}>
        <Line x1={left} x2={right} y1={y} y2={y} stroke={guide} strokeWidth={1.2}/>
        <LabText x={left-9} y={y+6} text={String(v)} anchor="end" quiet size={16}/>
      </G>;
    })}
    {xAxis.ticks.map(v=>{
      const {x}=point(v,0);
      return <G key={v}>
        <Line x1={x} x2={x} y1={top} y2={bottom} stroke={guide} strokeWidth={1.2}/>
        <LabText x={x} y={bottom+21} text={String(v)} quiet size={16}/>
      </G>;
    })}
    <Path d={'M'+left+','+(top-4)+'V'+bottom+'H'+(right+6)} stroke={p.draw} strokeWidth={2.2} fill="none"/>
    {targetX!==undefined && <Line x1={targetX} x2={targetX} y1={top} y2={bottom}
      stroke={matched?trace:bronze} strokeWidth={2.3} strokeDasharray={matched?undefined:'6 4'}/>}
    {initial && initial.x > pos.x && <Line x1={pos.x} y1={pos.y} x2={initial.x} y2={initial.y}
      stroke={detail} strokeWidth={2} strokeDasharray="5 5"/>}
    {x>0 && <G>
      <Path d={'M'+left+','+pos.y+'H'+pos.x+'V'+bottom} stroke={trace} strokeWidth={1.7} strokeDasharray="4 4" fill="none"/>
      <Line x1={left} y1={bottom} x2={pos.x} y2={pos.y} stroke={trace} strokeWidth={4.5}/>
    </G>}
    {initial && <Circle cx={initial.x} cy={initial.y} r={5} fill={p.paper} stroke={detail} strokeWidth={2}/>}
    <Circle cx={pos.x} cy={pos.y} r={8} fill={leaf.inner} stroke={trace} strokeWidth={2.5}/>
    <Circle cx={pos.x} cy={pos.y} r={3.1} fill={p.ink}/>
    <LabText x={right} y={226} text={xAxis.label} anchor="end" size={16}/>
  </G>;
}
