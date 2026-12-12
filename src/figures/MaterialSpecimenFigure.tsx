import { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { MaterialSpecimen } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { useMonoSize } from './draw';

export const SPECIMEN_VB = { w: 340, h: 142 };

function Label({ x, y, text, small = false, centered = false }: { x: number; y: number; text: string; small?: boolean; centered?: boolean }) {
  const { palette: p } = useTheme();
  const size = useMonoSize(small ? 14 : 16);
  return <SvgText x={x} y={y} textAnchor={centered ? 'middle' : 'start'} fontFamily={small ? font.body : font.bodySemi} fontSize={size} fill={small ? p.muted : p.ink}>{text}</SvgText>;
}

// Both ends of the bar are fixed to identical springs; the one weight is attached at their midpoint.
function Coil({ x, color }: { x: number; color: string }) {
  const points = Array.from({ length: 10 }, (_, i) => `L${x + (i % 2 ? 9 : -9)},${30 + 4*i}`).join(' ');
  return <Path d={`M${x},14V24 ${points} L${x},71V78`} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round"/>;
}

export function MaterialSpecimenFigure({ fig }: { fig: MaterialSpecimen }) {
  const { palette: p, soft } = useTheme();
  if (fig.view === 'common-load') return <G>
    <Rect x={42} y={8} width={161} height={7} rx={2} fill={soft.metal.fill} stroke={p.draw} strokeWidth={1.5}/>
    <Coil x={68} color={p.draw}/><Coil x={176} color={p.draw}/>
    <Rect x={62} y={78} width={120} height={6} rx={2} fill={soft.metal.fill} stroke={p.draw} strokeWidth={1.5}/>
    <Line x1={122} y1={84} x2={122} y2={100} stroke={p.draw} strokeWidth={2}/>
    <Rect x={93} y={100} width={58} height={29} rx={4} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={2}/>
    <Label x={122} y={120} centered text={`${fig.totalLoad.toFixed(1)} N`}/>
    <Label x={213} y={49} small text="Each half"/><Label x={213} y={75} text={`${Number(fig.halfStiffness.toPrecision(3))} N m⁻¹`}/>
  </G>;

  if (fig.view === 'cut-wire') return <G>
    {/* Unloaded pieces: drawing final lengths would give evidence for the answer. */}
    {[{y:30,w:142,name:'Whole',length:'L'},{y:79,w:71,name:'One half',length:'L/2'}].map(({y,w,name,length})=><G key={name}>
      <Label x={15} y={y+4} small text={name}/>
      <Rect x={95} y={y-3} width={w} height={6} rx={1} fill={soft.metal.fill} stroke={p.draw} strokeWidth={1.7}/>
      <Label x={95+w+10} y={y+5} text={length}/>
    </G>)}
    <Line x1={15} y1={102} x2={324} y2={102} stroke={p.line}/>
    <Label x={15} y={127} text={`Each test: ${fig.load} N`}/><Label x={190} y={127} small text="Same diameter"/>
  </G>;

  const cx=141,cy=53,r=42, left=cx-r,right=cx+r;
  return <G>
    <Circle cx={cx} cy={cy} r={r} fill={soft.B.fill} stroke={soft.B.edge} strokeWidth={2.2}/>
    <Path d={`M${cx},${cy-8}v16`} stroke={p.muted} strokeWidth={1.2} strokeDasharray="2 2"/>
    <Path d={`M${left},${cy}H${right} M${left+6},${cy-4}l-6 4 6 4 M${right-6},${cy-4}l6 4-6 4`} fill="none" stroke={p.ink} strokeWidth={1.7} strokeLinejoin="round"/>
    <Label x={196} y={58} small text="Diameter"/>
    <Label x={cx} y={121} centered text={`${(fig.diameter*1000).toFixed(2)} mm`}/>
  </G>;
}
