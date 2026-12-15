import type { ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text } from 'react-native-svg';
import type { CrateFig, Fig, LiftFig } from '@/content/types';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { EvidencePlate, EvidenceRows, type EvidenceRow } from './PredictionPlate';

const W = 288;
const RAD = Math.PI / 180;

export function ForceEvidence({ lessonId, fig, room }: { lessonId: string; fig: Fig; room: number }) {
  const { fontScale, width } = useWindowDimensions();
  const needsText = fontScale > 1.25 || width < 302;
  if (lessonId === 'free-body' && fig.kind === 'crate') {
    if (room < 120 || needsText) return <Fallback rows={[
      {label: 'Rope', value: `${fig.force} N at ${fig.angle}° upwards`, tone:'blue'},
      {label: '', value: 'Steady slide to the right'},
    ]} />;
    return <AngledRope fig={fig} />;
  }
  if (lessonId === 'f-ma' && fig.kind === 'crate' && fig.friction !== undefined) {
    if (room < 58 || needsText) return <Fallback rows={[{label: '', value: `${fig.m} kg crate on a level floor`}]} />;
    return <FlatRope fig={fig} friction={fig.friction} />;
  }
  if (lessonId === 'normal-reaction' && fig.kind === 'lift') {
    if (room < 112 || needsText) return <Fallback rows={[
      {label: 'At rest', value: `${fixed(fig.m,1)} kg`},
      {label: 'Starts up', value: 'Unknown'},
    ]} />;
    return <ScalePair fig={fig} />;
  }
  if (lessonId === 'terminal-velocity' && fig.kind === 'fall' && 'cases' in fig.body && fig.body.cases.length === 2) {
    const [one, nested] = fig.body.cases;
    const speed = fixed(fig.vt, 2);
    if (room < 62 || needsText) return <Fallback rows={[
      {label: `${one} case`, value: `${speed} m/s`},
      {label: `${nested} nested`, value: 'Unknown'},
    ]} />;
    return <CasePair one={one} nested={nested} speed={speed} />;
  }
  return null;
}

function Fallback({ rows }: { rows: readonly EvidenceRow[] }) {
  const summary = rows.map(row => row.label ? row.label + ': ' + row.value : row.value).join('. ') + '.';
  return <EvidencePlate summary={summary}><EvidenceRows rows={rows} /></EvidencePlate>;
}

