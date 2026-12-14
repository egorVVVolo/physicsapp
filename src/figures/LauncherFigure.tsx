// One physical test, three readings: the spring travel on the rail, force
// against travel and the work transferred. Forces drawn here are the
// external push while held; it disappears at the instant of release.
import { Platform } from 'react-native';
import { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { bandForce, energyForForce, launchSpeed, leaveTime, releaseRun, springEnergy } from '@/physics/elastic';
import { fixed, sig } from '@/physics/format';
import type { LauncherFig } from '@/content/types';
import { STILL, type DrawClock } from './anim';
import { ForceArrow } from './draw';
import { stage } from './kit';
import { instrumentLabel } from './materials-readings';
import { Ball, Bracket, Helix, LabText, Rail, useBench } from './MaterialsBench';
import { useBenchTime, type BenchClip } from './useBenchTime';

export const LAUNCHER_VB = { w: 340, h: 230 };

const PEN = { shelf: [0, 0.25], tube: [0.15, 0.6], labels: [0.55, 0.98] } as const;
const ORIGIN = 29;
const CM = 17;
const NATURAL = ORIGIN+10*CM;
const STOP = 8; // width of the plunger
const R = 17;
const CLEAR = 46; // travel beyond loss of contact in viewBox units
const J = (E:number) => sig(E,2)+' J';

export function launcherParams(fig: LauncherFig): string {
  if (fig.view === 'curve') return fig.ask ? 'Rubber band · loading' : 'Each cell: 2 cm × 1 N = 0.02 J';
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
  if (fig.panel==='pair' && fig.k2) return <Pair fig={fig} k2={fig.k2} x={x} clock={clock} />;

  const graph = fig.panel==='graph';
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
  const ball = plays ? NATURAL+STOP+R+(run.moved-x)*100*CM : xp+STOP+R+(left?CLEAR:0);
  const showEnergy = fig.rows?.includes('E') || (graph && !fig.meanPush);
  const summary = [
    'Initial compression '+fixed(cm,1)+' cm, final applied push '+sig(F,2)+' N.',
    graph ? 'Force against compression.' : '',
    fig.meanPush ? 'Mean push '+sig(F/2,2)+' N.' : '',
    showEnergy ? 'Energy '+(fig.ask?'unknown':J(E))+'.' : '',
    left ? 'After release, speed '+sig(v,3)+' metres per second.' : '',
  ].join(' ').trim();
  return <G {...instrumentLabel(Platform.OS, summary)}>
    <Track xp={xp} ball={ball} force={F} y={graph?35:89} clock={clock} released={released} left={left} />
    {stage(clock,PEN.labels,graph ? <WorkGraph fig={fig} cm={cm} /> :
      <Meter cm={cm} F={F} E={E} showEnergy={!!showEnergy} hidden={!!fig.ask} speed={v}
        released={released} springJ={springEnergy(fig.k,now)} />)}
  </G>;
}

function Track({ xp, ball, force, y, clock, released, left }: {
  xp: number; ball: number; force: number; y: number; clock: DrawClock; released: boolean; left: boolean;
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
      <Helix x={ORIGIN} y={y} length={xp-ORIGIN} turns={9} radius={14} horizontal />
      <Rect x={xp} y={top} width={STOP} height={R*2} rx={2} fill={steel.edge} />
      <Rect x={xp+1} y={top} width={3} height={R*2-3} rx={1.5} fill={steel.highlight} />
      <Ball x={ball} y={y} r={R} />
      {!released && force>0 && <ForceArrow x1={ball+R+2+force*3.1} y1={y} x2={ball+R+2} y2={y} color={p.force} width={4} />}
      {left && <Path d={'M'+(ball+R+3)+','+y+'H329m-10,-9l10,9 -10,9'} fill="none"
        stroke={trace} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round"/>}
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
    <LabText x={324} y={31} text={fixed(speed,2)+' m/s'} size={23} ink={trace} anchor="end"/>
    <LabText x={16} y={152} text="Spring" ink={bronze} anchor="start"/>
    <LabText x={324} y={152} text="Ball" ink={trace} anchor="end"/>
    <Rect x={16} y={165} width={308} height={17} rx={5} fill={guide}/>
    {share>0 && <Rect x={16} y={165} width={share*308} height={17} fill={copper.face}/>}
    {share<1 && <Rect x={16+share*308} y={165} width={(1-share)*308} height={17} fill={leaf.inner}/>}
    <LabText x={16} y={210} text={fixed(springJ,2)+' J'} anchor="start" size={19}/>
    <LabText x={324} y={210} text={fixed(E-springJ,2)+' J'} anchor="end" size={19}/>
  </G>;
  return <G>
    <LabText x={NATURAL-cm*CM/2} y={46} text={'Δx '+fixed(cm,1)+' cm'} size={18} ink={trace}/>
    <LabText x={264} y={95} text={sig(F,2)+' N'} anchor="start" size={18}/>
    <Bracket start={ORIGIN} end={NATURAL} at={149}/>
    <LabText x={114} y={174} text="Unloaded length" quiet/>
    {showEnergy && <G>
      <LabText x={20} y={213} text="Stored energy" anchor="start" />
      <LabText x={317} y={213} text={hidden?'?':J(E)} size={21} ink={trace} anchor="end"/>
    </G>}
  </G>;
}

// The dashed rectangle has the same area as the triangle. On the next
// trial the copper slice isolates the last centimetre, not the whole work.
function WorkGraph({ fig, cm }: { fig: LauncherFig; cm: number }) {
  const { p, trace, detail, leaf, bronze, copper, guide } = useBench();
  const maximum = fig.meanPush ? 3 : 6;
  const gx = (v:number) => 42+v/maximum*165;
  const gy = (v:number) => 191-v/(maximum*fig.k/100)*90;
  const F = cm*fig.k/100;
  const x = gx(cm), y = gy(F);
  const e = springEnergy(fig.k,cm/100);
  const from = Math.max(0,cm-1);
  const prior = springEnergy(fig.k,from/100);
  const inner = fig.inner===undefined ? 0 : fig.inner*100;
  const meter = fig.meanPush ? [
    ['Final push',sig(F,2)+' N'], ['Mean push',sig(F/2,2)+' N'],
  ] : inner>0 ? [
    [fixed(inner,1)+' cm',J(springEnergy(fig.k,inner/100))], [fixed(cm,1)+' cm',J(e)],
  ] : [
    ['Total work',fixed(e,3)+' J'],[cm<1?'From zero':'Last 1 cm',fixed(e-prior,3)+' J'],
  ];
  return <G>
    <LabText x={48} y={86} anchor="start" text="F / N" quiet size={15}/>
    <LabText x={209} y={86} anchor="end" text={'Δx '+fixed(cm,1)+' cm'} size={15}/>
    {[1,2,3].map(i=>{
      const c = i*maximum/3;
      const f = c*fig.k/100;
      return <G key={i}>
        <Path d={'M42,'+gy(f)+'H207M'+gx(c)+',101V191'} stroke={guide} strokeWidth={1.3}/>
        <LabText x={32} y={gy(f)+5} text={String(f)} anchor="end" quiet size={15}/>
        <LabText x={gx(c)} y={212} text={String(c)} quiet size={15}/>
      </G>;
    })}
    <LabText x={42} y={212} text="0" quiet size={15}/>
    <LabText x={228} y={212} text="cm" anchor="start" quiet size={15}/>
    <Path d="M42 96V191H214" stroke={p.draw} strokeWidth={2} fill="none"/>
    <Path d="M42 191L207 101" stroke={detail} strokeWidth={1.6} strokeDasharray="4 4"/>
    {cm>0 && <G>
      <Path d={'M42 191H'+x+'V'+y+'Z'} fill={leaf.inner} opacity={.35}/>
      {fig.meanPush ?
        <Rect x={42} y={gy(F/2)} width={x-42} height={191-gy(F/2)}
          fill={copper.face} fillOpacity={.15} stroke={bronze} strokeWidth={2.25} strokeDasharray="5 3" />
        : inner>0 ?
          <Path d={'M42 191H'+gx(inner)+'V'+gy(inner*fig.k/100)+'Z'} fill={copper.face} fillOpacity={.4}
            stroke={bronze} strokeWidth={2} strokeDasharray="4 3" /> :
          <Path d={'M'+gx(from)+',191H'+x+'V'+y+'L'+gx(from)+','+gy(from*fig.k/100)+'Z'}
            fill={copper.face} fillOpacity={.65} stroke={bronze} strokeWidth={1.5} />}
      <Line x1={42} y1={191} x2={x} y2={y} stroke={trace} strokeWidth={4}/>
    </G>}
    <Circle cx={x} cy={y} r={5} fill={leaf.inner} stroke={trace} strokeWidth={2} />
    {meter.map(([label,value],i)=><G key={label}>
      <LabText x={280} y={99+i*56} text={label} quiet size={15}/>
      <LabText x={280} y={123+i*56} text={value} ink={(inner?i===0:i===1)?bronze:trace} size={19}/>
    </G>)}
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
          <ForceArrow x1={end+47} x2={end+8} y1={y} y2={y} width={3.5} color={p.force}/>
          <LabText x={329} y={y-2} text={fixed(cm,1)+' cm'} anchor="end" ink={ink}/>
          <LabText x={329} y={y+18} text={'E '+energy} anchor="end" size={15} quiet/>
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
