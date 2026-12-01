import { font } from '@/theme/tokens';
import type { ReactNode } from 'react';
import { Circle, G, Line, Path, Rect, Text } from 'react-native-svg';

export const ink = '#172745', blue = '#254ECB', orange = '#A33B1A', grid = '#CDD9E5', teal = '#006F71';
export const paper = '#F1F5F8';
export function Label({ x, y, children, size = 14, color = ink, anchor = 'start', bold = false }: { x: number; y: number; children: ReactNode; size?: number; color?: string; anchor?: 'start'|'middle'|'end'; bold?: boolean }) {
  return <Text x={x} y={y} fill={color} fontSize={size} fontFamily={bold ? font.display : font.bodyMedium} textAnchor={anchor}>{children}</Text>;
}
export type Point = readonly [number, number];
export type Curve = { points: Point[]; color: string; dashed?: boolean; area?: boolean };
export function sample(to: number, fn: (x: number) => number, from = 0): Point[] {
  return Array.from({length: 41}, (_,i) => {const x = from + (to-from)*i/40; return [x,fn(x)] as const;});
}
export function Plot({ xMax, min = 0, max, xLabel = 't (s)', yLabel, curves, dots = [], top = 58, bottom = 205 }: {
  xMax: number; min?: number; max: number; xLabel?: string; yLabel: string; curves: Curve[]; dots?: {p: Point; color: string}[]; top?:number; bottom?:number;
}) {
  const x = (n: number) => 47 + n / xMax * 273;
  const y = (n: number) => bottom - (n-min)/(max-min)*(bottom-top);
  const pretty = (n:number) => Number(n.toFixed(2)).toString();
  return <G>
    <Label x={15} y={top-15} bold>{yLabel}</Label>
    {[min, (min+max)/2, max].map(v=><G key={v}><Line x1={47} x2={320} y1={y(v)} y2={y(v)} stroke={grid}/><Label x={39} y={y(v)+4} anchor="end" size={12}>{pretty(v)}</Label></G>)}
    {[0,xMax/2,xMax].map(v=><G key={v}><Line x1={x(v)} x2={x(v)} y1={top} y2={bottom} stroke={grid}/><Label x={x(v)} y={bottom+15} anchor="middle" size={12}>{pretty(v)}</Label></G>)}
    <Line x1={47} x2={320} y1={y(0)} y2={y(0)} stroke={ink} strokeWidth={1.6}/>
    <Label x={319} y={bottom+32} anchor="end" size={13}>{xLabel}</Label>
    {curves.map((c,i)=>{
      if(!c.points.length)return null;
      const d=c.points.map(([a,b],j)=>(j?'L':'M')+x(a)+' '+y(b)).join(' ');
      const first=c.points[0],last=c.points[c.points.length-1];
      return <G key={i}>{c.area&&<Path d={d+' L'+x(last[0])+' '+y(0)+' L'+x(first[0])+' '+y(0)+' Z'} fill={c.color} opacity={.16}/>}
        <Path d={d} fill="none" stroke={c.color} strokeWidth={c.dashed ? 2 : 3.5} strokeDasharray={c.dashed?'6 4':undefined} strokeLinejoin="round"/></G>;
    })}
    {dots.map(({p,color},i)=><Circle key={i} cx={x(p[0])} cy={y(p[1])} r={5} fill={color} stroke="white" strokeWidth={2}/>)}
  </G>;
}
export function Arrow({ x,y,toX,toY,color=blue }: {x:number;y:number;toX:number;toY:number;color?:string}) {
  const a=Math.atan2(toY-y,toX-x), len=Math.min(9,Math.hypot(toX-x,toY-y)/2);
  return <G><Line x1={x} y1={y} x2={toX} y2={toY} stroke={color} strokeWidth={3}/>
    <Path d={`M${toX-len*Math.cos(a-.5)} ${toY-len*Math.sin(a-.5)} L${toX} ${toY} L${toX-len*Math.cos(a+.5)} ${toY-len*Math.sin(a+.5)}`} fill="none" stroke={color} strokeWidth={3}/></G>;
}
export function Cart({x,y,color=blue}:{x:number;y:number;color?:string}) {
  return <G x={x} y={y}><Rect x={-15} y={-13} width={30} height={10} rx={3} fill={color}/><Circle cx={-9} cy={-2} r={3.5} fill={ink}/><Circle cx={9} cy={-2} r={3.5} fill={ink}/></G>;
}
