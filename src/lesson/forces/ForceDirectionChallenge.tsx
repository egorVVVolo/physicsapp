import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { clock, demonstration, forceState, independent, independentAt, inspectTransfer, parseDirectionDraft, type DirectionDraft, type Field } from '@/physics/force-direction';
import { signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { ToolButton } from '../motion/Controls';
import { Body, Prompt, Title } from '../text';

const forceOptions = [-8, -4, 4, 8] as const;
const predictionOptions = [['east','Right'],['stopped','Stopped'],['west','Left']] as const;
const fields: readonly [Field,string,string][] = [['a','Signed acceleration','m/s²'],['v','Signed velocity at 2 s','m/s'],['turn','Time of reversal','s']];

type Cart = Parameters<typeof forceState>[0];
const numberText = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '');
const signedText = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '')+numberText(Math.abs(n));

/** Force arrows are blue and anchored to the cart; motion is a separate, signed position rail. */
function CartSheet({ cart, time, initialOnly = false }: { cart: Cart; time: number; initialOnly?: boolean }) {
  const { palette: p } = useTheme();
  const {x,v} = forceState(cart,time);
  const xStart = 42, xEnd = 274;
  const marker = xStart + Math.max(0, Math.min(1, x / 2.5)) * (xEnd-xStart);
  const eastLength=24+cart.east*4, westLength=24+cart.west*4;
  const viewHeight = initialOnly ? 122 : 172;
  const dir = v < 0 ? 'left' : v > 0 ? 'right' : 'stopped';
  const arrow = (x1: number,y1: number,x2: number,y2: number,color: string) => {
    const dx=x2-x1, dy=y2-y1, d=Math.hypot(dx,dy)||1, ux=dx/d, uy=dy/d;
    return <><Line x1={x1} x2={x2} y1={y1} y2={y2} stroke={color} strokeWidth={2.6} />
      <Path d={`M${x2-ux*7-uy*3.5} ${y2-uy*7+ux*3.5}L${x2} ${y2}L${x2-ux*7+uy*3.5} ${y2-uy*7-ux*3.5}`} fill="none" stroke={color} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" /></>;
  };
  return <View style={[styles.paper,{backgroundColor:p.paper,borderColor:p.paperLine}]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:'100%',maxWidth:470,aspectRatio:300/viewHeight,alignSelf:'center'}}>
      <Svg viewBox={`0 0 300 ${viewHeight}`} width="100%" height="100%">
        <SvgText x={9} y={15} fontFamily={font.bodySemi} fontSize={15} fill={p.ink}>Forces on the cart</SvgText>
        <SvgText x={291} y={15} textAnchor="end" fontFamily={font.bodyMedium} fontSize={13} fill={p.ink}>+ is right →</SvgText>
        <Rect x={119} y={53} width={62} height={25} rx={4} fill={p.drawFill} stroke={p.draw} strokeWidth={1.6} />
        <Circle cx={132} cy={81} r={4.5} fill={p.draw}/><Circle cx={169} cy={81} r={4.5} fill={p.draw}/>
        {arrow(119,65,119-westLength,65,p.force)}{arrow(181,65,181+eastLength,65,p.force)}
        {arrow(150,53,150,29,p.force)}{arrow(150,78,150,102,p.force)}
        <SvgText x={115-westLength/2} y={54} textAnchor="middle" fontFamily={font.bodySemi} fontSize={15} fill={p.forceText}>{`${cart.west} N`}</SvgText>
        <SvgText x={185+eastLength/2} y={54} textAnchor="middle" fontFamily={font.bodySemi} fontSize={15} fill={p.forceText}>{`${cart.east} N`}</SvgText>
        <SvgText x={159} y={37} fontFamily={font.bodyMedium} fontSize={13} fill={p.forceText}>Normal</SvgText>
        <SvgText x={159} y={106} fontFamily={font.bodyMedium} fontSize={13} fill={p.forceText}>Weight</SvgText>
        <SvgText x={150} y={70} textAnchor="middle" fontFamily={font.bodySemi} fontSize={13} fill={p.ink}>{`${cart.mass} kg`}</SvgText>
        {!initialOnly && <>
          <Line x1={19} x2={282} y1={143} y2={143} stroke={p.lineStrong} strokeWidth={1.5} />
          <Line x1={xStart} x2={xStart} y1={136} y2={151} stroke={p.draw} strokeWidth={1.4} />
          <SvgText x={xStart} y={166} textAnchor="middle" fontFamily={font.bodyMedium} fontSize={13} fill={p.ink}>Start</SvgText>
          <Circle cx={marker} cy={143} r={5} fill={p.ink} stroke={p.paper} strokeWidth={1.6} />
          {v !== 0 && arrow(marker,133,marker+(v>0?22:-22),133,p.ink)}
          <SvgText x={xEnd} y={165} textAnchor="end" fontFamily={font.bodyMedium} fontSize={13} fill={p.ink}>{`t = ${time} s`}</SvgText>
        </>}
      </Svg>
    </View>
    <Body style={styles.figureNote}>{`On the ${cart.mass} kg cart: left cable ${cart.west} N left; right cable ${cart.east} N right. Weight and the track’s normal force balance. Arrows are not to scale.`}</Body>
    {!initialOnly && <Body accessibilityLiveRegion="polite" style={styles.figureNote}>{`At ${time} s: x = ${numberText(x)} m from the start; v = ${signedText(v)} m/s (${dir === 'stopped' ? 'still for an instant' : 'moving '+dir}).`}</Body>}
  </View>;
}

