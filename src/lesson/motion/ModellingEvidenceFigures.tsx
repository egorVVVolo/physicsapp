import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path, Rect, Text as SvgText } from 'react-native-svg';
import { westboundRun } from '@/content/motion/modelling-evidence';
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

export { DropFitPoints } from './DropFitPoints';

const styles=StyleSheet.create({paper:{width:'100%',maxWidth:460,alignSelf:'center',borderWidth:1,borderRadius:radius.m,overflow:'hidden'}});
