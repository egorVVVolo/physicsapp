import { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { averageSpeedChallenge as spec, finishClock } from '@/physics/average-speed';
import { checkMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Shot = ReturnType<typeof finishClock>;
const show = (x: number) => {
  const n = Number(x.toPrecision(4));
  return (n === x ? '' : '≈ ') + n;
};

function readSpeed(text:string) {
  const raw = text.trim().replace(/−/g,'-').replace(',','.');
  const match = raw.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.*)$/i);
  if (!match || !Number.isFinite(Number(match[1]))) return { error:'Enter a number for the second-leg speed.' } as const;
  const value = Number(match[1]);
  if (match[2] && !checkMeasurement(raw, {value,unit:'m/s',tolerance:0})) return {error:'Use m/s, or enter just the number.'} as const;
  if (value < 0) return {error:'Speed cannot be negative. Enter zero or a positive speed.'} as const;
  if (value > 0 && !Number.isFinite(spec.legDistance/value)) return {error:'That speed is too small for the finish clock to display.'} as const;
  return {value} as const;
}

function TrackPhoto({shot}:{shot:Shot}) {
  const {palette:p,dark} = useTheme();
  const colors = motionTrace[dark?'dark':'light'];
  const start = 46, end = 277;
  const x = (distance:number) => start + (end-start)*distance/shot.length;
  return <View style={[styles.paper,{backgroundColor:p.paper}]} accessible accessibilityRole="image"
    accessibilityLabel={`At ${shot.firstTime} s the cart is at ${spec.legDistance} m. At the ${shot.targetTime} s deadline it is at ${show(shot.atDeadline)} m on the ${shot.length} m course.`}>
    <Svg viewBox="0 0 304 120" width="100%" height="100%" aria-hidden>
      <Line x1={x(spec.legDistance)} x2={x(spec.legDistance)} y1={13} y2={90} stroke={p.muted} strokeDasharray="2 4"/>
      <Line x1={end} x2={end} y1={13} y2={90} stroke={p.ink} strokeDasharray="4 3"/>
      {[{time:shot.firstTime,position:spec.legDistance,y:34},{time:shot.targetTime,position:shot.atDeadline,y:76}].map(({time,position,y},i) =>
        <G key={time}>
          <SvgText x={37} y={y+2} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={15}>{time+' s'}</SvgText>
          <Line x1={start} x2={end} y1={y+5} y2={y+5} stroke={p.lineStrong} strokeWidth={3} strokeLinecap="round"/>
          <G testID={'finish-clock-cart-'+i} transform={'translate('+x(position)+' '+y+')'}>
            <Path d="M-11 0v-7l5-4h5l5 4h6v7z" fill={i ? colors.blue.edge : p.muted}/>
            <Circle cx={-6} cy={1} r={3.1} fill={p.ink}/><Circle cx={6} cy={1} r={3.1} fill={p.ink}/>
          </G>
        </G>)}
      {[0,spec.legDistance,shot.length].map(m=><SvgText key={m} x={x(m)} y={108} textAnchor="middle" fill={p.muted} fontFamily={font.bodySemi} fontSize={15}>{m+' m'}</SvgText>)}
    </Svg>
  </View>;
}

export function AverageFinishChallenge({screen,onNext}:{screen:ChallengeScreen;onNext:()=>void}) {
  const {palette:p}=useTheme();
  const [entry,setEntry]=useState(''), [error,setError]=useState(''), [edits,setEdits]=useState(0);
  const [hint,setHint]=useState(false), [shot,setShot]=useState<Shot>();
  function check() {
    Keyboard.dismiss();
    const result=readSpeed(entry);
    if ('error' in result) { setError(result.error!); setEdits(n=>n+1); return; }
    const candidate=finishClock(result.value);
    const ok=Math.abs(candidate.secondSpeed-spec.requiredSpeed)<=0.001;
    if(ok) feedback.right(); else feedback.wrong();
    setError('');setEdits(0);setShot(candidate);
  }
  if (shot) {
    const ok=Math.abs(shot.secondSpeed-spec.requiredSpeed)<=0.001;
    const finish=shot.finishTime===null ? 'No finish' : show(shot.finishTime)+' s finish';
    const reason=ok ? 'The whole trip fits the time allowed for 36 m at 3 m/s.'
      : shot.secondSpeed===0 ? 'The second 18 m never gets covered. Try a moving cart.'
      : shot.secondSpeed===4 ? 'The legs take 9 s and 4.5 s. Averaging the two speeds would give them equal time.'
      : shot.finishTime!>shot.targetTime ? 'The clock runs past the deadline. The second leg needs to take less time.'
      : 'The cart arrives early. A slower second leg would bring it closer to the target.';
    return <Frame footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false}
      verdict={{tone:ok?'ok':'bad',title:ok?'Correct':'Not quite',text:reason,why:screen.solution}}
      button={{label:ok?'Continue':'Try again',onPress:ok?onNext:()=>setShot(undefined)}}/>}>
      <View style={styles.group}>
        <Body style={styles.center}>{'Second leg at '+show(shot.secondSpeed)+' m/s'}</Body>
        <TrackPhoto shot={shot}/>
        <Text style={[styles.clock,{color:p.ink}]} accessibilityLiveRegion="polite">{finish+' · '+shot.targetTime+' s target'}</Text>
      </View>
    </Frame>;
  }
  return <Frame key={'input:'+edits} footer={<MainButton label="Check answer" disabled={!entry.trim()} onPress={check}/>}>
    {edits===0&&<View style={styles.group}><Title>Hit the finish time</Title><Body>{screen.prompt}</Body></View>}
    <View style={styles.group}>
      {Boolean(error)&&<Body accessibilityLiveRegion="polite">{error}</Body>}
      <View style={[styles.input,{borderColor:p.lineStrong,backgroundColor:p.paper}]}>
        <TextInput value={entry} onChangeText={value=>{setEntry(value);setError('');}} onSubmitEditing={()=>{if(entry.trim()) check();}}
          returnKeyType="done" inputMode="decimal" accessibilityLabel="Speed for the second leg" placeholder="Enter speed" placeholderTextColor={p.muted}
          style={[styles.field,{color:p.ink}]}/>
        <Text aria-hidden style={[styles.unit,{color:p.ink,opacity:/[a-df-z]/i.test(entry)?0:1}]}>m/s</Text>
      </View>
    </View>
    {hint&&edits===0&&<Body>{screen.hint}</Body>}
    <View style={styles.actions}>
      {edits>0&&<ToolButton label="Back to question" onPress={()=>{setEdits(0);setError('');}}/>}
      {edits===0&&!hint&&<ToolButton label="One hint" onPress={()=>setHint(true)}/>}
      <ToolButton label="Skip challenge" onPress={onNext}/>
    </View>
  </Frame>;
}
const styles=StyleSheet.create({
  group:{gap:7}, paper:{height:120,borderRadius:radius.m}, center:{textAlign:'center'},clock:{fontFamily:font.displaySemi,fontSize:21,lineHeight:28,textAlign:'center'},
  input:{flexDirection:'row',alignItems:'center',borderWidth:1.5,borderRadius:12,paddingRight:14},
  field:{flex:1,minWidth:0,minHeight:55,padding:12,fontFamily:font.body,fontSize:18},unit:{fontFamily:font.bodySemi,fontSize:18},
  actions:{flexDirection:'row',flexWrap:'wrap',gap:8}
});
