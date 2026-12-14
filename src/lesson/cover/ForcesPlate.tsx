import { Circle, Ellipse, G, Path, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { mix } from '@/theme/levelColor';
import { font, type LevelColor } from '@/theme/tokens';
import { Travel } from './parts';

type Props = { color: LevelColor };

function Crate({ color: c, angled }: Props & { angled: boolean }) {
  const { palette: p } = useTheme();
  return <G>
    <Path d="M17 190H302L343 164H58Z" fill={c.soft} />
    <Path d="M17 190H302L343 164V169L303 196H17Z" fill={mix(c.soft, c.text, .27)} />
    <Path d="M82 187L120 162H262L221 187Z" fill={c.text} opacity={.22} />
    <Path d="M95 72H203V187H95Z" fill={c.face} />
    <Path d="M203 72L233 52V167L203 187Z" fill={c.side} />
    <Path d="M95 72L125 52H233L203 72Z" fill={c.inner} />
    <Path d="M110 86H189V171H110Z" fill={c.side} />
    <Path d="M110 86L189 171M189 86L110 171" stroke={c.inner} strokeWidth={11} />
    {[103, 195].map(x => [79, 179].map(y => <Circle key={x + ':' + y} cx={x} cy={y} r={2.6} fill={c.lip} />))}
    <Circle cx={218} cy={119} r={8} fill={c.lip} />
    {angled ? <G transform="rotate(-30 218 119)">
      <Path d="M218 119H352" stroke={p.muted} strokeWidth={9} strokeLinecap="round" />
      <Path d="M218 119H352" stroke={p.drawFillDark} strokeWidth={4} strokeDasharray="4 5" />
    </G> : <G>
      <Path d="M218 119H338M322 105L338 119L322 133M150 187H70M86 173L70 187L86 201"
        stroke={p.force} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <Text x={279} y={95} textAnchor="middle" fill={p.forceText} fontFamily={font.displaySemi} fontSize={22}>150 N</Text>
      <Text x={111} y={226} textAnchor="middle" fill={p.forceText} fontFamily={font.displaySemi} fontSize={22}>100 N</Text>
    </G>}
  </G>;
}

export function Pull({ color }: Props) { return <Crate color={color} angled />; }
export function Resultant({ color }: Props) { return <Crate color={color} angled={false} />; }

export function Lift({ color: c }: Props) {
  const { palette: p } = useTheme();
  return <G>
    <Path d="M57 217V38Q57 21 74 21H286Q303 21 303 38V217Z" fill={c.soft} />
    <Path d="M57 217V33Q57 21 69 21H291Q303 21 303 33V217" stroke={c.inner} strokeWidth={7} fill="none" />
    <Path d="M180 24V165" stroke={mix(c.soft,c.text,.36)} strokeWidth={2} />
    <Rect x={146} y={37} width={68} height={35} rx={7} fill={p.ink} />
    <Path d="M169 59L180 49L191 59" stroke={p.page} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    <Path d="M26 223L66 180H294L334 223Z" fill={p.drawFillDark} />
    <Path d="M26 223H334V229H26Z" fill={p.muted} />
    <Rect x={88} y={147} width={184} height={64} rx={16} fill={c.side} />
    <Path d="M116 101H244Q256 101 258 115L272 185Q275 201 257 201H103Q85 201 88 185L102 115Q104 101 116 101Z"
      fill={c.face} />
    <Path d="M134 148Q180 80 226 148Z" fill="#FFFFFF" />
    <Path d="M139 148Q180 87 221 148" stroke={c.lip} strokeWidth={8} strokeDasharray="2 7" fill="none" />
    <Path d="M180 147L191 122" stroke={c.lip} strokeWidth={4} strokeLinecap="round" />
    <Circle cx={180} cy={147} r={5} fill={c.lip} />
    <Path d="M106 165H255M104 174H257M102 183H259" stroke={c.inner} strokeWidth={3} strokeLinecap="round" />
  </G>;
}

export function PaperCase({ color: c }: Props) {
  const { palette: p } = useTheme();
  return <G>
    <Path d="M123 36V68M158 19V73M198 24V60M231 32V73"
      stroke={mix(c.soft,c.text,.55)} strokeWidth={4} strokeLinecap="round" />
    <Travel dy={57}>
      <Path d="M72 120L111 198Q180 230 249 198L288 120Z" fill={c.face} />
      {Array.from({ length: 11 }, (_, i) => {
        const a = i * Math.PI / 10;
        const x = Math.cos(a), y = Math.sin(a);
        return <Path key={i} d={'M' + (180 + x * 106) + ' ' + (120 + y * 31) + 'L' + (180 + x * 68) + ' ' + (198 + y * 16)}
          stroke={c.side} strokeWidth={i % 10 ? 7 : 3} />;
      })}
      <Ellipse cx={180} cy={120} rx={108} ry={32} fill={c.side} />
      <Ellipse cx={180} cy={128} rx={85} ry={20} fill={c.face} />
      <Ellipse cx={180} cy={120} rx={108} ry={32} stroke={c.inner} strokeWidth={6} strokeDasharray="2 8"
        strokeLinecap="round" fill="none" />
      <Path d="M45 177Q17 134 54 88M315 177Q343 134 306 88" stroke={p.faint} strokeWidth={3} strokeDasharray="7 9" fill="none" />
    </Travel>
  </G>;
}
