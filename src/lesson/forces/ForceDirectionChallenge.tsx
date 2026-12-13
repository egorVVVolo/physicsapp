import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { clock, demonstration, directionEntryLimit, forceOptions, forceState, independent, inspectTransfer, parseDirectionDraft, toggleSign, type DirectionDraft, type Field } from '@/physics/force-direction';
import { signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, radius, touch } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { fraction, variable } from '../math';
import { MathDisplay } from '../MathDisplay';
import { ToolButton } from '../motion/Controls';
import { Body, Prompt, Title } from '../text';

const predictionOptions = [['east','Right'],['stopped','Stopped'],['west','Left']] as const;
const fields: readonly [Field,string,string][] = [['a','Signed acceleration','m/s²'],['v','Signed velocity at 2 s','m/s'],['turn','Turning time','s']];

type Cart = Parameters<typeof forceState>[0];
const numberText = (n: number) => Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '');
const signedText = (n: number) => (n > 0 ? '+' : n < 0 ? '−' : '')+numberText(Math.abs(n));
const spokenSigned = (n: number) => (n > 0 ? 'positive ' : n < 0 ? 'negative ' : '') + numberText(Math.abs(n));

/** The paper holds the force diagram still while the same cart's marker moves on the rail. */
function CartSheet({ cart, time, showTrack = false }: { cart: Cart; time: number; showTrack?: boolean }) {
  const { palette: p } = useTheme();
  const {x,v} = forceState(cart,time);
  const xStart = 42, xEnd = 274;
  const marker = xStart + Math.max(0, Math.min(1, x / 2.5)) * (xEnd-xStart);
  const eastLength=24+cart.east*4, westLength=24+cart.west*4;
  const viewHeight = showTrack ? 163 : 114;
  const dir = v < 0 ? 'moving left' : v > 0 ? 'moving right' : 'still for an instant';
  const accessibleSummary = `Forces on the ${cart.mass} kilogram cart on a smooth rail. Right is positive. Left cable: ${cart.west} newtons left. Right cable: ${cart.east} newtons right. Both pulls stay constant. Weight down and the track’s normal force up balance. Arrows are not to scale.`
    + (showTrack ? ` At ${time} seconds the cart is ${x===0?'at its starting mark':`${numberText(x)} metres right of its start`}, with velocity ${signedText(v)} metres per second, ${dir}.` : '');
  const arrow = (x1: number,y1: number,x2: number,y2: number,color: string) => {
    const dx=x2-x1, dy=y2-y1, d=Math.hypot(dx,dy)||1, ux=dx/d, uy=dy/d;
    return <><Line x1={x1} x2={x2} y1={y1} y2={y2} stroke={color} strokeWidth={2.6} />
      <Path d={`M${x2-ux*7-uy*3.5} ${y2-uy*7+ux*3.5}L${x2} ${y2}L${x2-ux*7+uy*3.5} ${y2-uy*7-ux*3.5}`} fill="none" stroke={color} strokeWidth={2.6} strokeLinejoin="round" strokeLinecap="round" /></>;
  };
  return <View style={[styles.paper,{backgroundColor:p.paper,borderColor:p.paperLine}]}
    accessible accessibilityRole="image" accessibilityLabel={accessibleSummary} aria-label={accessibleSummary}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:'100%',maxWidth:470,aspectRatio:300/viewHeight,alignSelf:'center'}}>
      <Svg viewBox={`0 0 300 ${viewHeight}`} width="100%" height="100%">
        <SvgText x={9} y={16} fontFamily={font.bodySemi} fontSize={15} fill={p.ink}>Forces on the cart</SvgText>
        <SvgText x={291} y={16} textAnchor="end" fontFamily={font.bodyMedium} fontSize={14} fill={p.ink}>+ is right →</SvgText>
        <Rect x={119} y={47} width={62} height={25} rx={4} fill={p.drawFill} stroke={p.draw} strokeWidth={1.6} />
        <Circle cx={132} cy={75} r={4.5} fill={p.draw}/><Circle cx={169} cy={75} r={4.5} fill={p.draw}/>
        {arrow(119,59,119-westLength,59,p.force)}{arrow(181,59,181+eastLength,59,p.force)}
        {arrow(150,47,150,26,p.force)}{arrow(150,72,150,93,p.force)}
        <SvgText x={115-westLength/2} y={48} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17} fill={p.forceText}>{`${cart.west} N`}</SvgText>
        <SvgText x={Math.max(228,185+eastLength/2)} y={48} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17} fill={p.forceText}>{`${cart.east} N`}</SvgText>
        <SvgText x={159} y={33} fontFamily={font.bodyMedium} fontSize={14} fill={p.forceText}>Normal</SvgText>
        <SvgText x={159} y={100} fontFamily={font.bodyMedium} fontSize={14} fill={p.forceText}>Weight</SvgText>
        <SvgText x={150} y={64} textAnchor="middle" fontFamily={font.bodySemi} fontSize={15} fill={p.ink}>{`${cart.mass} kg`}</SvgText>
        {showTrack && <>
          <Line x1={19} x2={284} y1={135} y2={135} stroke={p.lineStrong} strokeWidth={1.5} />
          <Line x1={xStart} x2={xStart} y1={128} y2={143} stroke={p.draw} strokeWidth={1.3} />
          <Rect x={marker-7} y={125} width={14} height={8} rx={2} fill={p.ink} />
          <Circle cx={marker-4} cy={134} r={1.8} fill={p.ink}/><Circle cx={marker+4} cy={134} r={1.8} fill={p.ink}/>
          {v !== 0 && arrow(marker,117,marker+(v>0?22:-22),117,p.ink)}
          <SvgText x={19} y={157} fontFamily={font.bodyMedium} fontSize={14} fill={p.ink}>{`${time} s`}</SvgText>
          <SvgText x={283} y={157} textAnchor="end" fontFamily={font.bodySemi} fontSize={16} fill={p.ink}>{`v = ${signedText(v)} m/s`}</SvgText>
        </>}
      </Svg>
    </View>
  </View>;
}

