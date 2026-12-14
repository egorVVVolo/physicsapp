import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { keepUnitsIn } from '@/content/units';
import { alternateReading, halfSpeedShelf, northRoute, readingInterval, standingPassenger, type ReadingFigure, type ReadingPair } from '@/content/motion/phone-reading';
import { frameInterval } from '@/physics/relative-motion';
import { sampleShelf, shelfExperiment } from '@/physics/projectile-lesson';
import { routeExample } from '@/physics/vector-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { feedback } from '@/ui/feedback';
import { uiIcon } from '@/art/uiIcons';
import { Art } from '@/ui/Art';
import { Frame } from '../Frame';
import { MathDisplay } from '../MathDisplay';
import { Body, Title } from '../text';
import { ToolButton } from './Controls';

type Pt = { x: number; y: number };

function arrow(start: Pt, end: Pt, head = 6) {
  const angle = Math.atan2(end.y - start.y, end.x - start.x);
  const a = angle + Math.PI * .83, b = angle - Math.PI * .83;
  return `M${start.x} ${start.y} L${end.x} ${end.y} M${end.x + head*Math.cos(a)} ${end.y + head*Math.sin(a)} L${end.x} ${end.y} L${end.x + head*Math.cos(b)} ${end.y + head*Math.sin(b)}`;
}

function Label({ x, y, text, anchor = 'start', color }: {
  x: number; y: number; text: string; anchor?: 'start'|'middle'|'end'; color?: string;
}) {
  const { palette: p } = useTheme();
  return <SvgText x={x} y={y} textAnchor={anchor} fill={color ?? p.ink} fontFamily={font.bodySemi} fontSize={16}>{text}</SvgText>;
}

function CameraDrawing({ mode, standing }: { mode: 'platform' | 'carriage'; standing: boolean }) {
  const { dark, palette: p } = useTheme();
  const colors = motionTrace[dark ? 'dark' : 'light'];
  const sample = frameInterval(mode, readingInterval, standing ? standingPassenger : undefined);
  const x = (n: number) => 22 + n * 30;
  return <>
    {['passenger','lamp'].map((subject, i) => {
      const reading = subject === 'passenger' ? sample.passenger : sample.lamp;
      const y = 44 + i*58, start = x(reading.start), end = x(reading.end);
      const c = i === 0 ? colors.blue.edge : colors.teal.edge;
      const lineEnd = reading.change ? end - Math.sign(reading.change)*8 : end;
      return <RulerRow key={subject} label={i ? 'Platform lamp' : 'Passenger'} y={y} start={start} end={end}
        lineEnd={lineEnd} color={c} quiet={p.paperLine} paper={p.paper}/>;
    })}
    <Path d={arrow({x:18,y:133},{x:273,y:133})} stroke={p.muted} fill="none" strokeWidth={1.6} />
    {[0,2,4,6,8].map(t => <Line key={t} x1={x(t)} x2={x(t)} y1={129} y2={137} stroke={p.muted}/>)}
    {[0,2,4,6,8].map(t => <Label key={t} x={x(t)} y={155} anchor="middle" text={t === 8 ? '8 m' : '' + t}/>)}
  </>;
}

