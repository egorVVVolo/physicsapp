// Lengths share a metre scale. Only the extension is magnified; the two
// end views have their own, common diameter scale. Keep them out of the
// Young-modulus calculation until the learner has measured the diameter.
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { fixed, sig } from '@/physics/format';
import { press } from '@/physics/material-trials';
import { fitReading } from '@/physics/material-depth';
import type { WireFig } from '@/content/types';
import { STILL, useTween, type DrawClock } from './anim';
import { DrawnFade, ForceArrow } from './draw';
import { stage } from './kit';
import { Bracket, EndFace, LabText, Mass, Rail, useBench } from './MaterialsBench';
import { MaterialScope } from './MaterialScope';
import { spacerFitDisplay } from './spacer-fit-display';
import { instrumentLabel, wireColumns } from './materials-readings';

export const WIRE_VB = { w: 340, h: 230 };

const PEN = { top: [0, 0.25], wires: [0.2, 0.65], labels: [0.6, 0.98] } as const;
const TOP = 24;
const S = 44;
const MAGNIFY = 300;
const PRESS_ZOOM = 60;

export function wireParams(fig: WireFig): string {
  if (fig.referenceLoad !== undefined) return 'Wire A · extension drawn × '+MAGNIFY;
  if (fig.press) return 'Shortening drawn × '+PRESS_ZOOM;
  if (fig.view === 'rig') return 'Core Practical 3: steel wire';
  if (fig.view === 'plot') return 'L = '+fixed(fig.wires[0].L,2)+' m · d = '+fixed(fig.wires[0].d*1e3,2)+' mm';
  return fig.stretch ? 'Original dimensions · extension hidden' : 'Extension drawn × '+MAGNIFY;
}

type Props = { fig: WireFig; live?: number; clock?: DrawClock };

export function WireFigure({ fig, live, clock = STILL }: Props) {
  if (fig.press) return <Press trial={fig.press==='trial'} area={live ?? 50} limit={fig.pressLimit} clock={clock} />;
  if (fig.view === 'rig') return <Rig fig={fig} clock={clock} />;
  if (fig.view === 'plot') return <Plot fig={fig} clock={clock} />;
  if (fig.panel === 'graph') return <WireScope fig={fig} F={live ?? fig.F} clock={clock} />;
  return <Hanging fig={fig} F={live ?? fig.F} clock={clock} />;
}