export function ForceDirectionChallenge({ screen, saved, onDraft, onNext }: { screen: ChallengeScreen; saved?: string; onDraft: (value: string) => void; onNext: () => void }) {
  const { palette:p } = useTheme();
  const [state,setState] = useState(() => parseDirectionDraft(saved));
  const [option,setOption] = useState<number>();
  const [loss,setLoss] = useState(false);
  const [invalid,setInvalid] = useState(false);
  const {stage,trial,pullHint,prediction,entries}=state;
  const fm=forceState(demonstration,0);
  const transferOutcome = inspectTransfer(entries);
  const right=stage==='check' && transferOutcome.kind==='success';
  const model=stage==='solution';
  const transfer=stage==='transfer'||stage==='check'||model;
  const showOutcome = stage==='check'||model;
  function set(s:DirectionDraft) { setState(s);onDraft(JSON.stringify({v:1,...s})); }
  function update(partial:Partial<DirectionDraft>) {set({...state,...partial});}
  const moveOn = () => update({stage:'transfer'});
  const action = stage==='force' ? 'Check resultant' : stage==='predict' ? 'See the first snapshot'
    : stage==='observe' ? trial===clock.length-1 ? 'Try another cart' : 'Next snapshot'
    : right||model ? 'Finish challenge' : 'Check my result';
  const missing = fields.some(([key])=>!entries[key].trim());
  const pressAction = () => {
    if(stage==='force') {
      if(option===fm.net) {setLoss(false);update({stage:'predict'});}
      else {setLoss(true);update({pullHint:true});}
    } else if(stage==='predict') {
      update({stage:'observe',trial:0});
    } else if(stage==='observe') {
      if(trial===clock.length-1)moveOn();
      else update({trial:trial+1});
    } else if(right||model) onNext();
    else if(transferOutcome.kind==='incomplete') setInvalid(true);
    else {setInvalid(false);update({stage:'check'});}
  };
  return <Frame footer={<MainButton label={action}
    disabled={stage==='force'?option===undefined:stage==='predict'?!prediction:transfer&&!right&&!model&&missing} onPress={pressAction} />}>
    <Title>{transfer?'New cart, new forces':'Which way will it go?'}</Title>
    {!transfer && <>
      {stage==='force' && <Body>{screen.prompt}</Body>}
      {stage==='force' && <Prompt>Take right as positive. What is the signed horizontal resultant on the cart?</Prompt>}
      {stage==='predict' && <Prompt>{`It is already moving right at ${demonstration.initialVelocity} m/s. Which way will it be moving after ${clock[0]} s?`}</Prompt>}
      {stage==='observe' && <Prompt>{trial===0?'Still right':trial===1?'At the turning instant':'Now moving left'}</Prompt>}
      <CartSheet cart={demonstration} initialOnly={stage!=='observe'} time={stage==='observe'?clock[trial]!:0} />
      {stage==='force' && <>
        <View style={styles.buttons}>
          {forceOptions.map(n=><ToolButton key={n} label={`${signed(n,0)} N`} selected={option===n} onPress={()=>{setOption(n);setLoss(false);}}/>)}
        </View>
        {(loss||pullHint) && <Body accessibilityLiveRegion="polite">Read right as positive. Give the left cable a negative sign before adding the forces.</Body>}
      </>}
      {stage!=='force' && <Body>{`Right is positive. ΣF = ${demonstration.east} − ${demonstration.west} = ${signedText(fm.net)} N. Divide by ${demonstration.mass} kg: a = ${signedText(fm.a)} m/s².`}</Body>}
      {stage==='predict' && <View style={styles.buttons}>
        {predictionOptions.map(([value,label])=><ToolButton key={value} label={label} selected={prediction===value} onPress={()=>update({prediction:value})}/>)}
      </View>}
      {stage==='observe' && <>
        <Body accessibilityLiveRegion="polite">{trial===0 ? `${prediction==='east'?'Yes, it is still moving right.':'The pull does not turn it instantly.'} In half a second it loses 1 m/s from its initial +3 m/s.`
          : trial===1 ? 'The velocity is zero at this instant. Neither cable has changed and the acceleration is still leftward.'
          : 'The velocity has crossed zero. The same leftward force now makes the cart speed up to the left.'}</Body>
        <View style={styles.buttons}>
          {clock.map((t,i)=><ToolButton key={t} label={`${t} s snapshot`} selected={trial===i} onPress={()=>update({trial:i})}/>)}
        </View>
      </>}
    </>}
    {transfer && <>
      <Body>{`Another cart on a smooth rail initially moves left at ${Math.abs(independent.initialVelocity)} m/s. Both cable forces stay constant, as shown. Use right as positive again.`}</Body>
      <CartSheet cart={independent} initialOnly time={0}/>
      <Body>{`Find its signed acceleration, its signed velocity at ${independentAt} s, and when it reverses. Give numbers, using the units shown.`}</Body>
      <View style={styles.fields}>{fields.map(([id,label,unit])=><View key={id} style={styles.field}>
        <Text style={[styles.label,{color:p.ink}]}>{label}</Text>
        <View style={[styles.entry,{backgroundColor:p.paper,borderColor:p.lineStrong}]}>
          <TextInput value={entries[id]} editable={!right&&!model} maxLength={20} autoCorrect={false} autoComplete="off" autoCapitalize="none"
            accessibilityLabel={`${label} in ${unit}`} onChangeText={value=>{setInvalid(false);update({stage:'transfer',entries:{...entries,[id]:value}});}}
            style={[styles.input,{color:p.ink}]}/>
          <Text aria-hidden style={[styles.unit,{color:p.muted}]}>{unit}</Text>
        </View>
      </View>)}</View>
      {invalid && !showOutcome && <Body accessibilityLiveRegion="polite">{transferOutcome.text}</Body>}
      {showOutcome && <Body accessibilityLiveRegion="polite">{model||right ? screen.solution : transferOutcome.text}</Body>}
      {stage==='check' && !right && <ToolButton label="Show the worked answer" onPress={()=>update({stage:'solution'})}/>}
      {right && <Body>It is still moving left at 2 s even though its acceleration is to the right.</Body>}
      <Body style={{color:p.muted}}>This optional problem does not change your lesson mark.</Body>
    </>}
    {!right&&!model && <Pressable accessibilityRole="button" onPress={onNext}
      style={({pressed})=>[styles.skip, {opacity:pressed?0.65:1}]}>
      <Text style={[styles.skipText,{color:p.muted}]}>Skip optional challenge</Text>
    </Pressable>}
  </Frame>;
}

const styles=StyleSheet.create({
  paper:{borderWidth:1,borderRadius:radius.m,paddingHorizontal:9,paddingVertical:8,gap:5},
  figureNote:{fontSize:15,lineHeight:21},
  buttons:{flexDirection:'row',flexWrap:'wrap',gap:7},
  fields:{gap:10},field:{gap:4},label:{fontFamily:font.bodySemi,fontSize:15,lineHeight:21},
  entry:{minHeight:touch,flexDirection:'row',alignItems:'center',borderWidth:1,borderRadius:radius.m},
  input:{flex:1,minWidth:48,minHeight:touch,paddingHorizontal:12,fontFamily:font.mono,fontSize:18},
  unit:{fontFamily:font.bodyMedium,fontSize:15,lineHeight:21,paddingRight:12},
  skip:{alignSelf:'flex-start',minHeight:touch,justifyContent:'center',marginBottom:8},
  skipText:{fontFamily:font.bodyMedium,fontSize:14,lineHeight:21,textDecorationLine:'underline'},
});
