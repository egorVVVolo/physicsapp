import { Circle, G, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import type { LevelColor } from '@/theme/tokens';
import { Wheel } from './parts';

type Props = { color: LevelColor };

function Suitcase({ color: c }: Props) {
  return <G>
    <Path d="M-17 -111V-126H17V-111" stroke={c.lip} strokeWidth={7} strokeLinejoin="round" fill="none" />
    <Rect x={-43} y={-115} width={86} height={105} rx={13} fill={c.side} />
    <Rect x={-43} y={-115} width={73} height={105} rx={13} fill={c.face} />
    <Path d="M-27 -95V-30M-7 -95V-30M13 -95V-30" stroke={c.inner} strokeWidth={7} strokeLinecap="round" />
    <Wheel x={-26} y={-9} r={9} />
    <Wheel x={26} y={-9} r={9} />
  </G>;
}

export function Platform({ color: c }: Props) {
  const { palette: p } = useTheme();
  return <G>
    <Path d="M18 224H342" stroke={p.drawFillDark} strokeWidth={7} strokeLinecap="round" />
    <G transform="translate(82 209)"><Suitcase color={c} /></G>
    <G transform="translate(199 206) rotate(30)"><Suitcase color={c} /></G>
    <Path d="M82 83V10M70 23L82 10L94 23M262 97L272 79.8M264 81.9L272 79.8L274 88"
      stroke={p.force} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </G>;
}

export function Car({ color: c }: Props) {
  const { palette: p } = useTheme();
  return <G>
    <Path d="M17 186H344" stroke={p.drawFillDark} strokeWidth={7} strokeLinecap="round" />
    <Path d="M21 91H83M38 109H71M13 131H58" stroke={c.text} strokeWidth={5} strokeLinecap="round" opacity={0.65} />
    <Path d="M63 150L74 109Q76 101 93 98L127 76Q147 63 178 63H203Q220 63 241 81L270 107L310 116Q325 119 332 142L335 158H62Z"
      fill={c.face} />
    <Path d="M118 101L146 80Q154 74 174 74H183V104ZM194 74H204Q218 74 229 84L255 107L194 104Z" fill="#253248" />
    <Path d="M145 100L169 77H179L156 100ZM199 84L208 76H214L199 95Z" fill="#65748D" />
    <Path d="M66 144H331L335 158H62Z" fill={c.side} />
    <Path d="M150 123H164M201 123H215" stroke={c.side} strokeWidth={5} strokeLinecap="round" />
    <Path d="M296 119L315 123L326 136H313Z" fill="#FFFFF9" />
    <Wheel x={120} y={156} r={27} />
    <Wheel x={280} y={156} r={27} />
  </G>;
}

export function Cliff({ color: c }: Props) {
  const { palette: p, material: m } = useTheme();
  return <G>
    <Path d="M15 107H115L110 149L122 182L109 216H15Z" fill={m.wood} />
    <Path d="M15 107H116L110 149L118 167L82 148L69 121H15ZM49 216L35 155L68 173L80 216Z" fill={m.woodSide} />
    <Path d="M15 211Q32 197 49 211T83 211T117 211T151 211T185 211T219 211T253 211T287 211T321 211L345 205V231H15Z"
      fill={m.water} />
    <Path d="M15 211Q32 197 49 211T83 211T117 211T151 211T185 211T219 211T253 211T287 211T321 211L345 205"
      stroke={m.waterLine} strokeWidth={5} fill="none" />
    {[-45, 0, 45].map(a => <G key={a} transform={'translate(115 96) rotate(' + a + ')'}>
      <Path d="M10 0H110M95 -11L110 0L95 11" stroke={c.text} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </G>)}
    <Circle cx={115} cy={96} r={12} fill={p.draw} />
  </G>;
}

export function Bicycle({ color: c }: Props) {
  const { palette: p } = useTheme();
  return <G>
    <Path d="M18 206H343" stroke={p.drawFillDark} strokeLinecap="round" strokeWidth={6} />
    {[88, 269].map(x => <G key={x} transform={'translate(' + x + ' 148)'}>
      {[0, 30, 60, 90, 120, 150].map(angle =>
        <Path key={angle} d="M-52 0H52" transform={'rotate(' + angle + ')'} stroke={p.lineStrong} strokeWidth={2} />)}
      <Circle r={54} stroke={p.draw} strokeWidth={8} fill="none" />
      <Circle r={7} fill={p.draw} />
    </G>)}
    <Path d="M88 148L141 79H238L171 156L88 148M171 156L131 53M269 148L225 41"
      stroke={c.face} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Path d="M112 51H149M225 42H258Q276 42 276 59T260 75"
      fill="none" stroke={p.draw} strokeWidth={10} strokeLinejoin="round" strokeLinecap="round" />
    <Circle cx={171} cy={156} r={16} fill={c.soft} stroke={c.text} strokeWidth={4} />
    <Path d="M171 156L184 180H199" stroke={p.draw} strokeWidth={6} fill="none" strokeLinecap="round" />
    <Path d="M18 63H78M39 80H88M48 46H88" stroke={c.inner} strokeWidth={4} strokeLinecap="round" />
  </G>;
}