function Diagram({ title, height, children }: { title: string; height: number; children: ReactNode }) {
  return (
    <EvidencePlate summary={title}>
      <Svg width="100%" height={height} viewBox={`0 0 ${W} ${height}`} aria-hidden>{children}</Svg>
    </EvidencePlate>
  );
}
function Note({ x, y, children, color, anchor = 'start', primary }: {
  x: number; y: number; children: ReactNode; color: string; anchor?: 'start'|'middle'|'end'; primary?: boolean;
}) {
  return <Text x={x} y={y} fill={color} textAnchor={anchor} fontFamily={primary ? font.displaySemi : font.bodyMedium}
    fontSize={primary ? 18 : 17}>{children}</Text>;
}
function Vector({ x, y, endX, endY, color, hollow }: {
  x:number; y:number; endX:number; endY:number; color:string; hollow?: boolean;
}) {
  const a = Math.atan2(endY-y,endX-x);
  const m = 8, b = 5, c = Math.cos(a), s = Math.sin(a);
  const left = `${endX-c*m-s*b} ${endY-s*m+c*b}`;
  const right = `${endX-c*m+s*b} ${endY-s*m-c*b}`;
  return <G stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <Line x1={x} y1={y} x2={hollow ? endX : endX-c*2} y2={hollow ? endY : endY-s*2} />
    <Path d={`M${left} L${endX} ${endY} L${right}${hollow ? '' : 'Z'}`} fill={hollow ? 'none' : color} />
  </G>;
}
function Crate({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  const { palette: p } = useTheme();
  return <Rect x={x} y={y} width={w} height={h} rx={4} fill={p.drawFill} stroke={p.draw} strokeWidth={1.6} />;
}
function AngledRope({ fig }: { fig: CrateFig }) {
  const { palette: p } = useTheme();
  const a=fig.angle*RAD;
  const x=121,y=65,length=92, r=42, endX=x+length*Math.cos(a),endY=y-length*Math.sin(a);
  return <Diagram title={`A ${fig.m} kg crate slides steadily to the right. The rope pulls at ${fig.angle} degrees above the floor with ${fig.force} newtons.`} height={120}>
    <Line x1={17} x2={269} y1={88} y2={88} stroke={p.faint} strokeWidth={1.5} />
    <Crate x={47} y={56} w={74} h={32} />
    <Note x={84} y={78} color={p.ink} anchor="middle" primary>{`${fig.m} kg`}</Note>
    <Path d={`M${x} ${y} h62`} fill="none" stroke={p.faint} strokeDasharray="3 4" strokeWidth={1.4} />
    <Path d={`M${x+r} ${y} A${r} ${r} 0 0 0 ${x+r*Math.cos(a)} ${y-r*Math.sin(a)}`} fill="none"
      stroke={p.muted} strokeWidth={1.4} />
    <Vector x={x} y={y} endX={endX} endY={endY} color={p.force} />
    <Note x={endX+8} y={27} color={p.forceText} primary>{`${fig.force} N`}</Note>
    <Note x={176} y={57} color={p.ink} primary>{`${fig.angle}°`}</Note>
    <Vector x={29} y={106} endX={56} endY={106} color={p.muted} hollow />
    <Note x={67} y={112} color={p.muted}>Steady slide</Note>
  </Diagram>;
}

function FlatRope({ fig, friction }: { fig: CrateFig; friction: number }) {
  const { palette: p } = useTheme();
  const scale=103/Math.max(fig.force,friction,1);
  const a=111-friction*scale,b=175+fig.force*scale;
  return <Diagram title={`The crate is ${fig.m} kg. The new pull is ${fig.force} newtons to the right, and friction remains ${friction} newtons to the left.`} height={58}>
    <Crate x={113} y={7} w={60} h={34} />
    <Note x={143} y={30} color={p.ink} anchor="middle" primary>{`${fig.m} kg`}</Note>
    <Vector x={111} y={23} endX={a} endY={23} color={p.force} />
    <Vector x={175} y={23} endX={b} endY={23} color={p.force} />
    <Note x={83} y={50} color={p.forceText} anchor="middle">{`${friction} N`}</Note>
    <Note x={220} y={50} color={p.forceText} anchor="middle">{`${fig.force} N`}</Note>
  </Diagram>;
}

function ScalePair({ fig }: { fig: LiftFig }) {
  const { palette: p } = useTheme();
  const atRest = `${fixed(fig.m,1)} kg`;
  return <Diagram title={`At rest, Bo's scale reads ${atRest}. The lift begins to move upwards. Its reading is unknown.`} height={112}>
    <Line x1={144} x2={144} y1={14} y2={99} stroke={p.paperLine} />
    <Note x={72} y={22} color={p.muted} anchor="middle">At rest</Note>
    <Note x={216} y={22} color={p.muted} anchor="middle">Starts up</Note>
    {[[72,0],[216,-8]].map(([x,d])=><G key={x}>
      <Path d={`M${x-28} 32 V80 h56 V32`} fill="none" stroke={p.faint} strokeWidth={1.7} />
      <Circle cx={x} cy={50+d} r={6} fill={p.drawFillDark} stroke={p.draw} strokeWidth={1.5} />
      <Path d={`M${x-8} ${65+d} q0 -8 8 -8 t8 8`} fill={p.drawFill} stroke={p.draw} strokeWidth={1.5} />
      <Rect x={x-17} y={65+d} width={34} height={7} rx={2} fill={p.drawFillDark} stroke={p.draw} strokeWidth={1.5} />
    </G>)}
    <Vector x={256} y={69} endX={256} endY={39} color={p.muted} hollow />
    <Note x={72} y={101} color={p.ink} anchor="middle" primary>{atRest}</Note>
    <Note x={216} y={101} color={p.ink} anchor="middle" primary>?</Note>
  </Diagram>;
}

function CasePair({one,nested,speed}:{one:number;nested:number;speed:string}) {
  const { palette: p } = useTheme();
  return <Diagram title={`${one} paper case settles at ${speed} meters per second. ${nested} nested cases have the same shape; their steady speed is unknown.`} height={62}>
    <Line x1={144} x2={144} y1={10} y2={52} stroke={p.paperLine} />
    {[[28,one],[172,nested]].map(([x,count])=><G key={x}>
      <Path d={`M${x-16} 23h32l-7 17h-18Z`} fill={p.drawFill} stroke={p.draw} strokeWidth={1.55} strokeLinejoin="round" />
      {count>1 && <Path d={`M${x-11} 27h22 M${x-9.5} 31h19 M${x-8} 35h16`} fill="none" stroke={p.muted} strokeWidth={1.15} />}
    </G>)}
    <Note x={52} y={24} color={p.muted}>{`${one} case`}</Note>
    <Note x={52} y={45} color={p.ink} primary>{`${speed} m/s`}</Note>
    <Note x={196} y={24} color={p.muted}>{`${nested} nested`}</Note>
    <Note x={196} y={45} color={p.ink} primary>?</Note>
  </Diagram>;
}
