import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { CASEBOOK, readInstrument, type CaseId, type Setting } from './cases';

const face = { paper:'#111E2C', rule:'#546778', tick:'#B4C7D6', ink:'#EDF4FA', cyan:'#83E2CE', blue:'#A5C3FF' };
const x = (n:number) => 27 + n * 19.5;
type LabelProps = {x:number;y:number;label:string;anchor?:'middle'|'end'|'start';color?:string;size?:number};
function Legend({x,y,label,anchor='start',color=face.tick,size=15}:LabelProps) {
  return <SvgText x={x} y={y} fill={color} fontFamily={font.mono} fontSize={size} textAnchor={anchor}>{label}</SvgText>;
}
function Cart({x:cx,y}: {x:number;y:number}) {
  return <G><Path d={`M${cx-10},${y}v-7l5-4h9l5,4v7Z`} fill={face.cyan}/>
    <Circle cx={cx-5} cy={y+2} r={3} fill={face.tick}/><Circle cx={cx+5} cy={y+2} r={3} fill={face.tick}/></G>;
}
/** Static frames have an identical position and reading in reduced-motion and normal modes.
 * Selecting a different observable changes the geometry, not only its caption. */
export function FieldPlate({id, setting=0, lens=0, preview=false, small=false}:
  {id:CaseId;setting?:Setting;lens?:Setting;preview?:boolean;small?:boolean}) {
  const clocks=id==='two-clocks', read=readInstrument(id,setting), end=x(read.mark), y=86;
  const [out,stop,back]=read.segments;
  const elapsed=clocks ? out+stop+back : 0;
  const sweep=clocks ? x(elapsed) : end;
  const label=preview ? clocks?'A 24 metre track, with a gate halfway along it.':'The cart starts at zero and comes back to a finish two metres east.'
    : clocks ? (lens===0?'Whole-trip clock':'Moving-time clock')+'. '+read.description
    : (lens===0?'Trace both legs. ':'Trace start to finish. ')+read.description;
  return <View style={[s.plate,small && s.smallPlate]} accessible accessibilityRole="image" accessibilityLabel={label} testID="field-plate">
    <Svg width="100%" height="100%" viewBox="0 0 292 130" aria-hidden>
      {clocks && preview ? <>
        <Line x1={x(0)} x2={x(12)} y1={66} y2={66} stroke={face.rule} strokeWidth={4}/>
        {Array.from({length:13},(_,i)=><Line key={i} x1={x(i)} x2={x(i)} y1={75} y2={i%3===0?84:79} stroke={face.tick}/>)}
        <Rect x={x(6)-3} y={39} width={6} height={27} fill={face.blue}/><Cart x={x(2.4)} y={62}/>
        <Legend x={x(0)} y={103} label="0 m"/><Legend x={x(6)} y={24} label="Gate" anchor="middle"/>
        <Legend x={x(12)} y={103} label="24 m" anchor="end"/>
      </> : clocks ? <>
        {[[0,86],[12,58],[24,30]].map(([m,row])=><G key={m}>
          <Legend x={22} y={row+4} label={String(m)} anchor="end" size={13}/>
          <Line x1={x(0)} x2={x(12)} y1={row} y2={row} stroke={face.rule} strokeWidth={0.75} opacity={.55}/>
        </G>)}
        {[0,4,8,12].map(t=><G key={t}><Line x1={x(t)} x2={x(t)} y1={23} y2={101} stroke={face.rule} strokeDasharray="2 5"/>
          <Legend x={x(t)} y={120} anchor="middle" label={t+' s'}/></G>)}
        <Path d={`M${x(0)} ${y} L${x(out)} 58 L${x(out+stop)} 58 L${sweep} 30`} fill="none" stroke={face.blue} strokeWidth={4} strokeLinejoin="round"/>
        <Circle cx={sweep} cy={30} r={5} fill={face.ink}/>
        {stop>0 && <Line x1={x(out)} x2={x(out+stop)} y1={58} y2={58} stroke={face.tick} strokeWidth={5} strokeDasharray="4 3"/>}
        <Line x1={x(0)} x2={sweep} y1={97} y2={97} stroke={face.rule} strokeWidth={6} strokeLinecap="round"/>
        { (lens===0?[[0,elapsed]]:[[0,out],[out+stop,elapsed]]).map(([a,b],i)=><Line key={i} x1={x(a)} x2={x(b)} y1={97} y2={97} stroke={face.cyan} strokeWidth={6} strokeLinecap="round"/>)}
        <Legend x={x(0)} y={19} label="Position (m)" color={face.ink}/>
      </> : <>
        {[0,2,4,6,8,10,12].map(t=><G key={t}><Line x1={x(t)} x2={x(t)} y1={83} y2={92} stroke={face.rule}/>
          {([0,2,8,12].includes(t)) && <Legend x={x(t)} y={112} anchor="middle" label={String(t)}/>}</G>)}
        <Legend x={x(12)} y={18} anchor="end" label="Position (m) · east →" color={face.ink}/>
        <Line x1={x(0)} x2={x(12)} y1={83} y2={83} stroke={face.rule} strokeWidth={2}/>
        <Path d={`M${x(0)} 67 V42 H${end-5} Q${end} 42 ${end} 47 V58 Q${end} 63 ${end-5} 63 H${x(2)}`} fill="none"
          stroke={lens===0?face.blue:face.rule} strokeWidth={4} strokeLinejoin="round"/>
        <Path d={`M${x(2)+7} 58 L${x(2)} 63 l7 5`} fill="none" stroke={lens===0?face.blue:face.rule} strokeWidth={3}/>
        <Circle cx={x(0)} cy={80} r={4} fill={face.ink}/><Circle cx={x(2)} cy={80} r={4} fill={face.cyan}/>
        {!preview && lens===1 && <Path d={`M${x(0)} 77 H${x(2)-1} m-6 -5 l7 5 -7 5`} fill="none" stroke={face.cyan} strokeWidth={4}/>}
      </>}
    </Svg>
  </View>;
}