function Hanging({ fig, F, clock }: { fig: WireFig; F: number; clock: DrawClock }) {
  const { guide, trace, detail, steel } = useBench();
  const grow = useTween(fig.stretch ? 0 : 1, undefined, 900, 250);
  const cols = wireColumns(fig, F);
  const pair = cols.length>1;
  const face = fig.panel==='section';
  const note = face ? 'Diameters on the same scale.' : '';
  const summary = [...cols.map(c => c.description), note].join(' ').trim();
  return <Group {...instrumentLabel(Platform.OS, summary)}>
    {stage(clock, PEN.top, <Group>
      {pair && <Path d="M170,36V215" stroke={guide} strokeWidth={1.4} />}
      <Rail x={9} y={TOP-14} w={pair?322:128} />
    </Group>)}
    {stage(clock, PEN.wires, <Group>
      {fig.wires.map((w, i) => {
        const col = cols[i];
        const cx = pair ? 41 + i*169 : 72;
        const zero = TOP + w.L*S;
        const tip = zero + col.drawnExtension*MAGNIFY*S*grow;
        const width = w.d*11000;
        const showing = tip > zero+.25;
        return <Group key={i}>
          <Rect x={cx-width/2} y={TOP} width={width} height={tip-TOP} fill={steel.side}/>
          <Path d={'M'+(cx-width*.18)+','+TOP+'V'+tip} stroke={steel.face} strokeWidth={width*.56}/>
          <Path d={'M'+(cx-width*.25)+','+TOP+'V'+tip} stroke={steel.highlight} strokeWidth={width*.17}/>
          <Rect x={cx-11} y={TOP-4} width={22} height={10} rx={2} fill={steel.edge}/>
          <Bracket start={TOP+2} end={zero} vertical at={cx+18} ink={detail}/>
          {showing && <Group>
            <Path d={'M'+(cx-24)+','+zero+'h47'} stroke={detail} strokeDasharray="4 3" strokeWidth={2}/>
            <Bracket start={zero} end={tip} vertical at={cx+18} ink={trace}/>
          </Group>}
          <Circle cx={cx} cy={tip+3} r={4} fill="none" stroke={steel.edge} strokeWidth={2.2} />
          {F>0 && <Mass x={cx} y={tip+9} text={fixed(F,0)+' N'} w={58} />}
          <LabText x={cx-20} y={TOP+26} text={col.name} size={19}/>
        </Group>;
      })}
    </Group>)}
    {stage(clock,PEN.labels,<Group>
      {cols.map((col,i) => {
        const cx = pair ? 118 + i*169 : 240;
        const showFace = face || (pair && col.rows.some(r=>r.id==='d'));
        return <Group key={i}>
          {showFace ? <Group>
            <LabText x={cx} y={55} text={col.length+' m'} primary />
            <EndFace x={cx} y={115} radius={col.sectionWidth*(pair?.6:1.55)} />
            <LabText x={cx} y={176} quiet text="Diameter" size={15}/>
            <LabText x={cx} y={206} text={col.diameter+' mm'} primary />
          </Group> : col.rows.map(({id, label, value}, j) => {
            const four = col.rows.length===4;
            const y = four ? 42+j*51 : col.rows.length>2 ? 52+j*62 : 70+j*87;
            return <Group key={id}>
              <LabText x={cx} y={y} text={label} quiet size={pair?15:16}/>
              <LabText x={cx} y={y+27} text={value} ink={id==='ext'||id==='E'?trace:undefined} primary />
              {j<col.rows.length-1 && <Path d={'M'+(cx-39)+','+(y+(four?34:40))+'h78'} stroke={guide} strokeWidth={1.4} />}
            </Group>;
          })}
        </Group>;
      })}
    </Group>)}
  </Group>;
}

