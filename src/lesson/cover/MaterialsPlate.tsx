import { Circle, Ellipse, G, Path, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, type LevelColor } from '@/theme/tokens';

type Props = { color: LevelColor };

export function Boat({ color: c }: Props) {
  const { palette: p, material: m } = useTheme();
  return <G>
    <Path d="M37 140H323V221H37Z" fill={m.water} />
    <Path d="M37 65V221H323V65" stroke={p.muted} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Path d="M149 49L171 36H226L204 49Z" fill="#CBD4E4" />
    <Path d="M204 49L226 36V95L204 107Z" fill="#566780" />
    <Rect x={149} y={49} width={55} height={59} fill="#92A4BE" />
    <Path d="M79 101L99 133Q121 171 145 171H215Q245 171 281 101Z" fill={c.face} />
    <Path d="M87 116H272L263 130H96Z" fill={c.inner} />
    <Path d="M99 135Q121 171 145 171H215Q245 171 261 135Z" fill={c.side} />
    <Path d="M37 140H323V185H37Z" fill={m.water} opacity={.55} />
    <Path d="M41 140H319" stroke={c.text} strokeWidth={3} />
    <Path d="M56 157H79M271 186H296M103 196H143" stroke={m.waterLine} strokeWidth={3} strokeLinecap="round" />
  </G>;
}

export function Tubes({ color: c }: Props) {
  return <G>
    {[110, 250].map((x, i) => <G key={x} transform={'translate(' + x + ' 0)'}>
      <Path d="M-46 60H46V179A46 46 0 0 1 -46 179Z" fill={c.soft} />
      <Ellipse cy={60} rx={46} ry={10} fill={c.inner} />
      <Path d="M-46 33V179A46 46 0 0 0 46 179V33" stroke={c.text} strokeWidth={4} fill="none" />
      <Ellipse cy={33} rx={46} ry={10} stroke={c.text} strokeWidth={4} fill="none" />
      <Path d="M-46 90H-28M-46 115H-36M-46 140H-36M-46 165H-28" stroke={c.text} strokeWidth={3} />
      <G transform={'translate(0 110) scale(' + (i + 1) + ')'}>
        <Circle r={13} fill="#677A92" />
        <Circle cx={-2} cy={-2} r={10} fill="#B2C2D5" />
        <Ellipse cx={-4} cy={-5} rx={4} ry={2.8} fill="#F0F5FB" />
      </G>
    </G>)}
  </G>;
}

function Load({ color: c }: Props) {
  return <G>
    <Rect x={-34} width={68} height={37} rx={6} fill={c.side} />
    <Rect x={-34} width={57} height={32} rx={6} fill={c.face} />
    <Path d="M-23 8H7" stroke={c.inner} strokeWidth={4} strokeLinecap="round" />
  </G>;
}

function Hang({ color: c, wire }: Props & { wire: boolean }) {
  const { palette: p } = useTheme();
  return <G>
    <Rect x={53} y={14} width={254} height={18} rx={5} fill={p.drawFillDark} />
    {[105, 255].map((x, i) => {
      // The spring is 10 cm relaxed and 16 cm under load. Wire B has
      // twice the original length and diameter of A. No extension revealed.
      const length = wire ? (i + 1) * 60 : i ? 144 : 90;
      return <G key={x} transform={'translate(' + x + ' 32)'}>
        {wire ? <Path d={'M0 0V' + length} stroke={p.muted} strokeWidth={4 * (i + 1)} /> :
          <G>
            <Path d={'M0 0V9' + Array.from({length: 9}, (_, j) =>
              'L' + (j % 2 ? 26 : -26) + ' ' + (9 + (j + 1) * (length - 18) / 10)).join('') +
              'L0 ' + (length - 9) + 'V' + length} stroke={c.text} strokeWidth={5} strokeLinejoin="round" fill="none" />
          </G>}
        {wire || i === 1 ? <G transform={'translate(0 ' + length + ')'}><Load color={c} /></G> :
          <Path d="M30 90H109" stroke={p.muted} strokeWidth={2} strokeDasharray="5 6" />}
      </G>;
    })}
    {wire && <G>
      <Circle cx={105} cy={218} r={11} fill={p.drawFillDark} stroke={p.muted} strokeWidth={3} />
      <Circle cx={255} cy={218} r={22} fill={p.drawFillDark} stroke={p.muted} strokeWidth={3} />
      <Path d="M94 218H116M233 218H277" stroke={p.muted} strokeWidth={2} />
    </G>}
  </G>;
}

export function Spring({ color }: Props) { return <Hang color={color} wire={false} />; }
export function Wire({ color }: Props) { return <Hang color={color} wire />; }

export function Graph({ color: c }: Props) {
  const { palette: p } = useTheme();
  return <G>
    <Path d="M53 51V204H330M45 62L53 51L61 62M319 196L330 204L319 212"
      stroke={p.draw} strokeWidth={3.5} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    <Path d="M103 129V204M53 129H103M303 54V204M53 54H303" stroke={p.lineStrong} strokeWidth={2.5} strokeDasharray="5 6" fill="none" />
    <Path d="M53 204L103 129L303 54" stroke={c.text} strokeWidth={6} fill="none" strokeLinecap="round" />
    <Circle cx={103} cy={129} r={6} fill={c.text} />
    <Circle cx={303} cy={54} r={10} fill={c.inner} stroke={c.text} strokeWidth={4} />
    <Text x={34} y={36} fontFamily={font.bodySemi} fontSize={21} fill={p.ink}>Stress</Text>
    <Text x={258} y={231} fontFamily={font.bodySemi} fontSize={21} fill={p.ink}>Strain</Text>
  </G>;
}

export function Compressed({ color: c }: Props) {
  const { palette: p } = useTheme();
  return <G>
    <Path d="M31 62V181H332" stroke={p.drawFillDark} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Path d="M39 132H54L61 99L75 165L89 99L103 165L117 99L131 165L145 99L152 132H172"
      stroke={c.text} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Circle cx={214} cy={132} r={42} fill={c.side} />
    <Circle cx={208} cy={126} r={35} fill={c.face} />
    <Ellipse cx={199} cy={110} rx={11} ry={8} fill={c.inner} />
    <Path d="M329 132H260M276 120L260 132L276 144" stroke={p.force} strokeWidth={6}
      strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Text x={269} y={100} fill={p.forceText} fontFamily={font.displaySemi} fontSize={22}>12 N</Text>
  </G>;
}