export function Tabs({values,value,onPick,label,disabled=false}: {values:readonly [string,string];value:Setting;onPick:(v:Setting)=>void;label:string;disabled?:boolean}) {
  const {palette:p}=useTheme();
  return <View style={[s.tabs,{backgroundColor:p.paper}]} accessibilityLabel={label}>
    {values.map((name,i)=><Pressable key={name} accessibilityRole="button" disabled={disabled} accessibilityLabel={name}
      accessibilityState={{selected:i===value,disabled}} aria-pressed={i===value} onPress={()=>{feedback.pick();onPick(i as Setting);}}
      style={({pressed})=>[s.tab,{opacity:pressed?.78:1, backgroundColor:i===value?p.primary:'transparent'}]}>
      <Text style={[s.tabText,{color:i===value?p.onPrimary:p.muted}]}>{name}</Text></Pressable>)}
  </View>;
}
export function Scope({id,setting,onSet,lens,onLens,disabled=false,compact=false}: {compact?:boolean;id:CaseId;setting:Setting;onSet:(s:Setting)=>void;lens:Setting;onLens:(s:Setting)=>void;disabled?:boolean}) {
  const {palette:p,dark}=useTheme();
  const c=CASEBOOK[id], clocks=id==='two-clocks', read=readInstrument(id,setting);
  const metric = read.metrics[clocks?lens:lens+1];
  return <View testID="field-instrument" style={[s.scope,compact&&{gap:4}]}>
    <View style={s.meter}><Text style={[s.metricLabel,{color:p.muted}]}>{metric.label}</Text>
      <Text style={[s.metricValue,{color:motionTrace[dark?'dark':'light'].teal.edge}]} accessibilityLiveRegion="polite">{metric.value}</Text></View>
    <FieldPlate id={id} setting={setting} lens={lens} small={compact}/>
    <Tabs values={clocks?['Whole trip','Moving time']:['Distance','Displacement']} value={lens} onPick={onLens} label="Select a measurement" disabled={disabled}/>
    <Text style={[s.control,{color:p.ink}]}>{c.instrument.control}</Text>
    <Tabs values={c.instrument.settings} value={setting} onPick={onSet} label={c.instrument.control} disabled={disabled}/>
  </View>;
}
const s=StyleSheet.create({
  plate:{width:'100%',height:156,backgroundColor:face.paper,borderRadius:14,overflow:'hidden'},
  smallPlate:{height:110}, scope:{gap:8},meter:{flexDirection:'row',alignItems:'baseline',justifyContent:'space-between',gap:6},
  metricLabel:{fontFamily:font.bodySemi,fontSize:17,lineHeight:24},metricValue:{fontFamily:font.display,fontSize:29,lineHeight:36},
  control:{fontFamily:font.bodySemi,fontSize:16,lineHeight:22,marginTop:4},tabs:{flexDirection:'row',borderRadius:13,gap:3,padding:2},
  tab:{flex:1,minHeight:44,borderRadius:11,justifyContent:'center',alignItems:'center',paddingHorizontal:4,paddingVertical:4},
  tabText:{fontFamily:font.bodySemi,fontSize:16,lineHeight:20,textAlign:'center'},
});