function DetailLink({label,onPress,expanded,name}: {label:string;onPress:()=>void;expanded?:boolean;name?:string}) {
  const {palette:p}=useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={name} aria-expanded={expanded} accessibilityState={expanded===undefined?undefined:{expanded}}
    onPress={onPress} style={({pressed})=>[styles.link,{opacity:pressed?0.65:1}]}>
    <Text style={[styles.linkText,{color:p.muted}]}>{label}</Text>
  </Pressable>;
}

export function ForceDirectionChallenge({ screen, saved, onDraft, onNext }: { screen: ChallengeScreen; saved?: string; onDraft: (value: string) => void; onNext: () => void }) {
  const { palette:p } = useTheme();
  const [state,setState] = useState(() => parseDirectionDraft(saved));
  const [invalid,setInvalid] = useState(false);
  const [mathOpen,setMathOpen] = useState(false);
  const {stage,trial,pullHint,option,prediction,entries}=state;
  const time=clock[trial]!;
  const fm=forceState(demonstration,stage==='observe'?time:0);
  const outcome = inspectTransfer(entries);
  const right=stage==='check' && outcome.kind==='success';
  const model=stage==='solution';
  const transfer=stage==='transfer'||stage==='check'||model;
  const result=right||model;
  const issue = !result&&(stage==='check'||invalid)&&outcome.kind!=='success'?outcome:undefined;
  const canShowMath=stage==='predict'||stage==='observe'||right;
  function set(s:DirectionDraft) { setState(s);onDraft(JSON.stringify({v:1,...s})); }
  function update(partial:Partial<DirectionDraft>) {set({...state,...partial});}
  function stepIn(partial:Partial<DirectionDraft>) {setMathOpen(false);update(partial);}
  const action = stage==='force' ? 'Check resultant' : stage==='predict' ? `See ${clock[0]} s`
    : stage==='observe' ? trial===clock.length-1 ? 'Try another cart' : `See ${clock[trial+1]} s`
    : result ? 'Finish challenge' : 'Check my result';
  const missing = fields.some(([key])=>!entries[key].trim());
  const pressAction = () => {
    if(stage==='force') {
      if(option===fm.net) stepIn({stage:'predict',option:undefined});
      else update({pullHint:true});
    } else if(stage==='predict') {
      stepIn({stage:'observe',trial:0});
    } else if(stage==='observe') {
      if(trial===clock.length-1)stepIn({stage:'transfer'});
      else stepIn({trial:trial+1});
    } else if(result) onNext();
    else if(outcome.kind==='incomplete') setInvalid(true);
    else {setInvalid(false);stepIn({stage:'check'});}
  };

  function enter(id: Field, value: string) {
    setInvalid(false);
    update({ stage: 'transfer', entries: { ...entries, [id]: value.slice(0, directionEntryLimit) } });
  }
  const cue = stage === 'force' && pullHint && option !== fm.net;
  // A snapshot starts at the diagram. A correction or newly opened working
  // should take the learner straight to the evidence, even on a short phone.
  const scene = result ? 'answer' : transfer ? 'entry' : stage + trial;
  const follow = mathOpen ? 1 : cue ? 2 : issue ? 3 : undefined;
  return <Frame key={scene} follow={follow} startAtEnd={!!issue || cue}
    scrollToTop={mathOpen ? undefined : 0} footer={<View style={styles.actions}>
      {!result && <DetailLink label="Skip" name="Skip optional challenge" onPress={onNext}/>}
      <View style={styles.primary}>
        <MainButton label={action}
          disabled={stage==='force'?option===undefined:stage==='predict'?!prediction:transfer&&!result&&missing} onPress={pressAction} />
      </View>
    </View>}>
    <CartSheet cart={transfer?independent:demonstration} showTrack={stage==='predict'||stage==='observe'} time={stage==='observe'?time:0}/>
    {stage==='force' && <>
      <View style={styles.copy}>
        <Prompt>Right is positive. What’s the resultant?</Prompt>
        <Body style={{color:p.muted}}>Smooth rail. Both cable pulls stay fixed.</Body>
      </View>
      <View style={styles.buttons}>
        {forceOptions.map(n=><ToolButton key={n} label={`${signed(n,0)} N`} selected={option===n} onPress={()=>update({option:n, pullHint:false})}/>)}
      </View>
      {cue && <Body key="cue" accessibilityLiveRegion="polite" style={styles.hint}>
        {option === -fm.net
          ? 'The larger pull points left. Which sign represents left?'
          : 'The cables pull in opposite directions. Subtract their sizes.'}
      </Body>}
    </>}
    {stage==='predict' && <>
      <View style={styles.copy}>
        <Prompt>{`At ${clock[0]} s, which way is it moving?`}</Prompt>
        <Body>{`Resultant: ${signedText(fm.net)} N. The cart starts out moving right.`}</Body>
      </View>
      <View style={styles.buttons}>
        {predictionOptions.map(([value,label])=><ToolButton key={value} label={label} selected={prediction===value} onPress={()=>update({prediction:value})}/>)}
      </View>
    </>}
    {stage==='observe' && <View style={styles.copy} accessibilityLiveRegion="polite">
      <Title>{trial===0?'Still moving right':trial===1?'Stopped for an instant':'Now moving left'}</Title>
      <Body>{trial===0
        ? prediction === 'east' ? 'You chose right. The resultant slows the cart.'
        : prediction === 'west' ? 'You chose left. It slows down before it reverses.'
        : 'You chose stopped. It still has a positive velocity.'
        : trial===1?'The forces are unchanged, so it still accelerates left.'
        : 'The same resultant now speeds it up to the left.'}</Body>
    </View>}
    {transfer && !result && <>
      <View style={styles.copy}>
        <Title>New cart</Title>
        <Body>{`Smooth rail and steady pulls. Starts at −${Math.abs(independent.initialVelocity)} m/s.`}</Body>
      </View>
      <View style={styles.fields}>{fields.map(([id,label,unit])=><View key={id} style={styles.field}>
        <Text style={[styles.label,{color:p.ink}]}>{label}</Text>
        <View style={[styles.entry,{backgroundColor:p.paper,borderColor:issue?.field===id?p.bad:p.lineStrong}]}>
          {id !== 'turn' && <Pressable accessibilityRole="button"
            accessibilityLabel={id === 'a' ? 'Change acceleration sign' : 'Change velocity sign'}
            accessibilityHint="Add or remove the minus sign." onPress={() => enter(id, toggleSign(entries[id]))}
            style={({ pressed }) => [styles.sign, { backgroundColor: pressed ? p.selectBg : p.pillBg }]}>
            <Text style={[styles.symbol, { color: p.ink }]}>±</Text>
          </Pressable>}
          <TextInput value={entries[id]} maxLength={directionEntryLimit} autoCorrect={false} autoComplete="off" autoCapitalize="none"
            inputMode="decimal" returnKeyType="done" aria-invalid={issue?.field===id}
            accessibilityLabel={`${label} in ${unit}`} onChangeText={value=>enter(id,value)}
            style={[styles.input,{color:p.ink}]}/>
          <Text aria-hidden style={[styles.unit,{color:p.muted}]}>{unit}</Text>
        </View>
      </View>)}</View>
      {issue && <View key="correction" style={styles.copy}>
        <Body style={[styles.hint, {color:p.badText}]} accessibilityLiveRegion="polite">{issue.text}</Body>
        {stage==='check' && <DetailLink label="Show the worked answer" onPress={()=>stepIn({stage:'solution'})}/>}
      </View>}
    </>}
    {result && <View style={styles.copy}>
      <Title>{model?'Worked answer':'Still left at 2 s'}</Title>
      <Body>{model?screen.solution:'Its acceleration points right. It turns at 2.5 s.'}</Body>
    </View>}
    {canShowMath && mathOpen && (right
      ? <Body key="working" accessibilityLiveRegion="polite">{screen.solution}</Body>
      : <>
        <View key="working" style={styles.copy}>
          <Body accessibilityLiveRegion="polite">Weight and normal force balance. Right is positive.</Body>
          <MathDisplay compact
            expression={[[variable('ΣF'), `= ${demonstration.east} N − ${demonstration.west} N`], [`= ${signedText(fm.net)} N`]]}
            spoken={`Resultant force equals ${demonstration.east} newtons minus ${demonstration.west} newtons, equals ${spokenSigned(fm.net)} newtons.`}/>
        </View>
        <MathDisplay compact
          expression={[[variable('a'), '=', fraction(`${signedText(fm.net)} N`, `${demonstration.mass} kg`)], [`= ${signedText(fm.a)} m/s²`]]}
          spoken={`Acceleration equals ${spokenSigned(fm.net)} newtons divided by ${demonstration.mass} kilograms, equals ${spokenSigned(fm.a)} metres per second squared.`}/>
        {stage==='observe' && <Body>{`v = +${demonstration.initialVelocity} − ${Math.abs(fm.a)} × ${time} = ${signedText(fm.v)} m/s. Position: ${numberText(fm.x)} m right of the start.`}</Body>}
      </>)}
    {canShowMath && <View key="links" style={styles.links}>
      <DetailLink label={mathOpen?'Hide the calculation':'Show the calculation'} expanded={mathOpen} onPress={()=>setMathOpen(!mathOpen)}/>
      {stage==='observe'&&trial>0&&<DetailLink label="Earlier snapshot" onPress={()=>stepIn({trial:trial-1})}/>}
    </View>}
    {result && <Body style={[styles.hint,{color:p.muted}]}>Optional. Your lesson mark is unchanged.</Body>}
  </Frame>;
}

