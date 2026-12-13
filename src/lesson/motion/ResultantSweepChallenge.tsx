import { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { firstLeg, secondLeg, sweepResultant, verdictForLength } from '@/physics/resultant-sweep';
import { checkMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

const angles = [{value:0, label:'Same way'}, {value:90, label:'At 90°'}, {value:180, label:'Opposite'}] as const;
type Angle = typeof angles[number]['value'];
const AnimatedPath = Animated.createAnimatedComponent(Path);
const start = 25, baseline = 112, spacing = 33;
const pivot = start + firstLeg * spacing;
const trackRadius = secondLeg * spacing;

function arrow(x1:number, y1:number, x2:number, y2:number) {
  'worklet';
  const a = Math.atan2(y2 - y1, x2 - x1);
  const c = Math.cos(a), s = Math.sin(a);
  const x = x2 - 10 * c, y = y2 - 10 * s;
  return `M${x1} ${y1}L${x2} ${y2} M${x-4*s} ${y+4*c}L${x2} ${y2}L${x+4*s} ${y-4*c}`;
}

function SweepSketch({ angle, reveal }: { angle:number; reveal:boolean }) {
  const { palette:p, dark } = useTheme();
  const colors = dark ? motionTrace.dark : motionTrace.light;
  const reduced = useReducedMotionPref();
  const rotation = useSharedValue(angle);
  const tip = sweepResultant(angle);
  useEffect(() => {
    if (reduced) rotation.set(angle);
    else rotation.set(withTiming(angle, {duration:420, easing:Easing.out(Easing.cubic)}));
    return () => cancelAnimation(rotation);
  }, [angle, reduced, rotation]);
  const second = useAnimatedProps(() => {
    const {east,north} = sweepResultant(rotation.get());
    return {d:arrow(pivot,baseline,start+spacing*east,baseline-spacing*north)};
  });
  const result = useAnimatedProps(() => {
    const {east,north} = sweepResultant(rotation.get());
    return {d:arrow(start,baseline,start+spacing*east,baseline-spacing*north)};
  });
  const length = Number(tip.length.toFixed(2));
  const description = reveal ? `First arrow ${firstLeg} metres right from Start. Second arrow turns to ${angle} degrees at its tip. Resultant from Start to the final tip: ${length} metres.`
    : `First arrow ${firstLeg} metres right from Start. The ${secondLeg}-metre arrow begins where the first one ends.`;

  return <View style={[styles.sketch,{backgroundColor:p.paper}]} accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg viewBox="0 0 310 144" width="100%" height="100%" aria-hidden>
      {reveal && <Path d={`M${pivot-trackRadius} ${baseline}A${trackRadius} ${trackRadius} 0 0 1 ${pivot+trackRadius} ${baseline}`}
        fill="none" stroke={p.muted} strokeWidth={1.4} strokeDasharray="2 5" />}
      <Path d={arrow(start,baseline,pivot,baseline)} stroke={p.ink} fill="none" strokeWidth={6} strokeOpacity={0.38} strokeLinejoin="round" />
      {reveal && <AnimatedPath d={arrow(start,baseline,start+spacing*tip.east,baseline-spacing*tip.north)}
        animatedProps={result} testID="sweep-resultant" fill="none" stroke={colors.teal.edge} strokeWidth={5} strokeDasharray="4 4" strokeLinecap="round" strokeLinejoin="round" />}
      <AnimatedPath d={arrow(pivot,baseline,start+spacing*tip.east,baseline-spacing*tip.north)}
        animatedProps={second} testID="sweep-second-arrow" fill="none" stroke={colors.blue.edge} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={start} cy={baseline} r={4.5} fill={p.ink} />
      <Circle cx={pivot} cy={baseline} r={4.5} fill={p.paper} stroke={p.ink} strokeWidth={1.5} />
      <SvgText x={start} y={134} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>Start</SvgText>
      <SvgText x={(start+pivot)/2} y={134} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>{firstLeg+' m'}</SvgText>
      {reveal && <>
        <Line x1={14} y1={16} x2={33} y2={16} stroke={colors.blue.edge} strokeWidth={3} strokeLinecap="round" />
        <SvgText x={40} y={21} fill={colors.blue.edge} fontFamily={font.bodySemi} fontSize={16}>{secondLeg+' m'}</SvgText>
      </>}
      {!reveal && <SvgText x={pivot+62} y={69} fill={colors.blue.edge} fontFamily={font.bodySemi} fontSize={16}>{secondLeg+' m'}</SvgText>}
    </Svg>
  </View>;
}

const reasons = {
  correct: 'Pointing the shorter arrow back towards Start brings its tip as close as it can get.',
  sum: '8 m is when they point the same way. Try turning the 3 m arrow.',
  rightAngle: 'About 5.83 m is the length at 90°. Can the tip get closer to Start?',
  tooShort: 'The shorter arrow can only take back part of the first one. Compare the three directions.',
  other: 'Only the direction of the 3 m arrow can change. Try bringing its tip closer to Start.',
};

function readLength(text:string) {
  const input = text.trim().replace('−','-').replace(',','.');
  const match = input.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?)\s*(.*)$/i);
  if (!match || !Number.isFinite(Number(match[1]))) return { error:'Enter a number in metres.' } as const;
  const value = Number(match[1]);
  if (match[2] && !checkMeasurement(input,{value,unit:'m',tolerance:0})) return { error:'Use metres (m), or enter just the number.' } as const;
  if (value < 0) return { error:'A magnitude cannot be negative. Enter a length.' } as const;
  return {value} as const;
}

