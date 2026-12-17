import { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { recordedCartFrame, workoutCarts } from '@/physics/motion-workout';
import { workoutReading } from '@/session/workout-measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body } from '../text';
import { ToolButton } from './Controls';

import type { PairedReviewProps } from './PairedMeasurementCheck';

type Shot = NonNullable<ReturnType<typeof recordedCartFrame>>;
const pretty = (n: number) => {
  // Avoid floating-point tails without representing genuinely close readings as exact.
  const clean = Number(n.toPrecision(14)), concise = Number(n.toPrecision(5));
  return (clean === concise ? '' : '≈') + concise.toString();
};

function observation(shot: Shot | undefined, field: 0 | 1, earned: boolean) {
  if (!shot) return 'That time is outside the 0–7 s recording. There is no frame to inspect.';
  if (field === 1 && shot.time === 0) return 'The carts start together. This is launch, not a second meeting.';
  if (shot.time === workoutCarts.equalSpeedTime) return 'Both carts move at the same speed, but A is still ahead.';
  if (shot.time === workoutCarts.catchTime) return 'Both carts are at the same place, but B is moving faster.';
  if (earned) return 'Within graph-reading tolerance. The frame uses your exact time.';
  if (field === 0) return shot.a.velocity > shot.b.velocity ? 'A is moving faster than B at this time.' : 'B is moving faster than A at this time.';
  return shot.a.position > shot.b.position ? 'A is still ahead. The distances from launch are not equal.' : 'B is already ahead. The carts are no longer together.';
}

// Both frames use the same metre scale and the same reference point on each cart.
// This is a freeze-frame, not a playback: there is no animated travel between submitted times.
function Track({ shot }: { shot: Shot }) {
  const { palette: p, dark } = useTheme();
  const colors = motionTrace[dark ? 'dark' : 'light'];
  const x = (metres: number) => 21 + 278 * metres / 32;
  const alt = `At ${shot.time} seconds from launch. Cart A: ${pretty(shot.a.position)} metres, ${pretty(shot.a.velocity)} metres per second. Cart B: ${pretty(shot.b.position)} metres, ${pretty(shot.b.velocity)} metres per second.`;
  return <View style={[styles.track, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Svg width="100%" height="100%" viewBox="0 0 320 144" aria-hidden>
      {[0, 8, 16, 24, 32].map(m => <G key={m}>
        <Line x1={x(m)} x2={x(m)} y1={34} y2={111} stroke={p.paperLine} strokeDasharray="2 4"/>
        <SvgText x={x(m)} y={134} textAnchor="middle" fill={p.muted} fontFamily={font.bodySemi} fontSize={15}>{m}{m===32?' m':''}</SvgText>
      </G>)}
      {([['A',shot.a,colors.blue,52],['B',shot.b,colors.teal,108]] as const).map(([id,cart,c,y]) =>
        <G key={id}>
          <SvgText x={16} y={y-26} fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>{id+' · '+pretty(cart.velocity)+' m/s'}</SvgText>
          <SvgText x={304} y={y-26} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={17}>{pretty(cart.position)+' m'}</SvgText>
          <Line x1={x(0)} x2={x(32)} y1={y} y2={y} stroke={p.lineStrong} strokeWidth={1.7}/>
          <G testID={'workout-cart-'+id} transform={'translate('+x(cart.position)+' '+y+')'}>
            <Path d={id==='A'?'M-10 -7v-7h14l6 5v3h-20z':'M-10 -7l4-7h11l5 4v4h-20z'} fill={c.fill} stroke={c.edge} strokeWidth={2}/>
            <Circle cx={-6} cy={-4} r={3} fill={c.edge}/><Circle cx={6} cy={-4} r={3} fill={c.edge}/>
            <Path d="M-3 3h6L0 0Z" fill={p.ink}/>
          </G>
        </G>)}
    </Svg>
  </View>;
}

export function WorkoutCartReplay({ draft, grade, why, onNext }: PairedReviewProps) {
  const { palette:p } = useTheme();
  const { height, width, fontScale } = useWindowDimensions();
  const topSpace = width <= 600 && fontScale <= 1.15 ? Math.min(48, Math.max(0, (height - 650) / 4)) : 0;
  const [field, select] = useState<0|1>(()=>grade[0] && !grade[1] ? 1 : 0);
  const seconds = workoutReading(draft[field]);
  const shot = seconds === undefined ? undefined : recordedCartFrame(seconds);
  const marks = Number(grade[0])+Number(grade[1]);
  return <Frame footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false}
    verdict={{tone:marks===2?'ok':marks===1?'neutral':'bad',
      status: marks === 2 ? 'correct' : marks === 1 ? 'partial' : 'incorrect', title:marks===2?'Correct':marks===1?'Partly correct':'Not quite',
      text:marks+' / 2 marks. '+observation(shot,field,grade[field]), why}} button={{label:'Continue',onPress:onNext}}/>}>
    <View style={[styles.group, { paddingTop: topSpace }]}>
      <View style={styles.tabs}>
        {(['Speed time','Meeting time'] as const).map((label,i)=><View key={label} style={styles.tab}>
          <ToolButton label={label} selected={field===i} toggle onPress={()=>select(i as 0|1)}/>
        </View>)}
      </View>
      <View style={styles.header}>
        <Text accessibilityRole="header" style={[styles.time,{color:p.ink}]}>{'At '+seconds+' s'}</Text>
        <Text style={[styles.mark,{color:p.muted}]}>{grade[field]?'1 / 1 mark':'0 / 1 mark'}</Text>
      </View>
      {shot ? <Track shot={shot}/> : <Body>No frame at this time.</Body>}
    </View>
  </Frame>;
}
const styles=StyleSheet.create({
  group:{gap:10},tabs:{flexDirection:'row',gap:8},tab:{flex:1},
  header:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:8,flexWrap:'wrap'},
  time:{fontFamily:font.displaySemi,fontSize:26,lineHeight:32},mark:{fontFamily:font.bodyMedium,fontSize:16},
  track:{width:'100%',maxWidth:470,alignSelf:'center',aspectRatio:320/144,borderRadius:radius.m,overflow:'hidden'},
});
