// The physical faces of the apparatus. Artwork stays inside the model's
// contact planes: the wheels meet y = floor; the compressed buffer ends at tip.
import { memo, useContext } from 'react';
import { Circle, Ellipse, G, Path, Rect, Text } from 'react-native-svg';
import { font, levelColors, soft } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeContext';
import { mix } from '@/theme/themed';
import { SheetScale, useMonoSize } from '../draw';
import { TROLLEY } from '../kit/Trolley';

const rubber = '#202B43';
const steel = '#677993';
const aluminium = '#CFDBE9';
const white = '#FFFFFF';
export const berry = levelColors['momentum-moments'];
type Tone = 'A' | 'B';
export const face = (tone: Tone) => {
  const { fill, edge } = soft[tone];
  return { fill, edge, top: mix(fill, white, 0.51), side: mix(edge, rubber, 0.25), lip: mix(fill, edge, 0.52) };
};

export function Label({ x, y, text, color, size = 15, anchor = 'middle' }: {
  x: number; y: number; text: string; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end';
}) {
  const { palette } = useTheme();
  return <Text x={x} y={y} textAnchor={anchor} fontSize={useMonoSize(size)}
    fontFamily={font.bodySemi} fill={color ?? palette.ink}>{text}</Text>;
}

export const Rail = memo(function Rail({ y, x = 5, end = 332, slim = false }: { y: number; x?: number; end?: number; slim?: boolean }) {
  const { dark } = useTheme();
  const top = dark ? '#43526B' : '#E5ECF6';
  const base = dark ? '#26354B' : '#ADBED5';
  const h = slim ? 5 : 10;
  return <G transform={`translate(0 ${y})`}>
    <Path d={`M${x} 0l10 -8H${end + 4}L${end} 0Z`} fill={top} />
    <Path d={`M${x} 0H${end}V${h}H${x}Z`} fill={base} />
    <Path d={`M${end} 0l4 -8v${h}l-4 8Z`} fill={steel} />
    <Path d={`M${x} 0H${end}`} stroke={dark ? aluminium : steel} strokeWidth={1.6} />
    <Path d={`M${x + 5} 3H${end - 4}`} stroke={white} strokeWidth={1} strokeOpacity={0.45} />
    {!slim && <>
      <Path d={`M${x + 8} 6H${end - 7}`} stroke={steel} strokeWidth={1.6} strokeDasharray="1.5 10" />
      {[x + 13, end - 43].map(n => <Path key={n} d={`M${n} 10h30l-3 4H${n + 2}Z`} fill={steel} />)}
    </>}
  </G>;
});

export const EndStop = memo(function EndStop({ x, y, h = 59 }: { x: number; y: number; h?: number }) {
  return <G transform={`translate(${x} ${y})`}>
    <Path d={`M0 0V-${h}l8 -6h12V-1L11 7H0Z`} fill={berry.side} />
    <Path d={`M0 -${h}l8 -6h12l-9 6Z`} fill={berry.inner} />
    <Path d={`M11 -${h}l9 -6V-1L11 7Z`} fill={berry.face} />
    <Path d={`M0 -${h - 3}V-3h4V-${h - 3}Z`} fill={rubber} />
    <Path d="M13 -14l5 -5m-5 -4l5 -5m-5 -4l5 -5" fill="none" stroke={white} opacity={0.72} strokeWidth={2} />
    <Circle cx={7} cy={2} r={2} fill={aluminium} />
  </G>;
});

export function Bearing({ x, y, r = 9 }: { x: number; y: number; r?: number }) {
  return <G transform={`translate(${x} ${y}) scale(${r / 10})`}>
    <Circle cx={2} cy={-1} r={10} fill="#121C2D" />
    <Circle r={10} fill="#34425C" />
    <Path d="M-7 -3A8 8 0 0 1 4 -7" stroke="#8594AD" strokeWidth={1.5} fill="none" />
    <Circle r={5.8} fill={aluminium} />
    <Circle r={2.75} fill={steel} />
    <Circle cx={-1} cy={-1} r={1.2} fill={white} opacity={0.72} />
  </G>;
}

type CartProps = {
  rear: number; floor: number; facing: 1 | -1; text: string;
  tone: Tone; buffer: 'spring' | 'putty' | 'none'; squashed?: number; scale?: number;
};

