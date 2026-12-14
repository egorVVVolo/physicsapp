import { Circle, G, Path, Rect } from 'react-native-svg';
import { face } from './LabKit';

// Bodies stay upright when the lever moves. Weight arrows pass down the
// centre of each figure; the feet (or seat) sit exactly on the board.
export function Student({ x, y, seated, painter, tone }: {
  x: number; y: number; seated: boolean; painter: boolean; tone: 'A' | 'B';
}) {
  const c = face(tone);
  const skin = tone === 'A' ? '#CA865B' : '#E5AB7D';
  const ink = '#263347';
  const top = seated ? -46 : -71;
  return <G transform={`translate(${x} ${y}) scale(${(tone === 'B' ? -1 : 1) * (seated ? 1.1 : 1)} ${seated ? 1.12 : 1})`}>
    {seated ? <>
      <Path d="M-11 -12H13L15 -4Q7 0 -7 0Q-16 -2 -11 -12" fill={ink} />
      <Path d="M-9 -6H15Q19 -6 21 5" stroke="#516781" strokeWidth={8} strokeLinecap="round" fill="none" />
      <Path d="M18 5h8l4 4h-13Z" fill={ink} />
    </> : <>
      <Path d="M-11 -39H10L12 -4H5L0 -29L-5 -4H-12Z" fill={ink} />
      <Path d="M-7 -32L-9 -7M7 -32L9 -7" stroke="#50667C" strokeWidth={4} />
      <Path d="M-13 0V-6H-5L-1 -3V0M5 0V-6H12L16 -3V0" fill="#222F42" />
    </>}
    <G transform={`translate(0 ${top})`}>
      <Path d="M-11 13Q-18 17 -16 28L-14 32M10 14L16 30" stroke={skin} strokeLinecap="round" strokeWidth={6} fill="none" />
      <Path d="M-12 16Q-8 9 -3 9H5Q12 10 14 20L11 21L12 36H-12L-11 21L-15 18Z" fill={c.edge} />
      <Path d="M-12 12L-4 9H5Q12 12 13 19L10 20L8 32H-12L-11 20L-18 18Z" fill={c.fill} />
      <Path d="M-16 17L-11 12L-5 11" stroke={c.top} strokeWidth={2} fill="none" />
      <Path d="M-4 5L-3 13Q0 16 4 12V6" fill={skin} />
      <Circle cx={1} r={10} fill={skin} />
      <Path d="M-8 5Q-15 -8 -4 -12Q6 -16 12 -5L8 -2L-2 -4L-5 3Z" fill={ink} />
      <Circle cx={6} cy={1} r={1.2} fill={ink} />
      {!painter && tone === 'A' && <Circle cx={-10} cy={-9} r={6} fill={ink} />}
      {painter && <>
        <Path d="M-11 -5Q-11 -15 -2 -15Q10 -15 12 -5Z" fill="#EFA849" />
        <Path d="M-12 -5H15" stroke="#BC6C27" strokeWidth={3.5} strokeLinecap="round" />
        <Path d="M-8 11V23H9V12M-11 31H10" stroke={ink} strokeWidth={3} fill="none" />
      </>}
    </G>
  </G>;
}

export function Cargo({ x, y, width = 32 }: { x: number; y: number; width?: number }) {
  return <G transform={`translate(${x} ${y}) scale(${width / 32})`}>
    <Path d="M-16 0V-24L-10 -29H16V-5L11 0Z" fill="#AE6940" />
    <Rect x={-16} y={-24} width={27} height={24} fill="#E6AD74" rx={1} />
    <Path d="M-16 -24L-10 -29H16L11 -24Z" fill="#F8CC95" />
    <Path d="M-6 -15V-24L0 -29H6L0 -24V-15Z" fill="#FFECB8" />
    <Path d="M-12 -6h12M-12 -3h6" stroke="#AE6940" strokeWidth={1.5} />
  </G>;
}