// Fixed base, moving upper platen. Force stays constant, face width scales
// with sqrt(A) and the top moves by the computed, magnified shortening.
function Press({ trial, area, limit, clock }: { trial: boolean; area: number; limit?: number; clock: DrawClock }) {
  const { p, detail, guide, trace, copper, bronze } = useBench();
  const { stress, shortening } = fitReading(area,limit);
  const x = 89;
  const w = Math.sqrt(area)*8.4;
  const h = 100;
  const base = 177;
  const zero = base-h;
  const travel = (mm:number) => zero+h*PRESS_ZOOM*mm/press.length;
  const y = travel(shortening);
  const fit = limit === undefined ? null : spacerFitDisplay(area, limit);
  const fitInk = fit && !fit.fits ? bronze : trace;
  const rows = fit ? [['Shortening', fit.travel], ['', fit.verdict]] : [
    ['Area', area+' mm²'],
    [trial?'Stress':'Original length', trial?fixed(stress,2)+' MPa':fixed(press.length,1)+' mm'],
    ['Shortening', fixed(shortening,3)+' mm'],
    ...(trial && limit===undefined ? [['Strain', fixed(shortening/press.length*1e3,2)+' × 10⁻³']] : []),
  ];
  const summary = 'A '+press.length+' mm block between plates under '+press.load+' N. '+
    (fit ? 'Area '+area+' mm². Limit '+fixed(limit!,3)+' mm. ' : '') +
    rows.map(([l,v])=>[l,v].filter(Boolean).join(' ')).join('. ')+'. Compression is positive.';
  return <Group {...instrumentLabel(Platform.OS,summary)}>
    {stage(clock,PEN.top,<Group>
      <Rail x={24} y={base} w={129} />
      <Bracket start={zero} end={base} at={24} vertical />
      <Path d={'M23,'+zero+'H160'} stroke={detail} strokeWidth={1.8} strokeDasharray="4 4"/>
    </Group>)}
    {stage(clock,PEN.wires,<Group>
      <Rect x={x-w/2} y={y} width={w} height={base-y} fill={copper.side} />
      <Rect x={x-w/2} y={y} width={w*.77} height={base-y} fill={copper.face} />
      <Rect x={x-w/2} y={y} width={4} height={base-y} fill={copper.highlight} />
      <Rect x={x-w/2} y={y} width={w} height={5} fill={copper.edge} />
      <Rail x={30} y={y-14} w={119} />
      <Bracket start={zero} end={y} at={145} vertical ink={fitInk}/>
      {limit !== undefined && <Group>
        <Line x1={142} x2={169} y1={travel(limit)} y2={travel(limit)} stroke={fitInk} strokeWidth={2} strokeDasharray="4 3"/>
        <Circle cx={169} cy={travel(limit)} r={4.5} fill={fitInk}/>
      </Group>}
      <ForceArrow x1={x} y1={y-49} x2={x} y2={y-15} color={p.force} width={5.5}/>
      <ForceArrow x1={x} y1={225} x2={x} y2={191} color={p.force} width={5.5}/>
      {!fit && <LabText x={x} y={y-57} text={press.load+' N'} primary/>}
    </Group>)}
    {stage(clock,PEN.labels,<Group>
      {rows.map(([label,value],i) => {
        const row = fit ? 75+i*59 : trial ? 21+i*55 : 39+i*69;
        return <Group key={label}>
          {label && <LabText x={246} y={row} text={label} quiet />}
          <LabText x={246} y={row+(label ? 25 : 0)} text={value} primary={label ? true : undefined} size={label ? undefined : 19} ink={label==='Shortening'||fit?fitInk:undefined}/>
          {!fit && i<rows.length-1 && <Path d={'M186,'+(row+34)+'H308'} stroke={guide} strokeWidth={1.4} />}
        </Group>;
      })}
    </Group>)}
  </Group>;
}

function WireScope({ fig, F, clock }: { fig: WireFig; F: number; clock: DrawClock }) {
  const { p, trace, detail, steel, bronze } = useBench();
  const [a, b] = wireColumns(fig,F);
  const reference = fig.referenceLoad === undefined ? undefined : b;
  const start = reference ?? (F === fig.F ? a : wireColumns(fig)[0]);
  const matched = a.epsilon === start.epsilon;
  const comparison = matched ? 'Equal strain' : a.epsilon > start.epsilon ? 'Strain: A > B' : 'Strain: A < B';
  const stress = a.sigma/1e6;
  const strain = a.epsilon*1000;
  const zero = 26+85*fig.wires[0].L;
  const end = zero+85*MAGNIFY*a.drawnExtension;
  const summary = a.description+' Stress '+sig(stress)+' MPa against strain '+fixed(strain,2)+' × 10⁻³.'+
    (reference ? ' Wire B at '+fig.referenceLoad+' N: '+sig(start.sigma / 1e6)+' MPa, strain '+fixed(start.epsilon*1000,2)+' × 10⁻³. '+comparison+'.'
      : F === fig.F ? '' : ' Starting point at '+fig.F+' N: '+sig(start.sigma / 1e6)+' MPa, strain '+fixed(start.epsilon * 1000, 2)+' × 10⁻³.');
  return <Group {...instrumentLabel(Platform.OS, summary)}>
    {stage(clock,PEN.top,<Group>
      <Rail x={12} y={64} w={314} h={10}/>
      <Path d={'M'+zero+',28V65'} stroke={detail} strokeDasharray="5 4" strokeWidth={2}/>
    </Group>)}
    {stage(clock,PEN.wires,<Group>
      <Rect x={26} y={45} width={end-26} height={13} rx={4} fill={steel.edge}/>
      <Rect x={26} y={45} width={end-26} height={8} rx={3} fill={steel.face}/>
      <Path d={'M27 47H'+(end-2)} stroke={steel.highlight} strokeWidth={2.2}/>
      <Rect x={13} y={34} width={15} height={32} rx={4} fill={steel.side}/>
      <Rect x={end-3} y={35} width={9} height={30} rx={4} fill={trace}/>
      {F>0 && <ForceArrow x1={end+13} x2={end+24+F*.85} y1={51} y2={51} width={5} color={p.force}/>}
      <LabText x={13} y={22} text={sig(stress)+' MPa'} primary ink={trace} anchor="start"/>
      <LabText x={328} y={22} text={fixed(strain,2)+' × 10⁻³'} primary ink={trace} anchor="end"/>
    </Group>)}
    {stage(clock,PEN.labels,<Group>
      {reference && <LabText x={315} y={90} anchor="end" text={comparison} ink={matched ? trace : bronze} size={17}/>}
      <MaterialScope x={strain} y={stress} reference={{ x: start.epsilon * 1000, y: start.sigma / 1e6 }}
        target={reference && reference.epsilon*1000} matched={matched}
        xAxis={{max:2,ticks:[0,.5,1,1.5,2],label:'Strain / 10⁻³'}} yAxis={{max:400,ticks:[100,200,300,400],label:'Stress / MPa'}}/>
    </Group>)}
  </Group>;
}

