import { useEffect, useState } from 'react';
import { Keyboard, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { position } from '@/physics/kinematics';
import { brakeRun, brakingGate, readBrakeDistance, targetSpeed } from '@/physics/partial-braking';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Run = ReturnType<typeof brakingGate>;
const AnimatedGroup = Animated.createAnimatedComponent(G);
const errors = {
  format:'Enter a number, for example 3.',
  negative:'The cart travels forwards. Enter a non-negative distance.',
  unit:'Enter a multiple of d, not metres or seconds.',
};
const reasons: Record<Run['kind'], string> = {
  correct: 'The cart passes your gate at the target speed u.',
  linear: 'The cart is still too fast. Equal distances remove equal amounts of squared speed.',
  squareDrop: 'Your gate is too close. Square each speed before subtracting, not the drop in speed.',
  fullStop: '9d brings the cart to rest. You only want it to slow to u.',
  beyondStop: 'The cart stops before your gate. Move the gate closer.',
  short: 'The cart is still faster than u at your gate. Put it farther from the start.',
  long: 'The cart is already slower than u. Put the gate nearer the start.',
};

const trackStart = 25, trackEnd = 291, trackY = 62, scaleEnd = 10;
const point = (distance: number) => {
  'worklet';
  return trackStart + distance / scaleEnd * (trackEnd - trackStart);
};

function BrakeExposure({ run }: { run:Run }) {
  const { palette:p, dark } = useTheme();
  const colors = motionTrace[dark?'dark':'light'];
  const reduced = useReducedMotionPref();
  const clock = useSharedValue(reduced ? run.time : 0);
  const isWeb = Platform.OS === 'web';
  useEffect(() => {
    if (reduced) clock.set(run.time);
    else clock.set(withTiming(run.time, {duration:750, easing:Easing.linear}));
    return () => cancelAnimation(clock);
  }, [clock, reduced, run.time]);
  const cartProps = useAnimatedProps<{transform?:string;matrix?:number[]}>(() => {
    const x = point(position(clock.get(), brakeRun));
    // SVG uses a transform string on web and a native matrix on device.
    return isWeb ? {transform:`translate(${x} ${trackY-7})`} : {matrix:[1,0,0,1,x,trackY-7]};
  });

  const gate = point(Math.min(run.gate,scaleEnd));
  const offScale = run.gate > scaleEnd;
  const speed = Number(run.speed.toPrecision(3));
  const speedValue = (run.speed === speed ? '' : '≈ ') + (speed === 0 ? '0' : speed === targetSpeed ? 'u' : speed + 'u');
  const speedLabel = run.kind === 'beyondStop' ? 'Stopped before gate' : 'Speed at gate: '+speedValue;
  const speedLength = (reading:number) => reading / brakeRun.u * 140;
  const accessible = `Your gate is at ${run.gate} times d. ${run.kind === 'beyondStop'
    ? 'The cart never reaches it; it stops at ' + run.cart + ' times d.'
    : 'The cart reaches it at ' + (run.speed === speed ? '' : 'about ') + speed + ' times u.'} The target is u.`;
  return <View style={styles.exposure}>
    <Body style={styles.snapshot}>{'Gate at '+run.gate+'d'}</Body>
    <View accessible accessibilityRole="image" accessibilityLabel={accessible}
      style={[styles.paper,{backgroundColor:p.paper}]}>
      <Svg viewBox="0 0 316 144" width="100%" height="100%" aria-hidden>
        <Line x1={trackStart-8} x2={trackEnd+7} y1={trackY+2} y2={trackY+2} stroke={p.paperLine} strokeWidth={5} strokeLinecap="round" />
        <Line x1={trackStart-8} x2={trackEnd+7} y1={trackY} y2={trackY} stroke={p.muted} strokeWidth={1.5} />
        {Array.from({length:scaleEnd+1},(_,i)=><Line key={i} x1={point(i)} x2={point(i)} y1={trackY+2}
          y2={trackY+(i%5===0?9:5)} stroke={p.muted} />)}
        {[0,5,10].map(i=><SvgText key={i} x={point(i)} y={trackY+25} textAnchor="middle" fill={p.muted}
          fontFamily={font.bodySemi} fontSize={15}>{i===0?'0':i+'d'}</SvgText>)}
        <Line x1={gate} x2={gate} y1={15} y2={trackY+4} stroke={colors.blue.edge} strokeWidth={2} strokeDasharray="3 4"
          testID="brake-gate-marker" />
        <Path d={offScale?`M${gate-7} 11l7 4-7 4`:`M${gate-6} 12h12l-6 7z`}
          fill={offScale?'none':colors.blue.edge} stroke={colors.blue.edge} strokeWidth={1.8} strokeLinejoin="round" />
        <AnimatedGroup animatedProps={cartProps}
          transform={`translate(${point(reduced ? run.cart : 0)} ${trackY-7})`} testID="brake-gate-cart">
          <Path d="M-14 3v-8l5-4H5l8 5v7z" fill={colors.blue.edge} />
          <Path d="M-7 -6H4l4 4H-7z" fill={p.paper} />
          <Circle cx={-8} cy={4} r={3} fill={p.ink} /><Circle cx={7} cy={4} r={3} fill={p.ink} />
        </AnimatedGroup>
        <SvgText x={14} y={109} fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>Target</SvgText>
        <SvgText x={14} y={132} fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>{run.kind==='beyondStop'?'At stop':'At gate'}</SvgText>
        <Line x1={88} x2={88+speedLength(brakeRun.u)} y1={104} y2={104} stroke={p.lineStrong} strokeWidth={2} />
        <Line x1={88} x2={88+speedLength(brakeRun.u)} y1={126} y2={126} stroke={p.lineStrong} strokeWidth={2} />
        <Line x1={88} x2={88+speedLength(targetSpeed)} y1={104} y2={104} stroke={colors.teal.edge} strokeWidth={4} strokeDasharray="4 3" />
        {run.speed===0 ? <Circle cx={88} cy={126} r={4} fill={colors.blue.edge} />
          : <Line x1={88} x2={88+speedLength(run.speed)} y1={126} y2={126} stroke={colors.blue.edge} strokeWidth={4} />}
        <SvgText x={300} y={109} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>u</SvgText>
        <SvgText x={300} y={132} textAnchor="end" fill={p.ink} fontFamily={font.bodySemi} fontSize={16}
          testID="brake-gate-speed">{speedValue}</SvgText>
      </Svg>
    </View>
    <Body accessibilityLiveRegion="polite" style={styles.snapshot}>{speedLabel}</Body>
  </View>;
}

export function BrakeGateChallenge({ screen, onNext }: {screen:ChallengeScreen;onNext:()=>void}) {
  const {palette:p} = useTheme();
  const [submitted,setSubmitted] = useState<Run>();
  const [entry,setEntry] = useState('');
  const [hint,setHint] = useState(false);
  const [error,setError] = useState('');
  const [edits,setEdits] = useState(0);
  function check() {
    Keyboard.dismiss();
    const length = readBrakeDistance(entry);
    if (length.error) { setError(errors[length.error]);setEdits(n=>n+1);return; }
    const run = brakingGate(length.value);
    if(run.kind==='correct') feedback.right(); else feedback.wrong();
    setError('');setEdits(0);setSubmitted(run);
  }
  if(submitted) {
    const correct = submitted.kind==='correct';
    return <Frame footer={null} answerFooter={<VerdictFooter stage="settled" previewWhy={false}
      verdict={{tone:correct?'ok':'bad',title:correct?'Correct':'Not quite',text:correct && submitted.speed!==targetSpeed ? 'The speed at your gate rounds to the target speed u.' : reasons[submitted.kind],why:screen.solution}}
      button={{label:correct?'Continue':'Try again',onPress:correct?onNext:()=>setSubmitted(undefined)}} />}>
      <BrakeExposure run={submitted} />
    </Frame>;
  }
  return <Frame key={'gate-edit:'+edits} footer={<MainButton label="Check answer" disabled={!entry.trim()} onPress={check}/>}>
    {edits===0 && <View style={styles.heading}>
      <Title>Set the brake gate</Title>
      <Body>{screen.prompt}</Body>
    </View>}
    <View style={styles.heading}>
      {!!error && <Body accessibilityLiveRegion="polite">{error}</Body>}
      <View style={[styles.input,{backgroundColor:p.paper,borderColor:p.lineStrong}]}>
        <TextInput value={entry} onChangeText={text=>{setEntry(text);setError('');}} onSubmitEditing={()=>{if(entry.trim()) check();}}
          returnKeyType="done" accessibilityLabel="Braking distance as a multiple of d" placeholder="Enter the multiple" placeholderTextColor={p.muted}
          inputMode="decimal" style={[styles.field,{color:p.ink}]} />
        <Text aria-hidden style={[styles.unit,{color:p.ink,opacity:/[a-df-z]/i.test(entry)?0:1}]}>d</Text>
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
  paper:{height:150,borderRadius:radius.m,overflow:'hidden'},
  exposure:{gap:7},
  snapshot:{textAlign:'center',fontFamily:font.bodySemi},
  actions:{flexDirection:'row',flexWrap:'wrap',gap:8},
  input:{flexDirection:'row',alignItems:'center',borderWidth:1.5,borderRadius:12,paddingRight:14},
  field:{flex:1,minWidth:0,minHeight:55,padding:12,fontFamily:font.body,fontSize:18},
  unit:{fontFamily:font.bodySemi,fontSize:18},
});
