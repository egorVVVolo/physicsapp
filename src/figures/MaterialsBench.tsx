// The same bench hardware follows the learner from a live test to a compact
// exam plate. Values are in the figure's coordinates, never CSS pixels.
import { useContext } from 'react';
import { Circle, Ellipse, G, Path, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelPalette } from '@/theme/tokens';
import { SheetScale, useMonoSize, useTooSmall } from './draw';
import { instrumentReading } from './material-print';

const steel = { highlight: '#E2EDF6', face: '#90A4BD', edge: '#526680', side: '#364963' };
const copper = { highlight: '#FFE0B4', face: '#E49C61', edge: '#B36131', side: '#864422' };

export function useBench() {
  const { palette: p, dark, level } = useTheme();
  const leaf = level(levelPalette.materials);
  return {
    p, dark, leaf, steel, copper,
    bronze: dark ? '#FFC28F' : '#884214',
    trace: leaf.text,
    detail: dark ? '#B7C7DA' : '#4B5F79',
    guide: dark ? '#38485C' : '#DAE2EB',
    ground: dark ? '#222D3B' : '#EDF2F7',
  };
}

type Label = { x: number; y: number; text: string; size?: number; quiet?: boolean; ink?: string;
  anchor?: 'start' | 'middle' | 'end'; weight?: 'normal' | 'bold'; primary?: boolean };

export function LabText({ x, y, text, size = 16, quiet = false, ink, anchor = 'middle', weight, primary = false }: Label) {
  const { palette: p } = useTheme();
  const base = useMonoSize(size);
  const scale = useContext(SheetScale);
  const fontSize = primary ? instrumentReading(base,scale) : base;
  if (useTooSmall(fontSize)) return null;
  const bold = primary || weight === 'bold' || (!weight && !quiet);
  return <Text testID={primary ? 'material-reading' : undefined} x={x} y={y} textAnchor={anchor} fontSize={fontSize} fontFamily={bold ? font.bodySemi : font.bodyMedium}
    fill={ink ?? (quiet ? p.label : p.ink)}>{text}</Text>;
}

export function Rail({ x, y, w, h = 14 }: { x: number; y: number; w: number; h?: number }) {
  const { steel, p } = useBench();
  return <G>
    <Rect x={x + 2} y={y + 3} width={w} height={h} rx={4} fill={p.ink} opacity={0.075} />
    <Rect x={x} y={y} width={w} height={h} rx={4} fill={steel.side} />
    <Rect x={x} y={y} width={w} height={h-3} rx={3} fill={steel.face} />
    <Path d={'M' + (x+3) + ',' + (y+1.6) + ' h' + (w-6)} stroke={steel.highlight} strokeWidth={2} strokeLinecap="round" />
    {[x+7, x+w-7].map(cx => <G key={cx}>
      <Circle cx={cx} cy={y+h/2-1} r={2.8} fill={steel.edge} />
      <Path d={'M'+(cx-1.6)+','+(y+h/2)+'l3.2 -2'} stroke={steel.highlight} strokeWidth={1} />
    </G>)}
  </G>;
}

// One path per face, rather than a React subtree per turn. The count stays
// fixed on the slider; changing the length changes pitch, not coil count.
export function Helix({ x, y, length, turns, radius = 16, horizontal = false, warm = false }: {
  x: number; y: number; length: number; turns: number; radius?: number; horizontal?: boolean; warm?: boolean;
}) {
  const { steel, copper, dark } = useBench();
  const hue = warm ? copper : steel;
  const lead = Math.min(7, length * 0.08);
  const pitch = (length - 2*lead) / turns;
  const gauge = Math.min(5.5, Math.max(2.2, pitch * .63));
  let back = '', front = '', glint = '';
  for (let i=0; i<turns; i++) {
    const top = lead + i*pitch;
    back += 'M'+radius+','+top+'l'+(-2*radius)+','+(pitch/2);
    front += 'M'+(-radius)+','+(top+pitch/2)+'l'+(2*radius)+','+(pitch/2);
    glint += 'M'+(-radius*.72)+','+(top+pitch*.54)+'l'+(radius*.76)+','+(pitch*.19);
  }
  return <G transform={'translate('+x+' '+y+')'+(horizontal ? ' rotate(-90)' : '')}>
    <Path d={'M0,0V'+lead+'H'+radius+' M'+radius+','+(length-lead)+'H0V'+length}
      stroke={hue.edge} strokeWidth={gauge} fill="none" strokeLinejoin="round" />
    <Path d={back} stroke={dark ? hue.edge : hue.side} strokeWidth={gauge} strokeLinecap="round" />
    <Path d={front} stroke={hue.face} strokeWidth={gauge} strokeLinecap="round" />
    <Path d={glint} stroke={hue.highlight} strokeWidth={Math.max(1,gauge*.3)} strokeLinecap="round" />
  </G>;
}