function RulerRow({ label, y, start, end, lineEnd, color, quiet, paper }: {
  label:string; y:number; start:number; end:number; lineEnd:number; color:string; quiet:string; paper:string;
}) {
  return <>
    <Label x={18} y={y - 15} text={label}/>
    <Line x1={22} y1={y} x2={262} y2={y} stroke={quiet} strokeWidth={1.5} />
    {start !== end && <Path d={arrow({x:start, y},{x:lineEnd, y},6)} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"/>}
    <Circle cx={start} cy={y} r={7} fill={paper} stroke={color} strokeWidth={2}/>
    <Circle cx={end} cy={y} r={start === end ? 3.5 : 5} fill={color}/>
  </>;
}

function VectorDrawing({ result, north }: { result: boolean; north: boolean }) {
  const { dark, palette:p } = useTheme(), c = motionTrace[dark ? 'dark' : 'light'];
  // Equal x and y scale is essential: the learner measures LENGTH and ANGLE here.
  const scale = 37, x = (east:number) => 35 + east * scale, y = (north:number) => 134 - north * scale;
  const route = north ? northRoute : routeExample;
  const start = {x:x(0),y:y(0)}, join = {x:x(route.join.east),y:y(route.join.north)}, end = {x:x(route.end.east),y:y(route.end.north)};
  const heading = route.headingDegrees! * Math.PI / 180;
  const bendArc = `M${join.x + 27} ${join.y} A27 27 0 0 0 ${join.x+27*Math.cos(Math.PI/3)} ${join.y-27*Math.sin(Math.PI/3)}`;
  const resultArc = `M${start.x+46} ${start.y} A46 46 0 0 0 ${start.x+46*Math.cos(heading)} ${start.y-46*Math.sin(heading)}`;
  return <>
    {[0,1,2,3,4,5,6].map(n => <Line key={n} x1={x(n)} x2={x(n)} y1={y(3)} y2={y(0)} stroke={p.paperLine} strokeDasharray="2 5"/>)}
    {[0,1,2,3].map(n => <Line key={n} x1={x(0)} x2={x(6)} y1={y(n)} y2={y(n)} stroke={p.paperLine} strokeDasharray="2 5"/>)}
    <Path d={arrow(start,join,9)} fill="none" stroke={result ? p.muted : c.blue.edge} strokeWidth={3} strokeLinejoin="round"/>
    <Path d={arrow(join,end,9)} fill="none" stroke={result ? p.muted : c.teal.edge} strokeWidth={3} strokeLinejoin="round"/>
    {result ? <>
      <Path d={arrow(start,end,10)} fill="none" stroke={c.blue.edge} strokeWidth={3.5} strokeLinejoin="round"/>
      <Path d={resultArc} fill="none" stroke={c.blue.edge} strokeWidth={2}/>
      {north && <Path d={`M${join.x - 12} ${join.y}v-12h12`} stroke={p.muted} strokeWidth={2} fill="none"/>}
      <Label x={north ? 86 : 118} y={70} anchor="middle" text={route.magnitude.toFixed(1)+' m'} color={c.blue.edge}/>
      <Label x={85} y={129} text={Math.round(route.headingDegrees!)+'°'}/>
      <Label x={28} y={155} text="Start"/>
    </> : <>
      <Line x1={join.x} y1={join.y} x2={x(6)+5} y2={join.y} stroke={p.muted} strokeWidth={1.5} strokeDasharray="4 4"/>
      <Path d={bendArc} fill="none" stroke={c.teal.edge} strokeWidth={2}/>
      <Label x={105} y={154} anchor="middle" text="4 m east" color={c.blue.edge}/>
      <Label x={end.x-11} y={end.y-7} anchor="end" text="3 m" color={c.teal.edge}/>
      <Label x={join.x+33} y={join.y-7} text="60°"/>
    </>}
    <Circle cx={start.x} cy={start.y} r={3.5} fill={p.ink}/>
  </>;
}

function ShelfDrawing({ range, slower }: { range: boolean; slower: boolean }) {
  const { dark, palette:p } = useTheme(), c = motionTrace[dark ? 'dark' : 'light'];
  const shelf = slower ? halfSpeedShelf : shelfExperiment, left=46, top=20, scale=64, floor=top+shelf.height*scale;
  const stamps = [0,.25,.5,.75,1].map(f => sampleShelf(f*shelf.landingTime));
  const x = (n: number) => left + n * scale, y = (n: number) => top - n * scale;
  const path = (speed: number) => Array.from({length:25},(_,i)=>sampleShelf(i*shelf.landingTime/24).launched)
    .map((s,i)=>`${i?'L':'M'}${x(speed * s.time)} ${y(s.y)}`).join(' ');
  return <>
    <Path d={`M13 ${top + 1}H${left} M18 ${top + 2}V${floor} M12 ${floor}H272`} fill="none" stroke={p.draw} strokeWidth={2}/>
    {slower && <Path d={path(shelfExperiment.horizontalSpeed)} fill="none" stroke={p.muted} strokeDasharray="4 5" strokeWidth={1.7}/>}
    <Path d={path(shelf.horizontalSpeed)} fill="none" stroke={c.blue.edge} strokeWidth={2}/>
    <Line x1={left} x2={left} y1={top} y2={floor} stroke={c.teal.edge} strokeWidth={2} strokeDasharray="4 4"/>

    {stamps.map(({launched, dropped}, i) => {
      const px = x(shelf.horizontalSpeed * launched.time);
      return <G key={i}>
        {!range && i > 0 && <Line x1={left} x2={px} y1={y(dropped.y)} y2={y(launched.y)} stroke={p.muted} strokeDasharray="3 4"/>}
        {range && i > 0 && <Line x1={px} x2={px} y1={y(launched.y)} y2={floor} stroke={p.muted} strokeDasharray="3 4"/>}
        <Circle cx={left} cy={y(dropped.y)} r={4} fill={p.paper} stroke={c.teal.edge} strokeWidth={2}/>
        <Circle cx={px} cy={y(launched.y)} r={3.5} fill={c.blue.edge}/>
      </G>;
    })}
    {range ? <>
      <Path d={`M${left} ${floor+6}v6 M${x(shelf.range)} ${floor+6}v6 M${left} ${floor+9}H${x(shelf.range)}`} fill="none" stroke={c.blue.edge} strokeWidth={1.8}/>
      <Label x={x(shelf.range)+12} y={floor+20} text={shelf.range.toFixed(1)+' m'}/>
    </> : <>
      <Path d={`M251 ${top}v${floor-top} M247 ${top}h8 M247 ${floor}h8`} fill="none" stroke={p.muted} strokeWidth={1.8}/>
      <Label x={241} y={83} anchor="end" text={shelf.height+' m'}/>
    </>}
  </>;
}

export function MotionReadingPages({pages,onNext}:{pages:ReadingPair;onNext:()=>void}) {
  const [index, setIndex] = useState<0|1>(0);
  const [changed, setChanged] = useState(false);
  const alternate = alternateReading(pages[index].figure);
  const page = changed && alternate ? alternate.page : pages[index];
  const {palette:p} = useTheme();
  const nextLabel = pages[0].figure === 'platform' ? 'Switch camera' : pages[0].figure === 'legs' ? 'Draw the resultant' : 'Find the range';
  const diagram = (f:ReadingFigure) => f === 'platform' || f === 'carriage' ? <CameraDrawing mode={f} standing={changed}/>
    : f === 'legs' || f === 'resultant' ? <VectorDrawing result={f === 'resultant'} north={changed}/> : <ShelfDrawing range={f === 'range'} slower={changed}/>;
  return <Frame scrollToTop={changed ? 2 : index} stillContent footer={<View style={styles.actions}>
    {index === 1 && <Pressable accessibilityRole="button" accessibilityLabel="Back"
      onPress={() => { setChanged(false); setIndex(0); }}
      style={({ pressed }) => [styles.back, { borderColor: p.lineStrong, opacity: pressed ? .65 : 1 }]}>
      <Art xml={uiIcon('back')} width={22} color={p.ink} />
    </Pressable>}
    {alternate && <View style={styles.alternate}>
      <ToolButton label={changed ? 'Original' : alternate.label} onPress={() => { feedback.pick(); setChanged(!changed); }}/>
    </View>}
    <View style={styles.next}><MainButton label={index === 0 ? nextLabel : 'Continue'} onPress={()=>index === 0 ? setIndex(1) : onNext()}/></View>
  </View>}>
    <Title>{page.title}</Title>
    <View accessible accessibilityRole="image" accessibilityLabel={page.description} testID="motion-reading-figure"
      style={[styles.paper,{backgroundColor:p.paper,borderColor:p.line}]}>
      <View style={styles.drawing}><Svg width="100%" height="100%" viewBox="0 0 288 168" aria-hidden>{diagram(page.figure)}</Svg></View>
      {(page.figure === 'platform' || page.figure === 'carriage') && <Text aria-hidden style={[styles.key,{color:p.muted}]}>○ Start　● After 1 s　·　East →</Text>}
      {(page.figure === 'legs' || page.figure === 'resultant') && <Text aria-hidden style={[styles.key,{color:p.muted}]}>Grid: 1 square = 1 m</Text>}
    </View>
    <View style={styles.block} accessibilityLiveRegion="polite">
      {page.formula?.label && <Text style={{fontFamily:font.bodyMedium,fontSize:16,color:p.muted}}>{page.formula.label}</Text>}
      {page.formula && <MathDisplay expression={page.formula.expression} spoken={page.formula.spoken}/>}
      <Body>{keepUnitsIn(page.body)}</Body>
    </View>
  </Frame>;
}

const styles = StyleSheet.create({
  paper: {width:'100%', maxWidth:465, alignSelf:'center',borderRadius:radius.m,borderWidth:1},
  drawing:{width:'100%',aspectRatio:288/168},
  key:{fontFamily:font.bodyMedium,fontSize:15,paddingHorizontal:12,paddingBottom:8},
  actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
  back:{width:44,minHeight:44,borderWidth:1,borderRadius:12,alignItems:'center',justifyContent:'center'},
  next:{flexGrow:1,flexBasis:120},
  alternate:{minWidth:102},
  block:{gap:8},
});
