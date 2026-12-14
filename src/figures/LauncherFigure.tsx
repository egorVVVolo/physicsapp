// One physical test, three readings: the spring travel on the rail, force
// against travel and the work transferred. Forces drawn here are the
// external push while held; it disappears at the instant of release.
import { Platform } from 'react-native';
import { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { bandForce, energyForForce, launchSpeed, leaveTime, releaseRun, springEnergy } from '@/physics/elastic';
import { fixed, sig } from '@/physics/format';
import { compareSpringStops } from '@/physics/material-depth';
import type { LauncherFig } from '@/content/types';
import { STILL, type DrawClock } from './anim';
import { ForceArrow } from './draw';
import { stage } from './kit';
import { instrumentLabel, workSlice } from './materials-readings';
import { Ball, Bracket, Helix, LabText, Rail, useBench } from './MaterialsBench';
import { useBenchTime, type BenchClip } from './useBenchTime';

export const LAUNCHER_VB = { w: 340, h: 230 };

const PEN = { shelf: [0, 0.25], tube: [0.15, 0.6], labels: [0.55, 0.98] } as const;
const ORIGIN = 29;
const CM = 17;
const NATURAL = ORIGIN+10*CM;
const STOP = 8; // width of the plunger
const CLEAR = 46; // travel beyond loss of contact in viewBox units
const J = (E:number) => sig(E,2)+' J';

export function launcherParams(fig: LauncherFig): string {
  if (fig.view === 'curve') return fig.ask ? 'Rubber band · loading' : 'Each cell: 2 cm × 1 N = 0.02 J';
  if (fig.compareStops) return 'B twice as stiff · A fixed at 3.0 cm';
  if (fig.panel === 'pair') return 'B twice as stiff as A · same push';
  return 'k = '+sig(fig.k)+' N m⁻¹ · ball '+fixed(fig.m*1000,0)+' g';
}

type Props = BenchClip & { fig: LauncherFig; live?: number; clock?: DrawClock };
export const SLOW = 40;
const REST_S = .86;

export const launcherPlays = (fig: LauncherFig, live?: number): boolean =>
  fig.view !== 'curve' && fig.play===true && fig.speed===true && live===undefined;

export function LauncherFigure({ fig, live, clock = STILL, ...clip }: Props) {
  const plays = launcherPlays(fig,live);
  const x = live!==undefined ? live/100 : fig.x;
  const speed = launchSpeed(springEnergy(fig.k,x),fig.m);
  const duration = plays && speed>0 ? REST_S+SLOW*(leaveTime(fig.k,fig.m)+CLEAR/CM/100/speed) : 0;
  const t = useBenchTime(duration,clip);
  if (fig.view==='curve') return <Curve clock={clock} shade={!fig.ask} />;
  if (fig.compareStops && fig.k2) return <StopComparison fig={fig} k2={fig.k2} mix={(live ?? 0)/100} clock={clock} />;
  if (fig.panel==='pair' && fig.k2) return <Pair fig={fig} k2={fig.k2} x={x} clock={clock} />;

  const graph = fig.panel==='graph';
  const radius = graph ? 19 : 25;
  const cm = x*100;
  const F = fig.k*x;
  const E = springEnergy(fig.k,x);
  const since = plays ? (t-REST_S)/SLOW : 0;
  const run = releaseRun(fig.k,x,fig.m,since);
  const released = plays ? since>0 : fig.speed===true;
  const left = released && (!plays || run.left);
  const now = plays ? run.squash : released ? 0 : x;
  const v = plays ? run.v : left ? speed : 0;
  const xp = NATURAL-now*100*CM;
  const ball = plays ? NATURAL+STOP+radius+(run.moved-x)*100*CM : xp+STOP+radius+(left?CLEAR:0);
  const showEnergy = fig.rows?.includes('E') || (graph && !fig.meanPush);
  const slice = graph && !fig.meanPush && !fig.inner && !fig.ask ? workSlice(fig.k, cm) : null;
  const summary = [
    'Initial compression '+fixed(cm,1)+' cm, final applied push '+sig(F,2)+' N.',
    graph ? 'Force against compression.' : '',
    fig.meanPush ? 'Mean push '+sig(F/2,2)+' N.' : '',
    slice ? 'Total work '+slice.total+'. '+(cm<1?'From zero':'Last centimetre')+' '+slice.part+'.' :
      showEnergy ? 'Energy '+(fig.ask?'unknown':J(E))+'.' : '',
    left ? 'After release, speed '+sig(v,3)+' metres per second.' : '',
  ].join(' ').trim();
  return <G {...instrumentLabel(Platform.OS, summary)}>
    <Track xp={xp} ball={ball} force={F} y={graph?35:90} radius={radius} clock={clock} released={released} left={left} />
    {stage(clock,PEN.labels,graph ? <WorkGraph fig={fig} cm={cm} /> :
      <Meter cm={cm} F={F} E={E} showEnergy={!!showEnergy} hidden={!!fig.ask} speed={v}
        released={released} springJ={springEnergy(fig.k,now)} />)}
  </G>;
}

function Track({ xp, ball, force, y, radius:R, clock, released, left }: {
  xp: number; ball: number; force: number; y: number; radius: number; clock: DrawClock; released: boolean; left: boolean;
}) {
  const { p, steel, trace, detail } = useBench();
  const top = y-R;
  return <G>
    {stage(clock,PEN.shelf,<G>
      <Rail x={11} y={y+R} w={317} />
      <Rect x={10} y={top-3} width={20} height={2*R+4} rx={4} fill={steel.side}/>
      <Rect x={10} y={top-3} width={15} height={2*R+1} rx={4} fill={steel.face}/>
      <Path d={'M13,'+(top+1)+'v29'} stroke={steel.highlight} strokeWidth={2}/>
    </G>)}
    {stage(clock,PEN.tube,<G>
      {xp<NATURAL && <G>
        <Path d={'M'+NATURAL+','+(top-10)+'V'+(y+R)}
          stroke={detail} strokeDasharray="4 4" strokeWidth={1.6} />
        <Bracket start={xp} end={NATURAL} at={top-9} ink={trace}/>
      </G>}
      <Helix x={ORIGIN} y={y} length={xp-ORIGIN} turns={9} radius={R*.72} horizontal />
      <Rect x={xp} y={top} width={STOP} height={R*2} rx={2} fill={steel.edge} />
      <Rect x={xp+1} y={top} width={3} height={R*2-3} rx={1.5} fill={steel.highlight} />
      <Ball x={ball} y={y} r={R} />
      {!released && force>0 && <ForceArrow x1={ball+R+2+force*3.1} y1={y} x2={ball+R+2} y2={y} color={p.force} width={5.5} />}
      {left && <Path d={'M'+(ball+R+3)+','+y+'H329m-10,-9l10,9 -10,9'} fill="none"
        stroke={trace} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/>}
    </G>)}
  </G>;
}

function Meter({ cm, F, E, showEnergy, hidden, speed, released, springJ }: {
  cm: number; F: number; E: number; showEnergy: boolean; hidden: boolean; speed: number; released: boolean; springJ: number;
}) {
  const { trace, leaf, bronze, copper, guide } = useBench();
  const share = E>0 ? springJ/E : 0;
  if (released) return <G>
    <LabText x={16} y={31} text="Ball speed" quiet anchor="start"/>
    <LabText x={324} y={31} text={fixed(speed,2)+' m/s'} size={27} primary ink={trace} anchor="end"/>
    <LabText x={16} y={152} text="Spring" ink={bronze} anchor="start"/>
    <LabText x={324} y={152} text="Ball" ink={trace} anchor="end"/>
    <Rect x={16} y={165} width={308} height={17} rx={5} fill={guide}/>
    {share>0 && <Rect x={16} y={165} width={share*308} height={17} fill={copper.face}/>}
    {share<1 && <Rect x={16+share*308} y={165} width={(1-share)*308} height={17} fill={leaf.inner}/>}
    <LabText x={16} y={210} text={fixed(springJ,2)+' J'} anchor="start" primary/>
    <LabText x={324} y={210} text={fixed(E-springJ,2)+' J'} anchor="end" primary/>
  </G>;
  return <G>
    <LabText x={16} y={29} text={'Δx '+fixed(cm,1)+' cm'} primary ink={trace} anchor="start"/>
    <LabText x={326} y={29} text={sig(F,2)+' N'} anchor="end" primary/>
    <Bracket start={ORIGIN} end={NATURAL} at={149}/>
    <LabText x={114} y={174} text="Unloaded length" quiet/>
    {showEnergy && <G>
      <LabText x={20} y={213} text="Stored energy" anchor="start" />
      <LabText x={317} y={213} text={hidden?'?':J(E)} primary ink={trace} anchor="end"/>
    </G>}
  </G>;
}

// One generous plot for the work, with the two results below it. The
// width measures travel even when a copper slice isolates the last cm.
function WorkGraph({ fig, cm }: { fig: LauncherFig; cm: number }) {
  const { p, trace, detail, leaf, bronze, copper, guide } = useBench();
  const F = cm*fig.k/100;
  // The opening is a force measurement. Keep the area, mean force and
  // work readings for the investigation after the learner's prediction.
  if (fig.ask) return <G>
    <Path d="M37 84V195H319" stroke={p.draw} strokeWidth={2.2} fill="none" />
    <Path d="M37 107H288V195" stroke={detail} strokeWidth={1.8} strokeDasharray="5 5" fill="none" />
    <Line x1={37} y1={195} x2={288} y2={107} stroke={trace} strokeWidth={4.6}/>
    <Circle cx={288} cy={107} r={6.7} fill={leaf.inner} stroke={trace} strokeWidth={2.4}/>
    <LabText x={48} y={98} text={'Push: '+sig(F,2)+' N'} anchor="start" primary/>
    <LabText x={37} y={220} text="0" quiet />
    <LabText x={298} y={220} text={'Compression: '+fixed(cm,1)+' cm'} anchor="end" primary/>
  </G>;
  const maxCm = fig.meanPush ? 3 : 6;
  const maxF = maxCm*fig.k/100;
  const left=54, right=315, top=99, bottom=175;
  const gx = (v:number) => left+v/maxCm*(right-left);
  const gy = (v:number) => bottom-v/maxF*(bottom-top);
  const x = gx(cm), y = gy(F);
  const { from, total, part, label } = workSlice(fig.k,cm);
  const inner = fig.inner===undefined ? 0 : fig.inner*100;
  const strip = (a: number, b: number) => 'M'+gx(a)+','+bottom+'H'+gx(b)+'V'+gy(b*fig.k/100)
    +'L'+gx(a)+','+gy(a*fig.k/100)+'Z';
  const meter = fig.meanPush ? [
    'Peak '+sig(F,2)+' N', 'Mean '+sig(F/2,2)+' N',
  ] : inner>0 ? [
    fixed(inner,0)+' cm: '+J(springEnergy(fig.k,inner/100)), fixed(cm,0)+' cm: '+J(springEnergy(fig.k,cm/100)),
  ] : [
    'Total '+total, cm <= 1 ? '' : label+' '+part,
  ];
  return <G>
    <LabText x={left} y={86} anchor="start" text="Force / N" size={16}/>
    <LabText x={316} y={86} anchor="end" text="Compression / cm" size={16}/>
    {[1,2,3].map(i=>{
      const c = i*maxCm/3;
      const f = c*fig.k/100;
      return <G key={i}>
        <Path d={'M'+left+','+gy(f)+'H'+right+'M'+gx(c)+','+top+'V'+bottom} stroke={guide} strokeWidth={1.1}/>
        <LabText x={left-9} y={gy(f)+6} text={String(f)} anchor="end" quiet size={16}/>
        <LabText x={gx(c)} y={bottom+20} text={String(c)} quiet size={16}/>
      </G>;
    })}
    <LabText x={left} y={bottom+20} text="0" quiet size={16}/>
    <Path d={'M'+left+','+(top-4)+'V'+bottom+'H'+(right+6)} stroke={p.draw} strokeWidth={2.2} fill="none"/>
    <Path d={'M'+left+','+bottom+'L'+right+','+top} stroke={detail} strokeWidth={1.4} strokeDasharray="4 4"/>
    {cm>0 && <G>
      <Path d={'M'+left+','+bottom+'H'+x+'V'+y+'Z'} fill={leaf.inner} opacity={.35}/>
      {fig.meanPush ?
        <Rect x={left} y={gy(F/2)} width={x-left} height={bottom-gy(F/2)}
          fill={copper.face} fillOpacity={.15} stroke={bronze} strokeWidth={2.7} strokeDasharray="6 4" />
        : inner>0 ?
          <Path d={'M'+left+','+bottom+'H'+gx(inner)+'V'+gy(inner*fig.k/100)+'Z'} fill={copper.face} fillOpacity={.4}
            stroke={bronze} strokeWidth={2.4} strokeDasharray="5 4" /> :
          <G>
            {from >= 1 && <Path d={strip(from-1,from)} fill={leaf.inner} fillOpacity={.55}
              stroke={trace} strokeWidth={2} strokeDasharray="4 3"/>}
            <Path d={strip(from,cm)} fill={copper.face} fillOpacity={.65} stroke={bronze} strokeWidth={1.9} />
          </G>}
      <Line x1={left} y1={bottom} x2={x} y2={y} stroke={trace} strokeWidth={4.6}/>
    </G>}
    <Circle cx={x} cy={y} r={6.7} fill={leaf.inner} stroke={trace} strokeWidth={2.4} />
    <LabText x={11} y={222} text={meter[0]} ink={inner>0?bronze:trace} anchor="start" primary/>
    {!!meter[1] && <LabText x={327} y={222} text={meter[1]} ink={inner>0?trace:bronze} anchor="end" primary/>}
  </G>;
}

// Same applied force and natural length. The two springs have the same
// displacement scale; the shaded triangles appear only after submission.
function Pair({ fig, k2, x, clock }: { fig: LauncherFig; k2: number; x: number; clock: DrawClock }) {
  const { trace, bronze, leaf, copper, p, guide, steel } = useBench();
  const F = fig.k*x;
  const data = [fig.k,k2].map((k,i)=>({
    name: i?'B':'A', cm: F/k*100, energy: fig.ask?'?':J(energyForForce(F,k)), ink: i?bronze:trace,
  }));
  const summary = 'Force against compression. Both at '+sig(F,2)+' N. '+
    data.map(d=>d.name+': '+fixed(d.cm,1)+' cm, energy '+(d.energy==='?'?'unknown':d.energy)).join('. ');
  return <G {...instrumentLabel(Platform.OS,summary)}>
    {stage(clock,PEN.tube,<G>
      {data.map(({name,cm,ink,energy},i)=>{
        const y = 22+50*i, end = 196-cm*CM;
        return <G key={name}>
          <LabText x={15} y={y+6} text={name} ink={ink} size={19} />
          <Helix x={36} y={y} horizontal length={end-36} turns={9} radius={12} warm={!!i}/>
          <Rect x={30} y={y-15} width={7} height={30} rx={3} fill={steel.side}/>
          <Rect x={end} y={y-15} width={7} height={30} rx={3} fill={steel.edge}/>
          <ForceArrow x1={end+47} x2={end+8} y1={y} y2={y} width={5} color={p.force}/>
          <LabText x={329} y={y+2} text={fig.ask ? fixed(cm,1)+' cm' : energy}
            anchor="end" ink={ink} primary/>
        </G>;
      })}
    </G>)}
    {stage(clock,PEN.labels,<G>
      <Path d="M12,102H328" stroke={guide} strokeWidth={1.4}/>
      <Path d="M67 111V192H321" fill="none" stroke={p.draw} strokeWidth={2}/>
      <Path d="M67 128H289" stroke={p.label} strokeDasharray="4 3" strokeWidth={1.5}/>
      <LabText x={59} y={133} text={sig(F,2)+' N'} anchor="end" quiet />
      {data.map(({name,cm,ink},i)=>{
        const end = 67+cm*74;
        return <G key={name}>
          {!fig.ask && <Path d={'M67,192H'+end+'V128Z'} fill={i?copper.face:leaf.inner} opacity={.4}/>}
          <Line x1={67} x2={end} y1={192} y2={128} stroke={ink} strokeWidth={3.5}/>
          <Path d={'M'+end+',128V192'} stroke={ink} strokeDasharray="4 3" strokeWidth={1.7}/>
          <LabText x={end+14} y={131} text={name} ink={ink} size={18} />
          <LabText x={end} y={215} text={fixed(cm,1)+' cm'} quiet/>
        </G>;
      })}
      <LabText x={67} y={215} text="0" quiet/>
    </G>)}
  </G>;
}

// A stays put. B's stop moves over real compressions, not a rescaled plot.
// Both triangular areas are measured on the very same F and Δx axes.
function StopComparison({ fig, k2, mix, clock }: { fig: LauncherFig; k2: number; mix: number; clock: DrawClock }) {
  const { p, trace, bronze, copper, leaf, steel, guide } = useBench();
  const { a, b, winner } = compareSpringStops(fig.k,k2,fig.x,mix);
  const condition = mix===0 ? 'Same final push' : mix===1 ? 'Same compression' : 'Between the two stops';
  const status = winner==='equal' ? 'Equal work' : winner+' stores more';
  const describe = ({x,force,work}:typeof a) => fixed(x*100,1)+' cm, final push '+sig(force,2)+' N, work '+J(work);
  const x = (cm:number) => 54+cm/(fig.x*100)*244;
  const y = (f:number) => 189-f/(k2*fig.x)*71;
  const readings = [a,b];
  return <G {...instrumentLabel(Platform.OS,condition+'. A stays fixed. '+status+'. A: '+describe(a)+'. B: '+describe(b)+'.')}>
    {stage(clock,PEN.shelf,<LabText x={170} y={15} text={mix>0&&mix<1 ? status : condition+' · '+status} size={16} />)}
    {stage(clock,PEN.tube,<G>
      {readings.map((row,i)=>{
        const cy = 40+i*51;
        const end = 163-row.x*100*CM;
        const ink = i?bronze:trace;
        return <G key={i}>
          <Rail x={23} y={cy+12} w={169} h={8}/>
          <Path d={'M163,'+(cy-15)+'V'+(cy+12)} stroke={guide} strokeWidth={1.6} strokeDasharray="4 4"/>
          <LabText x={13} y={cy+5} text={i?'B':'A'} ink={ink} size={18}/>
          <Helix x={35} y={cy} horizontal length={end-35} turns={9} radius={10} warm={!!i}/>
          <Rect x={26} y={cy-13} width={9} height={26} rx={3} fill={steel.side}/>
          <Rect x={end} y={cy-13} width={9} height={26} rx={3} fill={ink}/>
          <ForceArrow x1={end+12+row.force*2.9} x2={end+10} y1={cy} y2={cy} width={5} color={p.force}/>
          <LabText x={329} y={cy-4} text={fixed(row.x*100,1)+' cm · '+sig(row.force,2)+' N'} anchor="end" ink={ink} size={18}/>
          <LabText x={329} y={cy+23} text={J(row.work)} anchor="end" primary />
        </G>;
      })}
    </G>)}
    {stage(clock,PEN.labels,<G transform="translate(0 7)">
      {[0,.5,1].map(f=><Line key={f} x1={54} y1={y(f*k2*fig.x)} x2={299} y2={y(f*k2*fig.x)} stroke={guide} strokeWidth={1.2}/>)}
      <Path d="M54 111V189H306" fill="none" stroke={p.draw} strokeWidth={2}/>
      <G transform="rotate(-90 16 153)"><LabText x={16} y={153} text="F / N" quiet size={15}/></G>
      <LabText x={45} y={y(k2*fig.x)+5} text={sig(k2*fig.x,2)} quiet anchor="end" size={16}/>
      <LabText x={45} y={y(k2*fig.x/2)+5} text={sig(k2*fig.x/2,2)} quiet anchor="end" size={16}/>
      {readings.map((row,i)=>{
        const right=x(row.x*100), top=y(row.force), ink=i?bronze:trace;
        return <G key={i}>
          <Path d={'M54,189H'+right+'V'+top+'Z'} fill={i?copper.face:leaf.inner} opacity={.34}/>
          <Path d={'M54 189L'+right+','+top+'V189'} stroke={ink} strokeWidth={3} fill="none" strokeDasharray={i?'6 4':undefined}/>
          <Circle cx={right} cy={top} r={4.5} fill={p.paper} stroke={ink} strokeWidth={2}/>
        </G>;
      })}
      <LabText x={54} y={211} text="0" quiet />
      <LabText x={298} y={211} text={fixed(fig.x*100,1)+' cm'} quiet anchor="end" />
    </G>)}
  </G>;
}

function Curve({ clock, shade }: { clock: DrawClock; shade: boolean }) {
  const { guide, p, trace, leaf } = useBench();
  const gx = (cm:number) => 60+cm*12;
  const gy = (f:number) => 184-f*20;
  const line = Array.from({length:101},(_,i)=>gx(i/5)+','+gy(bandForce(i/500))).join('L');
  return <G>
    {stage(clock,PEN.shelf,<G>
      <LabText x={64} y={16} text="F / N" quiet anchor="start"/>
      <LabText x={303} y={225} text="Extension / cm" quiet anchor="end"/>
      {Array.from({length:11},(_,i)=><G key={i}>
        <Path d={'M'+gx(i*2)+',24V184'} stroke={guide} strokeWidth={1.5}/>
        {i%2===0 && <LabText x={gx(i*2)} y={204} text={String(i*2)} size={15} quiet/>}
      </G>)}
      {Array.from({length:8},(_,i)=><G key={i}>
        <Path d={'M60,'+gy(i+1)+'H300'} stroke={guide} strokeWidth={1.5}/>
        {i%2===1 && <LabText x={48} y={gy(i+1)+5} text={String(i+1)} anchor="end" size={15} quiet/>}
      </G>)}
      <Path d="M60 18V184H306" fill="none" stroke={p.draw} strokeWidth={2}/>
    </G>)}
    {stage(clock,PEN.tube,<G>
      {shade && <Path d={'M'+line+'V184Z'} fill={leaf.inner} opacity={.34}/>}
      <Path d={'M'+line} stroke={trace} strokeWidth={4} strokeLinecap="round" fill="none" />
      <Circle cx={300} cy={24} r={5} stroke={trace} strokeWidth={2.5} fill={p.paper} />
    </G>)}
  </G>;
}