// Keep all moving parts on one rigid transform. Only the buffer deforms.
export function Cart({ rear, floor, facing, buffer, squashed = 0, scale = 1, ...body }: CartProps) {
  const left = facing === 1 ? rear : rear - TROLLEY.w * scale;
  const length = Math.max(2, TROLLEY.buf - squashed);
  return <G transform={`translate(${left} ${floor}) scale(${scale})`}>
    <Chassis {...body} />
    {buffer !== 'none' && <G transform={`translate(${facing === 1 ? TROLLEY.w : 0} -28) scale(${facing} 1)`}>
      {buffer === 'spring' ? <>
        <Path d="M0 0H13" stroke={steel} strokeWidth={2.8} transform={`scale(${length / 15} 1)`} />
        <Path d="M0 0C2 0 1 -8 3 -8S4 8 6 8S7 -8 9 -8S10 8 12 8L13 0" fill="none"
          stroke="#74879F" strokeWidth={2.5} strokeLinecap="round" transform={`scale(${length / 15} 1)`} />
        <Rect x={length - 3.5} y={-11} width={3.5} height={22} rx={1.5} fill={rubber} />
      </> : <G transform={`scale(${length / 15} ${1 + squashed / 21})`}>
        <Path d="M0 -10Q7 -14 11 -9Q15 -7 15 0T10 10Q6 13 0 9Z" fill="#BA6846" />
        <Path d="M0 -10Q7 -14 11 -9Q15 -7 15 0Q7 -3 0 1Z" fill="#F6B888" />
      </G>}
    </G>}
  </G>;
}

const Chassis = memo(function Chassis({ tone, text }: Pick<CartProps, 'tone' | 'text'>) {
  const paint = face(tone);
  const k = useContext(SheetScale);
  const compact = k > 0 && k < .82;
  const label = compact ? text.replace(/(\.\d)0 kg$/, '$1 kg').replaceAll(' ', '\u202f') : text;
  return <G>
    <Ellipse cx={46} cy={-1} rx={46} ry={4} fill={rubber} opacity={0.24} />
    <Path d="M0 -39L9 -47H85Q90 -47 90 -42V-19L81 -11H4Z" fill={paint.side} />
    <Path d="M1 -40L9 -47H85Q89 -47 90 -43L81 -37H1Z" fill={paint.top} />
    <Rect x={0} y={-41} width={90} height={31} rx={5} fill={paint.fill} />
    <Path d="M0 -15H90Q90 -9 83 -9H6Q0 -9 0 -15" fill={paint.edge} />
    <Path d="M84 -39L90 -43V-17L84 -11Z" fill={paint.side} />
    <Path d="M6 -39H75" stroke={paint.top} strokeWidth={2} strokeLinecap="round" />
    <Path d="M20 -45H67" stroke={paint.lip} strokeWidth={2} strokeLinecap="round" opacity={0.75} />
    <Bearing x={15} y={-9} /><Bearing x={68} y={-9} />
    <Label x={42} y={-22.5} text={label} color="#172335" size={15.5} />
  </G>;
});

export function Plank({ x, y, width, thickness = 14, tone = 'A' }: {
  x: number; y: number; width: number; thickness?: number; tone?: Tone;
}) {
  const c = face(tone);
  const h = thickness / 2;
  return <G transform={`translate(${x} ${y})`}>
    <Path d={`M0 -${h}l5 -4H${width + 5}l-5 4Z`} fill={c.top} />
    <Rect x={0} y={-h} width={width} height={thickness} rx={1.5} fill={c.fill} />
    <Path d={`M0 ${h - 3}H${width}v3H0Z`} fill={c.edge} />
    <Path d={`M${width} -${h}l5 -4v${thickness}l-5 4Z`} fill={c.side} />
    <Path d={`M4 -${h - 1}H${width - 5}`} stroke={white} strokeOpacity={0.7} strokeWidth={1.5} />
  </G>;
}

export function Stand({ x, top, base, trestle = false }: { x: number; top: number; base: number; trestle?: boolean }) {
  const width = Math.min(20, (base - top) / 2 + 5);
  return <G transform={`translate(${x} ${top})`}>
    <Ellipse cx={1} cy={base - top} rx={width + 7} ry={3.2} fill={steel} opacity={0.17} />
    {trestle ? <>
      <Path d={`M-13 ${base - top}L-4 4H4L13 ${base - top}M-8 17H8`} stroke={steel} strokeWidth={5} fill="none" />
      <Rect x={-13} y={0} width={26} height={6} rx={2} fill={rubber} />
      <Rect x={-13} y={0} width={26} height={3} rx={1} fill={aluminium} />
    </> : <>
      <Path d={`M0 0L${width} ${base - top}H-${width}Z`} fill={aluminium} />
      <Path d={`M0 0L${width} ${base - top}H4Z`} fill={steel} />
      <Path d={`M-${width + 1} ${base - top}h${2 * width + 2}`} stroke={steel} strokeWidth={2} />
    </>}
  </G>;
}
