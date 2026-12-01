import { useState } from 'react';
import { View, Text } from 'react-native';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { G } from '@/physics/kinematics';
import { rounded } from '@/physics/motion-lab';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { ToolButton } from './Controls';
import { blue, ink, Label, orange, paper, Plot, type Point } from './plot';

const heights=[.2,.45,.8,1.25,1.8];
export function DropLab({onMeasured}:{onMeasured:()=>void}){
  const [height,setHeight]=useState(.8),[samples,setSamples]=useState<Point[]>([]);
  const {palette:p}=useTheme();
  const measured=rounded(Math.sqrt(2*height/G),3);
  const x=measured**2;
  const taken=samples.some(([,h])=>h===height);
  const slope=samples.reduce((sum,[xx,h])=>sum+xx*h,0)/samples.reduce((sum,[xx])=>sum+xx*xx,0);
  function release(){
    if(taken)return;
    const points=[...samples,[x,height] as const].sort((a,b)=>a[0]-b[0]);setSamples(points);
    if(points.length>=3)onMeasured();
  }
  return <View style={{gap:10}}>
    <View style={{aspectRatio:350/232}}>
      <Svg width="100%" height="100%" viewBox="0 0 350 232">
        <Rect width={350} height={232} rx={18} fill={paper}/>
        {samples.length>=3?<Plot top={45} bottom={181} xMax={.4} max={2} yLabel="Drop height (m)" xLabel="Time² (s²)" curves={[{points:[[0,0],[.4,.4*slope]],color:blue}]} dots={samples.map(point=>({p:point,color:orange}))}/>
        :<><Rect x={59} y={38} width={7} height={149} fill="#90A6BC"/><Rect x={38} y={187} width={105} height={8} rx={3} fill={ink}/>
          <Line x1={66} x2={112} y1={181-height*74} y2={181-height*74} stroke={ink} strokeWidth={4}/>
          <Circle cx={107} cy={taken?178:187-height*74} r={8} fill={orange}/>
          <Label x={166} y={69} bold>Light gate</Label><Label x={166} y={108} size={27} bold color={blue}>{taken?measured.toFixed(3):'—'} s</Label>
          <Label x={166} y={140} size={14}>Release height: {height} m</Label><Label x={18} y={218} size={14}>{samples.length} of 3 distinct heights collected</Label></>}
      </Svg>
    </View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{heights.map(h=><ToolButton key={h} label={h+' m'} selected={h===height} onPress={()=>setHeight(h)}/>)}</View>
    <ToolButton label={taken?'Reading recorded':'Release and time'} disabled={taken} onPress={release}/>
    {samples.length>0&&<Text style={{fontFamily:font.body,color:p.ink,lineHeight:22}}>{samples.map(([xx,h])=>h+' m   ·   '+Math.sqrt(xx).toFixed(3)+' s').join('\n')}</Text>}
    {samples.length>=3&&<Text accessibilityLiveRegion="polite" style={{fontFamily:font.bodyMedium,color:p.ink}}>Fit through the origin: slope {slope.toFixed(2)} m/s². Your g = {(2*slope).toFixed(2)} m/s².</Text>}
  </View>;
}