/** Compare directions without recording practice answers or changing marks. */
export function ResultantSweepChallenge({ screen, onNext }: {screen:ChallengeScreen;onNext:()=>void}) {
  const { palette:p, dark } = useTheme();
  const [entry, setEntry] = useState('');
  const [hint, setHint] = useState(false);
  const [error, setError] = useState('');
  const [edits, setEdits] = useState(0);
  const [checked, setChecked] = useState<ReturnType<typeof verdictForLength>>();
  const [angle, setAngle] = useState<Angle>(90);

  function check() {
    Keyboard.dismiss();
    const length = readLength(entry);
    if (length.error) {
      setError(length.error); setEdits(n=>n+1); return;
    }
    const result = verdictForLength(length.value);
    if (result.kind === 'correct') feedback.right(); else feedback.wrong();
    setError(''); setEdits(0); setAngle(result.angle); setChecked(result);
  }

  if (checked) {
    const ok = checked.kind === 'correct';
    return <Frame footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false}
      verdict={{tone:ok?'ok':'bad', title:ok?'Correct':'Not quite',text:reasons[checked.kind],why:screen.solution}}
      button={{label:ok?'Continue':'Try again',onPress:ok?onNext:()=>setChecked(undefined)}} />}>
      <View style={styles.inspect}>
        <SweepSketch angle={angle} reveal />
        <View style={styles.evidence}>
          <Svg width={24} height={13} aria-hidden>
            <Line x1={1} y1={6} x2={23} y2={6} stroke={(dark?motionTrace.dark:motionTrace.light).teal.edge}
              strokeWidth={3} strokeDasharray="4 4" strokeLinecap="round" />
          </Svg>
          <Text style={[styles.result,{color:p.ink}]} accessibilityLiveRegion="polite">
            {'Resultant: '+Number(sweepResultant(angle).length.toFixed(2))+' m'}
          </Text>
        </View>
        <View style={styles.actions}>{angles.map(({value,label})=><ToolButton key={value} label={label}
          selected={value===angle} toggle onPress={()=>{feedback.pick();setAngle(value);}}/>)}</View>
      </View>
    </Frame>;
  }

  return <Frame key={'predict:'+edits} footer={<MainButton label="Check answer" disabled={!entry.trim()} onPress={check}/>}>
    {edits===0 && <View style={styles.heading}>
      <Title>The shortest arrow</Title>
      <Body>{screen.prompt}</Body>
    </View>}
    {edits===0 && <SweepSketch angle={60} reveal={false}/>}
    <View style={styles.heading}>
      {!!error && <Body accessibilityLiveRegion="polite">{error}</Body>}
      <View style={[styles.input,{backgroundColor:p.paper,borderColor:p.lineStrong}]}>
        <TextInput value={entry} onChangeText={text=>{setEntry(text);setError('');}} onSubmitEditing={()=>{if(entry.trim()) check();}}
          returnKeyType="done" accessibilityLabel="Minimum resultant length in metres" placeholder="Enter a number" placeholderTextColor={p.muted}
          inputMode="decimal" style={[styles.field,{color:p.ink}]} />
        <Text aria-hidden style={[styles.unit,{color:p.ink,opacity:/[a-df-z]/i.test(entry)?0:1}]}>m</Text>
      </View>
    </View>
    {hint && edits===0 && <Body accessibilityLiveRegion="polite">{screen.hint}</Body>}
    <View style={styles.actions}>
      {edits!==0 && <ToolButton label="Back to question" onPress={()=>{setEdits(0);setError('');}}/>}
      {edits===0 && !hint && <ToolButton label="One hint" onPress={()=>setHint(true)}/>}
      <ToolButton label="Skip challenge" onPress={onNext}/>
    </View>
  </Frame>;
}

const styles = StyleSheet.create({
  heading:{gap:6},
  sketch:{height:150,borderRadius:radius.m,overflow:'hidden'},
  inspect:{gap:9},
  evidence:{flexDirection:'row',gap:7,justifyContent:'center',alignItems:'center',flexWrap:'wrap'},
  result:{fontFamily:font.displaySemi,fontSize:23,lineHeight:29,textAlign:'center'},
  actions:{flexDirection:'row',flexWrap:'wrap',justifyContent:'center',gap:6},
  input:{flexDirection:'row',alignItems:'center',borderWidth:1.5,borderRadius:12,paddingRight:14},
  field:{flex:1,minWidth:0,minHeight:55,padding:12,fontFamily:font.body,fontSize:18},
  unit:{fontFamily:font.bodySemi,fontSize:18},
});
