import { Circle, Ellipse, G, Path, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { mix } from '@/theme/levelColor';
import { font, soft, type LevelColor } from '@/theme/tokens';
import { Travel, Wheel } from './parts';

type Trolley = 'A' | 'B' | 'C';

function Cart({ id, spring = false }: { id: Trolley; spring?: boolean }) {
  // The lilac and teal paint follows the two bodies into the experiment.
  const { dark } = useTheme();
  const body = id === 'A' ? soft.A : soft.B;
  const shade = mix(body.edge, '#13192F', 0.19);
  const roof = mix(body.fill, '#FFFFFF', 0.46);
  return <G>
    <Ellipse cx={70} cy={-3} rx={74} ry={7} fill="#19243F" opacity={0.16} />
    {id !== 'C' && (spring ? <G>
      <Path d="M121 -42H139C149 -42 142 -58 148 -58S150 -26 156 -26S158 -58 164 -58S166 -26 172 -26S174 -42 180 -42H187"
        stroke={dark ? "#B7C7E0" : "#536484"} strokeWidth={4.5} fill="none" strokeLinecap="round" />
      <Rect x={182} y={-62} width={8} height={38} rx={4} fill={dark ? "#D5E0F2" : "#29354C"} />
    </G> : <G>
      <Path d="M131 -58Q144 -64 151 -55T164 -40Q172 -27 156 -23L130 -23Z" fill="#B5693F" />
      <Path d="M131 -58Q144 -64 151 -55T164 -40Q155 -34 147 -39T131 -34Z" fill="#EEB384" />
    </G>)}
    <Path d="M3 -57L21 -70H134Q139 -70 139 -65V-27L121 -13H3Z" fill={shade}/>
    <Path d="M3 -57L21 -70H134Q139 -70 139 -66L121 -53H2Z" fill={roof} />
    <Rect x={1} y={-57} width={122} height={43} rx={6} fill={body.fill} />
    <Path d="M4 -24H121V-18Q121 -14 116 -14H7Q3 -14 3 -18Z" fill={body.edge} />
    <Rect x={9} y={-52} width={37} height={4} rx={2} fill={roof} />
    <Path d="M134 -55L127 -50V-29L134 -34Z" fill={body.edge} />
    <Text x={62} y={-26} textAnchor="middle" fill="#1C2739" fontSize={30} fontFamily={font.display}>{id}</Text>
    <Wheel x={23} y={-15} r={15} />
    <Wheel x={99} y={-15} r={15} />
  </G>;
}

export function Wall({ color: c }: { color: LevelColor }) {
  const { palette: p } = useTheme();
  return <G>
    {[[61, 93], [37, 208]].map(([x, y], i) => <G key={i} transform={'translate(' + x + ' ' + y + ')'}>
      <Path d="M0 4H253L281 -17H28Z" fill={c.soft} />
      <Path d="M0 4H253V11H0Z" fill={mix(c.soft, c.text, .25)} />
      <Path d="M0 4H253" stroke={c.text} strokeWidth={2} />
      <Travel dx={26}>
        <Path d="M-8 -48H33M-1 -35H10M8 -22H27" stroke={c.text} strokeLinecap="round" strokeWidth={4} opacity={0.66} />
        <G transform="translate(43 0)"><Cart id={i === 0 ? 'A' : 'B'} spring={i === 0} /></G>
      </Travel>
      <Path d="M253 11V-64L281 -85V-10Z" fill={c.inner} />
      <Path d="M253 -64L281 -85H295L267 -64Z" fill={mix(c.inner, '#FFFFFF', .48)} />
      <Path d="M253 -64H267V11H253Z" fill={c.side} />
      <Path d="M267 -64L295 -85V-10L267 11Z" fill={c.face} />
      <Path d="M276 -27L286 -35M276 -38L286 -46M276 -49L286 -57" stroke={p.page} strokeWidth={3} opacity={.55} />
    </G>)}
  </G>;
}

export function Collision({ color: c }: { color: LevelColor }) {
  return <G>
    <Path d="M7 176H341L355 160H21Z" fill={c.soft} />
    <Path d="M7 176H341V184H7Z" fill={mix(c.soft, c.text, .25)} />
    <Path d="M7 176H341" stroke={c.text} strokeWidth={2} />
    <Travel dx={36}>
      <G transform="translate(41 173) scale(.8)"><Cart id="A" /></G>
      <Path d="M55 90H144M130 78L144 90L130 102" stroke={c.text} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Travel>
    <Travel dx={-24}>
      <G transform="translate(190 173)"><Cart id="C" /></G>
      <Path d="M289 80H230M244 68L230 80L244 92" stroke={c.text} strokeWidth={6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Travel>
  </G>;
}

export function Spanner({ color: c }: { color: LevelColor }) {
  const { palette: p } = useTheme();
  return <G>
    <G transform="translate(70 160)">
      <Circle r={54} fill={c.soft} />
      <Path d="M25 -18A40 40 0 1 0 35 25H205Q224 25 224 6T205 -12Z" fill={c.side} />
      <Path d="M32 -20A38 38 0 1 0 32 20L205 16Q223 16 223 0T205 -16Z" fill={c.face} />
      <Path d="M48 -10H201Q215 -10 215 0T201 10H48Z" fill={c.inner} />
      <Circle r={28} fill={c.lip} />
      <Path d="M-21 -12L0 -24L21 -12V12L0 24L-21 12Z" fill="#B3C2D7" />
      <Path d="M-21 -12L0 -24L21 -12L0 -16Z" fill="#F0F5FB" />
      <Path d="M21 -12V12L0 24V16L15 8V-8Z" fill="#879AB7" />
      <Circle r={11} fill="#43506A" />
    </G>
    <Path d="M270 160L166.1 100M191 98L166.1 100L177 122"
      stroke={p.force} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Path d="M203.33 105V140" stroke={p.page} strokeWidth={13} />
    <Path d="M203.33 160V40M189 57L203.33 40L217 57"
      stroke={p.force} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <Circle cx={270} cy={160} r={5} fill={p.force} />
    <Circle cx={203.33} cy={160} r={5} fill={p.force} />
  </G>;
}

export function Broom({ color: c }: { color: LevelColor }) {
  const { palette: p } = useTheme();
  return <G>
    <Ellipse cx={234} cy={194} ry={8} rx={63} fill={c.soft} />
    <Path d="M232 107L190 195H274Z" fill={p.drawFillDark} />
    <Path d="M232 107L236 195H274Z" fill={p.muted} />
    <Rect x={13} y={88} width={278} height={20} rx={10} fill={c.side} />
    <Rect x={13} y={88} width={278} height={14} rx={7} fill={c.face} />
    <Path d="M25 92H231" stroke={c.inner} strokeWidth={3} strokeLinecap="round" />
    <Path d="M274 69L342 42V154L274 127Z" fill={c.inner} />
    {Array.from({ length: 10 }, (_, i) =>
      <Path key={i} d={'M274 ' + (71 + i * 6) + 'L340 ' + (46 + i * 11.6)} stroke={c.face} strokeWidth={5} strokeLinecap="round" />)}
    <Rect x={265} y={66} width={24} height={64} rx={6} fill={c.side} />
    <Rect x={269} y={69} width={9} height={58} rx={4} fill={c.face} />
    <Path d="M232 40V82" stroke={p.muted} strokeWidth={3} strokeDasharray="4 5" />
  </G>;
}
