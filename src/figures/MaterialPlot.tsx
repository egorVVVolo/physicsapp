import { Circle, G, Path, Rect } from 'react-native-svg';
import type { PlotFig } from '@/content/types';
import type { DrawClock } from './anim';
import { DrawnPath } from './draw';
import { stage } from './kit';
import { LabText, useBench } from './MaterialsBench';

// Route only authored Materials plots, without adding flags to raw graded
// questions (their serialized figures are part of saved Practice keys).
const COPPER = 'copper wire, loaded and released';
const DUCTILE = 'stress against strain, a sketch';
const FRACTURE = 'Tensile test to fracture';
const BAND = 'Band readings';
const headers = new Set([
  COPPER, DUCTILE, FRACTURE, 'force against extension', 'Spring loading curve', BAND, 'Wire under load',
]);
export const isMaterialPlot = (fig: PlotFig) => headers.has(fig.header);

type Point = PlotFig['points'][number];

export function MaterialPlot({ fig, clock }: { fig: PlotFig; clock: DrawClock }) {
  const { p, guide, bronze, trace, detail } = useBench();
  const top = fig.header===BAND ? 34 : fig.measured ? 29 : 39;
  const bottom = fig.measured?129:184;
  const left = fig.sketch?29:52;
  const right = 314;
  const gx = (v:number)=>left+v/fig.x.max*(right-left);
  const gy = (v:number)=>bottom-v/fig.y.max*(bottom-top);
  const path = (pts:Point[])=>'M'+pts.map(q=>gx(q.x)+','+gy(q.y)).join('L');
  const ticks = ({max,tick}:PlotFig['x']) => Array.from({length:Math.floor(max/tick+1e-8)},(_,i)=>Number(((i+1)*tick).toFixed(6)));
  const xTicks = ticks(fig.x);
  const yTicks = ticks(fig.y);
  const turn = fig.points.findIndex(q=>q.y===Math.max(...fig.points.map(r=>r.y)));
  const returning = fig.header===COPPER;
  const up = returning?fig.points.slice(0,turn+1):fig.points;
  const back = returning?fig.points.slice(turn):[];
  const tip = fig.points[fig.points.length-1];
  const breaking = fig.header===DUCTILE || fig.header===FRACTURE;
  const yStride = (bottom-top)/yTicks.length<20 ? 2 : 1;
  const peak = fig.points[turn];
  // Keep the grid for reading the axes, but clear it behind the values.
  const reading = (x: number, y: number, force: number, ink = p.ink) => {
    const width = force < 10 ? 44 : 68;
    return <G>
      <Rect x={x-width} y={y-18} width={width+3} height={22} fill={p.paper}/>
      <LabText x={x} y={y} text={force+' N'} anchor="end" primary ink={ink}/>
    </G>;
  };
  return <G>
    {stage(clock,[0,.25],<G>
      {xTicks.map(t=><G key={t}>
        <Path d={'M'+gx(t)+','+top+'V'+bottom} stroke={guide} strokeWidth={1.3}/>
        {!fig.sketch && <LabText x={gx(t)} y={bottom+19} text={String(t)} quiet size={15}/>}
      </G>)}
      {yTicks.map((t,i)=><G key={t}>
        <Path d={'M'+left+','+gy(t)+'H'+right} stroke={guide} strokeWidth={1.3}/>
        {!fig.sketch && (i+1)%yStride===0 &&
          <LabText x={left-8} y={gy(t)+5} text={String(t)} anchor="end" quiet size={15}/>}
      </G>)}
      <Path d={'M'+left+','+(top-6)+'V'+bottom+'H'+(right+6)} fill="none" stroke={p.draw} strokeWidth={2}/>
      {!fig.sketch && <LabText x={left} y={bottom+19} text="0" size={15} quiet/>}
      <LabText x={left-4} y={18} text={fig.y.label} anchor="start" quiet size={16}/>
      <LabText x={right+6} y={bottom+41} text={fig.x.label} anchor="end" quiet size={16}/>
    </G>)}
    <DrawnPath clock={clock} len={750} from={.25} to={returning?.62:.87} d={path(up)} stroke={returning?bronze:trace}
      fill="none" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/>
    {stage(clock,[.63,.98],<G>
      {returning && <G>
        <Path d={path(back)} stroke={trace} strokeWidth={3.5} strokeDasharray="7 4" strokeLinejoin="round" fill="none"/>
        <Path d="M189 13H224" stroke={trace} strokeWidth={3.5} strokeDasharray="7 4" />
        <LabText x={232} y={18} text="Release" anchor="start" ink={trace} size={15}/>
        <Circle cx={gx(tip.x)} cy={gy(tip.y)} r={5.5} fill={trace} stroke={p.paper} strokeWidth={1.6}/>
      </G>}
      {fig.measured && fig.points.map((q,i)=><G key={i}>
        {q.x>0 && <Path d={'M'+gx(q.x)+','+gy(q.y)+'V'+bottom} stroke={detail}
          strokeDasharray="3 4" strokeWidth={1.3}/>}
        <Circle cx={gx(q.x)} cy={gy(q.y)} r={5.5} fill={p.paper} stroke={trace} strokeWidth={2.6}/>
        {fig.header===BAND && q.x>0 && reading(gx(q.x)-10,gy(q.y)-8,q.y)}
      </G>)}
      {breaking && <Path d={'M'+(gx(tip.x)-5)+','+(gy(tip.y)-5)+'l10 10m0 -10l-10 10'}
        stroke={bronze} strokeWidth={3.5} strokeLinecap="round"/>}
      {fig.header===FRACTURE && <G>
        {reading(gx(peak.x)-10,gy(peak.y)-10,peak.y)}
        {reading(gx(tip.x)-6,gy(tip.y)+29,tip.y,bronze)}
      </G>}
    </G>)}
  </G>;
}
