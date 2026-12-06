import { useEffect, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import type { Experiment, LabScreen } from '@/content/types';
import { cycleRide, rounded } from '@/physics/motion-lab';
import { flightTime } from '@/physics/projectile';
import { readDropLabDraft } from '@/session/drop-lab-draft';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { MainButton } from '@/ui/parts';
import { useReducedMotionPref } from '@/ui/motion';
import { Slider } from '@/ui/Slider';
import { Body, Instruction, Title } from '../text';
import { Frame } from '../Frame';
import { CycleStage } from './CycleStage';
import { Diagram } from './Diagrams';
import { DropLab } from './DropLab';
import { ToolButton } from './Controls';
import { VelocityLab } from './VelocityLab';

const configs: Partial<Record<Experiment,{label:string;unit:string;min:number;max:number;step:number;start:number}>>={
  cycle:{label:'Twin speed',unit:'m/s',min:1,max:7,step:.5,start:3},
  cyclePractice:{label:'Twin speed',unit:'m/s',min:1,max:8,step:.5,start:3},
  frame:{label:'Walking speed towards the tail',unit:'m/s',min:0,max:5,step:1,start:1},
  map:{label:'Northward leg',unit:'m',min:0,max:9,step:1,start:4},
  components:{label:'Angle above east',unit:'°',min:0,max:90,step:5,start:30},
  flight:{label:'Drop to landing surface',unit:'m',min:0,max:4,step:1,start:0},
};
type LabProps = { screen: LabScreen; onNext: () => void; saved?: string; onDraft?: (draft: string) => void; onFastCheck?: () => void; compactAreasOnArrival?: boolean };

export function LabView({ screen, onNext, saved, onDraft, onFastCheck, compactAreasOnArrival }: LabProps) {
  const { experiment } = screen;
  if (experiment === 'velocityJourney' || experiment === 'velocitySlope' || experiment === 'velocityGlide' || experiment === 'velocitySketch') {
    return <VelocityLab experiment={experiment} screen={screen} onNext={onNext} onFastCheck={onFastCheck} compactAreasOnArrival={compactAreasOnArrival} />;
  }
  if (experiment === 'drop') return <DropLabScreen screen={screen} onNext={onNext} saved={saved} onDraft={onDraft} />;
  return <GeneralLab screen={screen} experiment={experiment} onNext={onNext} />;
}

function DropLabScreen({ screen, onNext, saved, onDraft }: LabProps) {
  const [plotStarted, setPlotStarted] = useState(() => readDropLabDraft(saved).plotHeight !== undefined);
  const [measured, setMeasured] = useState(() => readDropLabDraft(saved).result !== undefined);
  const [plotChanges, setPlotChanges] = useState(0);
  return (
    <Frame scrollToTop={plotChanges || undefined} footer={<MainButton label="Continue" disabled={!measured} onPress={onNext} />}>
      <Title>{screen.title}</Title>
      {!plotStarted && <Body>{screen.body}</Body>}
      <DropLab saved={saved} onDraft={onDraft} onMeasured={() => setMeasured(true)} onPlot={() => { setPlotStarted(true); setPlotChanges(n => n + 1); }} />
    </Frame>
  );
}

function GeneralLab({screen,experiment:e,onNext}:{screen:LabScreen;experiment:Exclude<Experiment, 'drop' | 'velocityJourney' | 'velocitySlope' | 'velocityGlide' | 'velocitySketch'>;onNext:()=>void}){
  const cycle=e==='cycle'||e==='cyclePractice'||e==='cycleSwitch';
  const cfg=(e==='flight'&&screen.id==='level')?undefined:configs[e];
  const [value,setValue]=useState(cfg?.start??(e==='cycleSwitch'?4:0));
  const [alt,setAlt]=useState(false),[time,setTime]=useState(0),[playing,setPlaying]=useState(false);
  const [piece,setPiece]=useState<string|null>(null);
  const [matched,setMatched]=useState(false);
  const reduced=useReducedMotionPref(),{palette:p}=useTheme();
  const ride=cycleRide(e==='cycleSwitch'&&alt,2,e==='cyclePractice'?8:6,e==='cyclePractice'?30:24);
  const end=cycle?Math.max(ride.total,ride.length/value):e==='route'?10:e==='frame'?4:e==='throw'?2:
    e==='bench'?flightTime({u:4,angle:0,h:2}):e==='flight'?flightTime({u:12,angle:60,h:value}):4;
  const hasTime=!['components','map'].includes(e);
  const rate=e==='bench'||e==='throw'||e==='flight'?.45:1;
  useEffect(()=>{
    if(!playing)return;
    let last=Date.now();
    const id=setInterval(()=>{
      const now=Date.now(),dt=Math.min(.12,(now-last)/1000);last=now;
      setTime(t=>Math.min(end,t+rate*dt));
    },40);
    const sub=AppState.addEventListener('change',s=>{if(s!=='active')setPlaying(false);});
    return ()=>{clearInterval(id);sub.remove();};
  },[playing,end,rate]);
  useEffect(()=>{
    if(time>=end && playing)setPlaying(false);
    if(cycle && Math.abs(time-end)<.001 && Math.abs(value-ride.mean)<.001)setMatched(true);
  },[time,end,playing,cycle,value,ride.mean]);
  const reset=()=>{setPlaying(false);setTime(0);};
  const change=(v:number)=>{setValue(v);reset();};
  const switchMode=(b:boolean)=>{setAlt(b);reset();};
  const options=e==='cycleSwitch'?['Equal time','Equal distance']:e==='frame'?['Platform','Carriage']:e==='components'?['From east','From north']:null;
  const fmt=(n:number,u:string)=>u==='°'?rounded(n,1)+'°':rounded(n,2)+' '+u;
  const required=e==='cyclePractice'&&!matched;
  const stepTime=()=>{setPlaying(false);setTime(t=>t>=end?0:Math.min(end,t+end/8));};
  return <Frame footer={<MainButton label="Continue" disabled={required} onPress={onNext}/>}>
    <Title>{screen.title}</Title>
    <Body>{screen.body}</Body>
    <View style={{gap:10}}>
      <View style={{aspectRatio:350/248,width:'100%'}}>{cycle?<CycleStage ride={ride} twin={value} time={time}/>:<Diagram experiment={e} t={time} value={value} alternate={alt}/>}</View>
      {options&&<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{options.map((name,i)=><ToolButton key={name} label={name} selected={alt===!!i} onPress={()=>switchMode(!!i)}/>)}</View>}
      {hasTime&&<View style={{flexDirection:'row',alignItems:'center',gap:7,flexWrap:'wrap'}}>
        <ToolButton label={reduced?(time>=end?'Reset':'Next frame'):playing?'Pause':time>=end?'Replay':'Play'} selected onPress={()=>{if(reduced)return stepTime();if(time>=end)setTime(0);setPlaying(!playing);}}/>
        {!reduced&&<ToolButton label="Step" onPress={stepTime}/>}
        <Text style={{fontFamily:font.mono,fontSize:13,color:p.muted}}>{fmt(time,'s')}</Text>
      </View>}
      {(cfg||(!cycle&&hasTime))&&<View>
        <Slider label={cfg?.label??'Film time'} value={cfg?value:time} min={cfg?.min??0} max={cfg?.max??end} step={cfg?.step??.05} tick={cfg?.step??Math.max(.25,end/4)}
          format={n=>fmt(n,cfg?.unit??'s')} onChange={n=>{if(cfg)change(n);else{setPlaying(false);setTime(Math.min(n,end));}}}/>
        {cfg&&<View style={{flexDirection:'row',alignItems:'center',gap:8}}>
          <ToolButton label="−" disabled={value<=cfg.min} onPress={()=>change(Math.max(cfg.min,value-cfg.step))}/>
          <Text style={{flex:1,textAlign:'center',color:p.ink,fontFamily:font.bodyMedium}}>{fmt(value,cfg.unit)}</Text>
          <ToolButton label="+" disabled={value>=cfg.max} onPress={()=>change(Math.min(cfg.max,value+cfg.step))}/>
        </View>}
      </View>}
      {cycle&&time>=end-.001&&<Text accessibilityLiveRegion="polite" style={{fontFamily:font.bodyMedium,color:p.ink}}>
        {Math.abs(value-ride.mean)<.001?'Together at the line. Average speed = '+ride.mean+' m/s.':value>ride.mean?'The steady twin finishes first.':'The changing rider finishes first.'}
      </Text>}
    </View>
    {e==='equations'&&<View style={{gap:8}}>
      <Body>The rectangle contributes ut. Which piece completes the displacement?</Body>
      <View style={{flexDirection:'row',gap:8}}>{['½at²','at','at²'].map(term=><ToolButton key={term} label={term} selected={term===piece} onPress={()=>setPiece(term)}/>)}</View>
      {piece&&<Instruction>{piece==='½at²'?'Δx = ut + ½at². The triangle has base t and height at.':piece==='at'?'That is the height. How do you find the triangle’s area?':'That fills the whole rectangle above ut. The sloping line cuts it in half.'}</Instruction>}
    </View>}
    <Instruction>{screen.action}</Instruction>
  </Frame>;
}