// Measuring diameter is a separate operation before loading. Do not draw
// a micrometer still bearing on the wire during the extension test.
function Rig({ fig, clock }: { fig: WireFig; clock: DrawClock }) {
  const { trace, steel, copper, guide, ground, detail } = useBench();
  const w = fig.wires[0];
  const length = fixed(w.L,2)+' m';
  const diameter = fixed(w.d*1000,2)+' mm';
  const ticks = Array.from({length: 17},(_,i)=>'M133,'+(110+4*i)+'h'+(i%4?7:13));
  const summary = 'Measure diameter '+diameter+' with a micrometer before loading. '+
    'The metre rule spans '+length+' from clamp to marker. The marker points at a fixed mm scale. Weights hang below it.';
  return <Group {...instrumentLabel(Platform.OS,summary)}>
    <DrawnFade clock={clock} from={0} to={.4}>
      <Rail x={9} y={6} w={136} />
      <Bracket start={21} end={142} at={7} vertical />
      <Rect x={129} y={104} width={27} height={77} rx={4} stroke={steel.edge} fill={ground} strokeWidth={2}/>
      <Path d={ticks.join(' ')} stroke={detail} strokeWidth={1.5}/>
      <Path d="M164 14V216" stroke={guide} strokeWidth={1.4}/>
    </DrawnFade>
    <DrawnFade clock={clock} from={.15} to={.65}>
      <Path d="M101 19V188" stroke={steel.edge} strokeWidth={4}/>
      <Path d="M100 19V188" stroke={steel.highlight} strokeWidth={1.3}/>
      <Path d="M94 136H113L129 142 113 148H94Z" fill={trace}/>
      <Mass x={101} y={194} w={70} text="Load" />
      <LabText x={53} y={78} text={length} primary/>
      <LabText x={75} y={129} text="Mark" quiet size={15}/>
      <LabText x={247} y={19} text="Before loading" quiet />
      <Path d="M199,53V79C199,113 253,114 253,78V56" stroke={steel.side} strokeWidth={13} fill="none" />
      <Path d="M198,53V78C198,107 250,111 250,78V56" stroke={steel.face} strokeWidth={8} fill="none" />
      <Rect x={192} y={49} width={22} height={14} rx={3} fill={steel.edge} />
      <Circle cx={221} cy={56} r={7} fill={copper.face} stroke={copper.side} strokeWidth={1.5}/>
      <Rect x={228} y={50} width={83} height={12} rx={2} fill={steel.edge}/>
      <Rect x={244} y={43} width={50} height={26} rx={3} fill={steel.face}/>
      <Rect x={270} y={40} width={39} height={32} rx={4} fill={steel.side}/>
      <Path d="M248 47H265M275 45H304M275 51H304M275 57H304" stroke={steel.highlight} strokeWidth={2}/>
    </DrawnFade>
    <DrawnFade clock={clock} from={.55} to={.98}>
      <LabText x={248} y={131} text={'d = '+diameter} primary />
      <LabText x={248} y={156} text="Micrometer" quiet/>
      <LabText x={248} y={192} text="Read Δx on the" />
      <LabText x={248} y={214} text="fixed mm scale" />
    </DrawnFade>
  </Group>;
}