const styles=StyleSheet.create({
  paper:{borderWidth:1,borderRadius:radius.m,paddingHorizontal:7,paddingVertical:5},
  copy:{gap:4},buttons:{flexDirection:'row',flexWrap:'wrap',gap:7},
  actions:{flexDirection:'row',alignItems:'center',gap:12,flexWrap:'wrap'},
  primary:{flex:1,minWidth:130},
  sign:{minWidth:touch,minHeight:touch,alignItems:'center',justifyContent:'center',borderRadius:radius.s},
  symbol:{fontFamily:font.bodySemi,fontSize:21,lineHeight:26},
  fields:{gap:8},field:{gap:3},label:{fontFamily:font.bodySemi,fontSize:15,lineHeight:20},
  entry:{minHeight:touch,flexDirection:'row',alignItems:'center',borderWidth:1,borderRadius:radius.m},
  input:{flex:1,minWidth:48,minHeight:touch,paddingHorizontal:12,fontFamily:font.mono,fontSize:18},
  unit:{fontFamily:font.bodyMedium,fontSize:15,lineHeight:21,paddingRight:12},
  hint:{fontSize:15,lineHeight:21},
  links:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',columnGap:20},
  link:{maxWidth:'100%',flexShrink:1,minWidth:touch,minHeight:touch,justifyContent:'center'},
  linkText:{flexShrink:1,fontFamily:font.bodyMedium,fontSize:14,lineHeight:20,textDecorationLine:'underline'},
});
