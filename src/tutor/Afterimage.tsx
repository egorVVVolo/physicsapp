import { useEffect, useId } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { courseBlue } from '@/theme/tokens';
import { mix } from '@/theme/themed';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/* The aperture is drawn face-on, then projected onto an oblique plane. The
   three exposures share its optical axis. Only the group matrices and the
   diaphragm travel, never the individual engraved grooves. */
const AG = Animated.createAnimatedComponent(G);
const WEB = Platform.OS === 'web';
export const AFTERIMAGE_MS = 1170;
const PLANE = 'matrix(.691 -.222 .307 .952 0 0)';
const RAD = Math.PI / 180;
const pt = (r: number, a: number) => [r * Math.cos(a * RAD), r * Math.sin(a * RAD)].map(n => n.toFixed(2)).join(' ');
const line = (r: number, s: number, a: number) => `M${pt(r,a)}L${pt(s,a)}`;
const arc = (r: number, a: number, b: number) => `M${pt(r,a)}A${r} ${r} 0 ${b-a>180?1:0} 1 ${pt(r,b)}`;
const ticks = (r:number,s:number,n:number) => Array.from({length:n},(_,i)=>line(r,i%4===0?s+2:s,360*i/n)).join(' ');
const bigTicks = ticks(62.5,65.6,96);
const halfTicks = Array.from({length:42},(_,i)=>line(51.5,55.5,147+i*3.2)).join(' ');
const ring = (outer:number, inner:number) =>
  `M${outer} 0a${outer} ${outer} 0 1 0 -${outer*2} 0a${outer} ${outer} 0 1 0 ${outer*2} 0Z M${inner} 0a${inner} ${inner} 0 1 1 -${inner*2} 0a${inner} ${inner} 0 1 1 ${inner*2} 0Z`;
const hex = (r:number) => Array.from({length:6},(_,i)=>(i?'L':'M')+pt(r,i*60-11)).join(' ')+'Z';
// Every blade meets its neighbour on the same curved seam (rotated by 60°).
const blade = `M${pt(21,-11)} Q${pt(43,-33)} ${pt(50,-77)} A50 50 0 0 1 ${pt(50,-17)} Q${pt(43,27)} ${pt(21,49)} Z`;
const ghostBlades = ['#8695B3','#9CAFC6','#7186A7','#607595','#4F6386','#8094B4'];

function mat(a:number,b:number,c:number,d:number,x:number,y:number) {
  'worklet';
  return WEB ? {transform:`matrix(${a} ${b} ${c} ${d} ${x} ${y})`} : {matrix:[a,b,c,d,x,y]};
}

type Transform = {matrix?: number[]; transform?: string};
type ExposureIndex = 0 | 1 | 2;

function Exposure({index,t,metal,glint,irisColor,trace}: {index:ExposureIndex;t:SharedValue<number>;metal:string;glint:string;irisColor:string;trace:string}) {
  const {level, dark} = useTheme();
  const blue = level(courseBlue);
  const gleam = dark ? mix(blue.inner, '#FFFFFF', .45) : blue.soft;
  const blades = [blue.face, blue.inner, mix(blue.main,blue.face,.5), blue.side, blue.lip, mix(blue.inner,blue.face,.45)];
  const front = index===2;
  const ghost = index===1;
  const endX = [82,151,237][index];
  const endY = [125.5,103.5,76][index];
  const size = [.65,.83,1][index];
  const arrival = useAnimatedProps<Transform>(()=>{
    const u=t.get();
    const speed = index===0 ? 1.05 : index===1 ? 1.2 : 1;
    const p=Math.min(1,u*speed);
    // From one slit in the left half, print three separate plane exposures.
    const x=101 + (endX-101)*p;
    const y=119.4 + (endY-119.4)*p;
    const k=size*(.81 + .19*p);
    return mat(k,0,0,k,x,y);
  });
  const spin = useAnimatedProps<Transform>(()=>{
    const a=-(1-t.get())*.85;
    return mat(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0);
  });
  const iris = useAnimatedProps<Transform>(()=>{
    const k=.3+.7*t.get();
    return mat(k,0,0,k,0,0);
  });
  return <AG testID={'tutor-exposure-'+index} animatedProps={arrival} transform={`matrix(${size} 0 0 ${size} ${endX} ${endY})`}>
    {/* Offset the rear faces in image space, not in the plane of the iris. */}
    {index!==0 && <G transform={front?'translate(-7 2.25)':'translate(-4 1.28)'}>
      <G transform={PLANE}>
        <Path d={ring(70,50)} fill={front?blue.lip:'#405574'} />
        <Circle r={70} fill="none" stroke={front?blue.inner:'#7E91AD'} strokeWidth={1}/>
      </G>
    </G>}
    <G transform={PLANE}>
      {index===0 ? <G fill="none" stroke={trace}>
        <Circle r={69} strokeWidth={2}/><Circle r={59} strokeWidth={1}/>
        <Path d={arc(65,118,335)} strokeWidth={2.2} strokeDasharray="1.7 5"/>
        <AG animatedProps={spin}>
          {blades.map((_,i)=><Path key={i} d={blade} transform={`rotate(${i*60})`} fill="none" strokeWidth={1.5}/>)}
        </AG>
      </G> : <>
        <Circle r={69} fill={front?blue.face:'#495C78'} />
        <Path d={ring(69,58)} fill={front?`url(#${metal})`:'#8094AC'} />
        <Path d={bigTicks} stroke={front?blue.lip:'#344560'} strokeWidth={.9} fill="none" />
        <Circle r={59} fill="none" stroke={front?blue.side:'#3A4C69'} strokeWidth={1.4}/>
        <Path d={ring(57,49.5)} fill={front?blue.lip:'#516484'}/>
        <Path d={halfTicks} stroke={front?gleam:'#ACBED3'} strokeWidth={.7} fill="none" />
        <Circle r={50.1} fill={front?blue.side:'#445975'} />
        <AG testID={front?'tutor-aperture-blades':undefined} animatedProps={spin}>
          {(ghost?ghostBlades:blades).map((fill,i)=><Path key={i} d={blade} transform={`rotate(${i*60})`} fill={fill} stroke={front?blue.lip:'#4F6681'} strokeWidth={.52} strokeLinejoin="round"/>)}
        </AG>
        <AG animatedProps={iris}>
          <Path d={hex(21)} fill={irisColor} stroke={front?gleam:'#B8C5D8'} strokeWidth={1.45}/>
        </AG>
        <Path d={arc(69,-165,-30)} fill="none" stroke={front?gleam:'#D8E5F3'} strokeWidth={1.4}/>
        <Path d={arc(69,21,79)} fill="none" stroke={front?blue.inner:'#A3BCD7'} strokeWidth={2.65}/>
        {front && <Path d={arc(54,277,339)} fill="none" stroke={`url(#${glint})`} strokeWidth={2}/>}
      </>}
    </G>
  </AG>;
}