export function Mass({ x, y, text, warm = false, w = 58, h = 26 }: {
  x: number; y: number; text?: string; warm?: boolean; w?: number; h?: number;
}) {
  const { leaf, steel, copper, dark } = useBench();
  const side = warm ? copper.side : leaf.lip;
  const face = warm ? copper.face : dark ? '#A5CF4A' : leaf.inner;
  const cap = warm ? copper.highlight : '#E5F5B8';
  return <G>
    <Path d={'M'+(x-5)+','+(y+1)+'v-3a5 5 0 0 1 10 0v3'} fill="none" stroke={steel.edge} strokeWidth={2.5} />
    <Rect x={x-w/2} y={y} width={w} height={h} rx={6} fill={side}/>
    <Rect x={x-w/2} y={y} width={w-4} height={h-3} rx={5} fill={face}/>
    <Path d={'M'+(x-w/2+6)+','+(y+2)+'h'+(w-16)} stroke={cap} strokeLinecap="round" strokeWidth={2} />
    {text && <LabText x={x-1.5} y={y+h/2+6} ink="#16212D" size={20} primary text={text} />}
  </G>;
}

export function Ball({ x, y, r }: { x: number; y: number; r: number }) {
  const { leaf } = useBench();
  return <G>
    <Circle cx={x} cy={y} r={r} fill={leaf.lip} />
    <Circle cx={x-r*.1} cy={y-r*.1} r={r*.89} fill={leaf.face} />
    <Circle cx={x-r*.18} cy={y-r*.22} r={r*.69} fill={leaf.inner} />
    <Ellipse cx={x-r*.34} cy={y-r*.44} rx={r*.26} ry={r*.16} fill="#F0FFDA" />
  </G>;
}

export function EndFace({ x, y, radius, warm = false }: { x: number; y: number; radius: number; warm?: boolean }) {
  const { copper, steel } = useBench();
  const hue = warm ? copper : steel;
  return <G>
    <Circle cx={x+2} cy={y+2} r={radius} fill={hue.side} />
    <Circle cx={x} cy={y} r={radius} fill={hue.face} />
    <Circle cx={x} cy={y} r={radius*.9} fill={hue.highlight} />
    <Path d={'M'+x+','+(y-radius*.9)+'a'+radius*.9+' '+radius*.9+' 0 0 1 0 '+radius*1.8+'Z'}
      fill={hue.face} opacity={.45} />
    <Path d={'M'+(x-radius)+','+y+'h'+(2*radius)+'M'+(x-radius+5)+','+(y-4)+'l-5 4 5 4 M'+(x+radius-5)+','+(y-4)+'l5 4-5 4'}
      fill="none" stroke="#1D2A3A" strokeWidth={1.8} strokeLinejoin="round"/>
  </G>;
}

export function Bracket({ start, end, at, vertical = false, ink }: {
  start: number; end: number; at: number; vertical?: boolean; ink?: string;
}) {
  const { palette: p } = useTheme();
  return <Path d={vertical
    ? 'M'+(at-4)+','+start+'h8m-4,0V'+end+'m-4,0h8'
    : 'M'+start+','+(at-4)+'v8m0,-4H'+end+'m0,-4v8'}
    stroke={ink ?? p.label} strokeWidth={1.6} strokeLinecap="round" fill="none" />;
}
