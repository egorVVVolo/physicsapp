import { useState } from 'react';
import { Keyboard, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { courierFilm, type CourierCamera } from '@/physics/relative-motion';
import { courierPrediction } from '@/session/courier-prediction';
import { readMeasurement } from '@/session/measurement';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { MainButton, VerdictFooter } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Judgement = Exclude<ReturnType<typeof courierPrediction>, 'format' | 'unit'>;
const reason: Record<Judgement,string> = {
  correct: 'The courier moves east relative to the cart, but west past the fixed lamp.',
  'cart-reading': 'That is the cart camera’s reading. Which way does the courier pass the lamp?',
  sign: 'Your speed matches, but check the direction. East is positive in both cameras.',
  'sum-speeds': 'The cart travels west, but the courier moves east relative to it. Those velocities have opposite signs.',
  other: 'Compare the courier with the lamp, not just with the cart. Which velocity belongs to the moving camera?',
};
const subjects = [['courier', 'Courier'], ['cart', 'Cart'], ['lamp', 'Lamp']] as const;

function Exposure({ camera }: { camera: CourierCamera }) {
  const { palette:p, dark } = useTheme();
  const accent = (dark ? motionTrace.dark : motionTrace.light).blue.edge;
  const film = courierFilm(camera);
  const fixed = camera === 'platform' ? 'Lamp' : 'Cart';
  const position = (x: number) => 179 + x * 10.1;
  const description = camera === 'platform'
    ? 'Platform camera: lamp fixed. Courier and cart finish west of their starts. The cart has gone farther west.'
    : 'Cart camera: cart fixed. Courier and lamp finish east of their starts. The lamp has gone farther east.';
  return <View style={[styles.paper,{backgroundColor:p.paper}]} accessible accessibilityRole="image"
    accessibilityLabel={description + ' Open circles are the shared start; solid dots are two seconds later. East is right in both views.'}>
    <Svg viewBox="0 0 304 152" width="100%" height="100%" aria-hidden>
      <SvgText x={9} y={22} fill={p.ink} fontFamily={font.bodySemi} fontSize={16}>{fixed + ' fixed'}</SvgText>
      <SvgText x={295} y={22} textAnchor="end" fill={p.muted} fontFamily={font.bodyMedium} fontSize={16}>East + →</SvgText>
      <Line x1={position(0)} x2={position(0)} y1={31} y2={123} stroke={p.muted} strokeWidth={1.2} strokeDasharray="2 4"/>
      {subjects.map(([id,label],i)=>{
        const y = 46 + i*32, x0=position(film.start[id]), x=position(film.end[id]);
        const color = id === 'courier' ? accent : p.ink;
        return <ExposureRow key={id} label={label} y={y} start={x0} end={x} edge={color} muted={p.lineStrong} paper={p.paper} />;
      })}
      <Circle cx={15} cy={140} r={5} stroke={p.ink} fill={p.paper} strokeWidth={1.8}/>
      <SvgText x={26} y={145} fill={p.ink} fontFamily={font.body} fontSize={16}>Start together</SvgText>
      <Circle cx={159} cy={140} r={5} fill={p.ink}/>
      <SvgText x={170} y={145} fill={p.ink} fontFamily={font.body} fontSize={16}>{film.elapsed + ' s later'}</SvgText>
    </Svg>
  </View>;
}

function ExposureRow({ label, y, start, end, edge, muted, paper }: {
  label:string; y:number; start:number; end:number; edge:string; muted:string; paper:string;
}) {
  return <>
    <SvgText x={9} y={y+5} fill={edge} fontFamily={font.bodySemi} fontSize={16}>{label}</SvgText>
    <Line x1={76} x2={292} y1={y} y2={y} stroke={muted} strokeWidth={1}/>
    <Path d={'M' + start + ' ' + y + 'H' + end} stroke={edge} strokeWidth={3} fill="none"/>
    <Circle cx={start} cy={y} r={7} stroke={edge} strokeWidth={1.8} fill={paper}/>
    <Circle cx={end} cy={y} r={4.5} fill={edge}/>
  </>;
}

/** An optional local prediction: never writes a grade, a checkpoint, or the learner's input. */
export function CourierFilmChallenge({ screen, onNext }: { screen:ChallengeScreen; onNext:()=>void }) {
  const { palette:p } = useTheme();
  const { height } = useWindowDimensions();
  const [entry, setEntry] = useState('');
  const [hint, showHint] = useState(false);
  const [error, setError] = useState('');
  const [editAttempt, setEditAttempt] = useState(0);
  const [result, setResult] = useState<Judgement>();
  const [camera, setCamera] = useState<CourierCamera>('cart');
  const [lastVelocity, setLastVelocity] = useState<number>();
  const reading = readMeasurement(entry);
  const unchanged = lastVelocity !== undefined && reading?.value === lastVelocity && (!reading.unit || reading.unit === 'm/s');
  const disabled = !entry.trim() || !!error || unchanged;
  function check() {
    if (result || disabled) return;
    const next = courierPrediction(entry);
    if (next === 'format' || next === 'unit') {
      Keyboard.dismiss();
      setEditAttempt(n => n + 1);
      setError(next === 'unit' ? 'Use m/s. You can also enter just the signed number.' : 'Enter a signed number, for example +1 or −1.'); return;
    }
    Keyboard.dismiss();
    if (next === 'correct') feedback.right();
    else { feedback.wrong(); setLastVelocity(reading?.value); }
    setResult(next); setCamera('cart'); setError(''); setEditAttempt(0);
  }
  const ok = result === 'correct';
  return <Frame key={result ? 'film' : 'prediction:' + editAttempt}
    footer={<MainButton label="Check answer" disabled={disabled} onPress={check} />}
    answerFooter={result ? <VerdictFooter stage="settled" previewWhy={false}
      verdict={{tone:ok?'ok':'bad', title:ok?'Correct':'Not quite', text:reason[result], why:screen.solution}}
      button={{label:ok?'Continue':'Try again', onPress:ok?onNext:()=>setResult(undefined)}} /> : null}>
    {!result ? <>
      {editAttempt === 0 && <View style={styles.heading}><Title>The inspection cart</Title><Body>{screen.prompt}</Body></View>}
      <View style={styles.heading}>
      {!!error && <Body accessibilityLiveRegion="polite" style={{color:p.badText}}>{error}</Body>}
      <View style={[styles.entry,{backgroundColor:p.paper,borderColor:error ? p.bad : p.lineStrong}]}>
        <TextInput value={entry} onChangeText={value=>{setEntry(value);setError('');}}
          aria-invalid={!!error} accessibilityHint={error || undefined} onSubmitEditing={check} returnKeyType="done"
          accessibilityLabel="Signed velocity relative to the platform" inputMode="text" autoCapitalize="none" autoCorrect={false}
          placeholder="Signed velocity" placeholderTextColor={p.muted} style={[styles.field,{color:p.ink}]}/>
        {!reading?.unit && <Text style={[styles.unit,{color:p.ink}]}>m/s</Text>}
      </View>
      </View>
      {editAttempt === 0 && hint && <Body accessibilityLiveRegion="polite">{screen.hint}</Body>}
      <View style={styles.actions}>{!!editAttempt && <ToolButton label="Back to question" onPress={()=>{setEditAttempt(0);setError('');}} />}
        {editAttempt === 0 && !hint && <ToolButton label="One hint" onPress={()=>showHint(true)} />}
        <ToolButton label="Skip challenge" onPress={onNext}/></View>
    </> : <>
      {/* On the shortest phones prioritise keeping the two camera buttons beside their plate.
          Its legend already identifies the common start, clock and east-positive axis. */}
      {height >= 660 && <View style={styles.heading}><Title>Two views of one trip</Title><Body>The cart and courier start level with the lamp. Switch cameras to compare the same two seconds.</Body></View>}
      <View style={styles.actions}>
        {(['cart','platform'] as const).map(view=><ToolButton key={view} selected={camera===view}
          label={view==='cart'?'Cart camera':'Platform camera'} onPress={()=>{if(camera!==view){feedback.pick();setCamera(view);}}}/>)}
      </View>
      <Exposure camera={camera} />
    </>}
  </Frame>;
}

const styles = StyleSheet.create({
  heading:{gap:8}, actions:{flexDirection:'row',flexWrap:'wrap',gap:8},
  paper:{width:'100%',aspectRatio:304/152,maxHeight:205,borderRadius:radius.m,overflow:'hidden'},
  entry:{flexDirection:'row',alignItems:'center',borderWidth:1.5,borderRadius:radius.m,paddingRight:14},
  field:{flex:1,minWidth:0,minHeight:55,padding:12,fontFamily:font.body,fontSize:19},
  unit:{fontFamily:font.bodySemi,fontSize:18},
});
