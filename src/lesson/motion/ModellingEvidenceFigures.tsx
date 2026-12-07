import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { dropFitPoints, westboundRun } from '@/content/motion/modelling-evidence';
import { gradient } from '@/physics/motion-lab';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';

const width=340;
const speed=Math.abs(westboundRun.entryVelocity), acceleration=westboundRun.acceleration, distance=Math.abs(westboundRun.displacement);
const gateAlt=`Two tunnel gates ${distance} metres apart. The rover enters at the right gate travelling west at ${speed} metres per second. It accelerates east at ${acceleration} metres per second squared and leaves by the left gate without turning. East is the positive direction.`;

export function WestboundGates() {
  const { dark, palette:p }=useTheme();
  const { blue,teal }=dark?motionTrace.dark:motionTrace.light;
  const left=48,right=252, road=103, south=124;
  return <View style={[styles.paper,{backgroundColor:p.paper,borderColor:p.line,aspectRatio:width/150}]} accessible accessibilityRole="image" accessibilityLabel={gateAlt}>
    <Svg width="100%" height="100%" viewBox="0 0 340 150" aria-hidden>
      <SvgText x={323} y={17} textAnchor="end" fill={p.muted} fontFamily={font.bodySemi} fontSize={12}>east is positive →</SvgText>
      <Path d={`M18,${road}H322`} fill="none" stroke={p.muted} strokeWidth={2}/>
      {[left,right].map((x,i)=><Path key={x} d={`M${x},${road+5}V${road-27}h${i===0?8:-8}`} stroke={p.draw} fill="none" strokeWidth={2.25}/>)}
      <SvgText x={left} y={road-32} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>Exit</SvgText>
      <SvgText x={right} y={road-32} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>Entry</SvgText>
      {/* Rover waits at the entry gate. Neither an exit speed nor a scaled velocity is drawn. */}
      <Path d="M253 87l6-6h15l8 6h7v10h-39V87Z" fill={blue.fill} stroke={blue.edge} strokeWidth={1.8} strokeLinejoin="round"/>
      <Circle cx={259} cy={99} r={3.5} fill={p.draw}/><Circle cx={281} cy={99} r={3.5} fill={p.draw}/>
      <Path d="M181 50h-63m7-5-7 5 7 5" fill="none" stroke={blue.edge} strokeWidth={2.7} strokeLinejoin="round" strokeLinecap="round"/>
      <SvgText x={148} y={40} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={14}>{speed+' m/s west'}</SvgText>
      <Path d="M225 50h46m-7-5 7 5-7 5" fill="none" stroke={teal.edge} strokeWidth={2.7} strokeLinejoin="round" strokeLinecap="round"/>
      <SvgText x={259} y={40} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={14}>{acceleration+' m/s² east'}</SvgText>
      <Path d={`M${left},${road+7}v23 M${right},${road+7}v23`} stroke={p.lineStrong} strokeWidth={1.3} strokeDasharray="3 3"/>
      <Path d={`M${left},${south}H${right} M${left},${south-4}v8 M${right},${south-4}v8`} fill="none" stroke={p.muted} strokeWidth={1.4}/>
      <Rect x={124} y={south-10} width={49} height={20} fill={p.paper}/>
      <SvgText x={(left+right)/2} y={south+5} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={14}>{distance+' m'}</SvgText>
    </Svg>
  </View>;
}

const [A,B]=dropFitPoints;
const fitSlope=gradient(A.timeSquared,A.height,B.timeSquared,B.height);
const at=(t2:number)=>A.height+fitSlope*(t2-A.timeSquared);
const pointText=(point:typeof A|typeof B)=>`${point.id}  (${point.timeSquared.toFixed(2)}, ${point.height.toFixed(3)})`;
const fitAlt='Fitted straight line: drop height in metres against time squared in seconds squared. '+
  dropFitPoints.map(pt=>`Point ${pt.id}: ${pt.timeSquared.toFixed(2)} seconds squared, ${pt.height.toFixed(3)} metres.`).join(' ');

export function DropFitPoints() {
  const { dark, palette:p }=useTheme();
  const { blue }=dark?motionTrace.dark:motionTrace.light;
  const X=(x:number)=>47+1310*x, Y=(y:number)=>170-141*y;
  const ticksX=[.05,.10,.15,.20],ticksY=[.2,.4,.6,.8,1];
  return <View style={[styles.paper,{backgroundColor:p.paper,borderColor:p.line,aspectRatio:width/213}]} accessible accessibilityRole="image" accessibilityLabel={fitAlt}>
    <Svg width="100%" height="100%" viewBox="0 0 340 213" aria-hidden>
      <SvgText x={19} y={18} fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>drop height / m</SvgText>
      {ticksY.map(h=><Line key={h} x1={X(0)} y1={Y(h)} x2={X(.2)} y2={Y(h)} stroke={p.line} strokeWidth={1}/>)}
      <Path d={`M${X(0)},${Y(1.02)}V${Y(0)}H${X(.205)}`} fill="none" stroke={p.draw} strokeWidth={1.7}/>
      <SvgText x={X(0)-7} y={Y(0)+4} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={12}>0</SvgText>
      {ticksY.map(h=><SvgText key={h} x={X(0)-7} y={Y(h)+4} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={12}>{h.toFixed(1)}</SvgText>)}
      {ticksX.map(t=><SvgText key={t} x={X(t)} y={Y(0)+17} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={12}>{t.toFixed(2)}</SvgText>)}
      <SvgText x={320} y={205} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>time² / s²</SvgText>
      {/* This is the fitted line, not two raw observations or an annotated gradient calculation. */}
      <Path d={`M${X(.018)},${Y(at(.018))}L${X(.194)},${Y(at(.194))}`} stroke={blue.edge} strokeWidth={2.6} strokeLinecap="round"/>
      {dropFitPoints.map(pt=><Circle key={pt.id} cx={X(pt.timeSquared)} cy={Y(pt.height)} r={4} fill={blue.edge} stroke={p.paper} strokeWidth={1.4}/>)}
      <SvgText x={X(A.timeSquared)+8} y={Y(A.height)+15} fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>{pointText(A)}</SvgText>
      <SvgText x={X(B.timeSquared)-7} y={Y(B.height)-9} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>{pointText(B)}</SvgText>
    </Svg>
  </View>;
}

const styles=StyleSheet.create({paper:{width:'100%',maxWidth:460,alignSelf:'center',borderWidth:1,borderRadius:radius.m,overflow:'hidden'}});