const PG = { x1: 50, x2: 315, y1: 34, y2: 155, xMax: 0.6, fMax: 8 };
const px = (mm: number) => PG.x1 + (mm / PG.xMax) * (PG.x2 - PG.x1);
const py = (F: number) => PG.y2 - (F / PG.fMax) * (PG.y2 - PG.y1);
const SCATTER = [0.012, -0.01, 0.008, -0.012, 0.006, 0.01, -0.008, 0.004]; // mm, a few readings off the line

function Plot({ fig, clock }: { fig: WireFig; clock: DrawClock }) {
  const { p, trace, bronze, guide, leaf } = useBench();
  const k = fig.k ?? 1.6e4;
  const mmAt = (F: number) => (F / k) * 1e3;
  const grid: string[] = [];
  for (let f = 2; f <= PG.fMax; f += 2) grid.push(`M${PG.x1},${py(f)} H${PG.x2}`);
  for (let i = 1; i <= 6; i++) grid.push(`M${px(i / 10)},${PG.y1} V${PG.y2}`);
  const p1 = { x: mmAt(1.6), y: 1.6 };
  const p2 = { x: mmAt(8), y: 8 };
  const rise = fixed(p2.y - p1.y, 1);
  const run = fixed(p2.x - p1.x, 2);
  const summary = `Force in N against extension in mm. Readings scatter about a straight fit through the origin. A triangle on that line has rise ${rise} N and run ${run} mm.`;
  return (
    <Group {...instrumentLabel(Platform.OS, summary)}>
      <DrawnFade clock={clock} from={0} to={0.4}>
        <Path d={grid.join(' ')} stroke={guide} strokeWidth={1.2} />
        <Path d={`M${PG.x1},${PG.y1 - 6} V${PG.y2} H${PG.x2 + 4}`} stroke={p.draw} strokeWidth={2} fill="none" />
        {/* the origin is numbered once, on the extension axis */}
        {[2, 4, 6, 8].map((f) => (
          <LabText key={f} x={PG.x1 - 6} y={py(f) + 3} text={`${f}`} quiet size={15} anchor="end" />
        ))}
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <LabText key={i} x={px(i / 10)} y={PG.y2 + 21} text={fixed(i / 10, 1)} quiet size={15} />
        ))}
        <LabText x={PG.x1 - 34} y={18} text="F / N" quiet size={15} anchor="start" />
        <LabText x={PG.x2} y={18} text="Δx / mm" quiet size={15} anchor="end" />
      </DrawnFade>
      <DrawnFade clock={clock} from={0.4} to={0.95}>
        <Path d={'M'+px(p1.x)+','+py(p1.y)+'H'+px(p2.x)+'V'+py(p2.y)+'Z'} fill={leaf.inner} opacity={.22} />
        <Line x1={px(0)} y1={py(0)} x2={px(p2.x)} y2={py(p2.y)} stroke={trace} strokeWidth={4} />
        {SCATTER.map((off, i) => (
          <Circle key={i} cx={px(mmAt(i + 1) + off)} cy={py(i + 1)} r={4.2} fill={p.paper} stroke={p.ink} strokeWidth={2} />
        ))}
        {/* the gradient triangle, large, on the line */}
        <Path d={`M${px(p1.x)},${py(p1.y)} H${px(p2.x)} V${py(p2.y)}`} fill="none" stroke={bronze} strokeWidth={2.5} strokeDasharray="4 3" />
        <LabText x={15} y={222} text={'Δx '+run+' mm'} ink={bronze} primary anchor="start" />
        <LabText x={325} y={222} text={'ΔF '+rise+' N'} ink={bronze} primary anchor="end" />
      </DrawnFade>
    </Group>
  );
}