/** One transparent optical scene, shared by the entrance and the resting page. */
export function Afterimage({opening,reduced}: {opening:boolean;reduced:boolean}) {
  const {level, dark} = useTheme();
  const blue = level(courseBlue);
  const gleam = dark ? mix(blue.inner, '#FFFFFF', .45) : blue.soft;
  const id='opt'+useId().replace(/[^a-zA-Z0-9]/g,'');
  const field = blue.inner;
  const trace = dark ? '#A7BCDD' : '#657C9E';
  const ray = dark ? '#B6CAEF' : '#5D769D';
  const t=useSharedValue(opening && !reduced ? 0 : 1);
  useEffect(()=>{
    cancelAnimation(t);
    if (!opening || reduced) { t.set(1); return; }
    t.set(0);
    t.set(withTiming(1,{duration:AFTERIMAGE_MS,easing:Easing.bezier(.29,.48,.23,1)}));
    return ()=>cancelAnimation(t);
  },[opening,reduced,t]);
  return <View style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false} aria-hidden importantForAccessibility="no-hide-descendants" testID="tutor-afterimage-art">
    <Svg width="100%" height="100%" viewBox="0 0 340 177" preserveAspectRatio="xMidYMid meet" accessible={false} aria-hidden>
      <Defs>
        <RadialGradient id={id+'field'} cx="55%" cy="49%" rx="44%" ry="47%">
          <Stop offset="0" stopColor={field} stopOpacity={dark ? .29 : .25}/>
          <Stop offset=".54" stopColor={field} stopOpacity={dark ? .11 : .09}/>
          <Stop offset="1" stopColor={field} stopOpacity={0}/>
        </RadialGradient>
        <LinearGradient id={id+'m'} x1="5%" y1="10%" x2="95%" y2="90%">
          <Stop offset="0" stopColor={gleam}/><Stop offset=".32" stopColor={blue.inner}/>
          <Stop offset=".53" stopColor="#F3F8FF"/><Stop offset=".69" stopColor={blue.face}/>
          <Stop offset="1" stopColor={gleam}/>
        </LinearGradient>
        <LinearGradient id={id+'g'} x1="0%" x2="100%"><Stop offset="0" stopColor={blue.inner}/><Stop offset="1" stopColor={gleam}/></LinearGradient>
      </Defs>
      <Rect width={340} height={177} fill={`url(#${id}field)`}/>
      {/* Single incident ray, its length fragmented where each shutter exposes it. */}
      <Path d="M8 149L318 50" fill="none" stroke={ray} strokeWidth={.75}/>
      <Path d="M8 149L36 140.1 M278 62.75L318 50" fill="none" stroke={ray} strokeWidth={1.25}/>
      <Path d="M13 140.1L16.95 152.5 M314.65 43.8L318.65 56.3" fill="none" stroke={trace} strokeWidth={.85}/>
      {([0,1,2] as const).map(index=><Exposure key={index} index={index} t={t} metal={id+'m'} glint={id+'g'} irisColor={dark ? '#101B34' : '#1E355F'} trace={trace} />)}
    </Svg>
  </View>;
}
