import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import { darkMaterial, material } from '../../theme/tokens';
import type { ArtProps } from './shared';

// These pictures show the givens only. In particular no reaction arrows, centres of
// mass, post-release speeds or readings from the covered scale are drawn.
function Arrow({ x, y, length, angle = 0, color }: {
  x: number; y: number; length: number; angle?: number; color: string;
}) {
  return <G transform={`translate(${x} ${y}) rotate(${angle})`}>
    <Path d={`M0 0H${length - 9}`} stroke={color} strokeWidth={4} strokeLinecap="round" />
    <Path d={`M${length} 0l-14 -8v16Z`} fill={color} />
  </G>;
}

function Wheels({ left, right, y, rim }: { left: number; right: number; y: number; rim: string }) {
  return <G>
    {[left, right].map(x => <G key={x}>
      <Circle cx={x} cy={y} r={10} fill={material.rubber} stroke={rim} strokeWidth={1.5} />
      <Circle cx={x} cy={y} r={5} fill={material.metal} />
      <Circle cx={x} cy={y} r={2} fill={material.trousers} />
    </G>)}
  </G>;
}

// One cargo block per load unit. A cart and a sled share the same top deck.
function Carrier({ x, y, double, color, rim, sled = false }: {
  x: number; y: number; double: boolean; color: string; rim: string; sled?: boolean;
}) {
  const size = double ? 92 : 56;
  return <G transform={`translate(${x} ${y})`} strokeLinejoin="round">
    {sled ? <>
      <Path d={`M10 -20v16M${size - 10} -20v16`} stroke={rim} strokeWidth={5} />
      <Path d={`M-8 -2H${size - 4}q17 0 20 -13`} fill="none" stroke={rim} strokeLinecap="round" strokeWidth={4} />
    </> : <Wheels left={11} right={size - 11} y={-11} rim={rim} />}
    <Rect x={-3} y={-24} width={size + 6} height={9} rx={3} fill={rim} />
    {(double ? [9, 47] : [10]).map(offset => <G key={offset} transform={`translate(${offset} -54)`}>
      <Rect width={36} height={31} rx={5} fill={color} />
      <Path d="M1 4Q1 0 6 0H32Q36 0 36 4H1Z" fill="#FFFFFF" opacity={0.35} />
      <Path d="M28 0H31Q36 0 36 5V27Q36 31 32 31H2V25H28Z" fill="#142039" opacity={0.23} />
      <Rect x={8} width={6} height={31} fill="#FFFFFF" opacity={0.44} />
    </G>)}
  </G>;
}

function Football({ x, y }: { x: number; y: number }) {
  return <G transform={`translate(${x} ${y})`}>
    <Circle r={20} fill={material.ball} stroke={material.rubber} strokeWidth={2} />
    <Path d="M-1 -9L7 -3L4 6H-6L-9 -3ZM-8 -18L-1 -15L6 -19ZM14 -13L13 -5L20 0ZM15 13L7 12L4 19ZM-16 12L-9 12L-7 19ZM-19 -1L-14 -6L-15 -13Z"
      fill={material.rubber} />
    <Path d="M-1 -17V-8M-16 -7L-8 -3M6 -3L15 -7M-6 5L-10 14M4 5L9 14" stroke={material.rubber} strokeWidth={1.8} />
    <Path d="M-14 12Q11 18 17 -8Q23 3 12 14Q-2 24 -14 12" fill="#23375D" opacity={0.15} />
  </G>;
}

export default function Mechanics({ lessonId, dark, ink, muted, accent, line, soft, paper }: ArtProps) {
  const m = dark ? darkMaterial : material;
  const rail = { fill: 'none', stroke: muted, strokeWidth: 3, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const streak = { ...rail, stroke: m.waterLine, strokeWidth: 4 };
  switch (lessonId) {
    case 'free-body':
      return <G>
        <Path d="M23 97H298M38 104H281" {...rail} stroke={line} />
        <Path d="M22 33H52M6 48H43M29 63H52" {...streak} />
        <Path d="M92 14L110 5H148L133 14M104 5H155" {...rail} />
        <Wheels left={99} right={230} y={85} rim={muted} />
        <Path d="M62 75V30Q62 14 78 14H221Q245 14 256 32L273 58Q280 69 271 80H65Z" fill={m.clothB} />
        <Path d="M72 16H225Q243 16 252 30H62Q63 20 72 16Z" fill="#FFFFFF" opacity={0.22} />
        <Path d="M222 26H236Q243 26 249 35L265 59H222Z" fill={m.water} />
        <Rect x={74} y={27} width={36} height={32} rx={5} fill={m.water} />
        <Rect x={119} y={25} width={93} height={48} rx={5} fill={soft} />
        <Path d="M122 72H210M63 81H270" {...rail} strokeWidth={5} />
        <Path d="M155 44V39Q155 35 159 35H172Q176 35 176 39V44" {...rail} />
        <Rect x={134} y={42} width={63} height={28} rx={6} fill={m.clothA} />
        <Path d="M145 42V70M186 42V70" stroke={material.plastic} strokeWidth={5} />
        <Path d="M140 65H191" stroke="#1B2230" strokeWidth={4} opacity={0.22} />
        <Rect x={257} y={66} width={14} height={6} rx={3} fill={material.ball} />
      </G>;
    case 'f-ma':
      return <G>
        <Path d="M8 84H275M38 92H124M174 93H231" {...streak} />
        <Path d="M83 62H139M222 62H267" {...rail} />
        <Carrier x={30} y={81} double={false} color={m.clothA} rim={muted} sled />
        <Carrier x={136} y={81} double color={m.clothB} rim={muted} sled />
        <Arrow x={259} y={62} length={52} color={accent} />
      </G>;
    case 'normal-reaction':
      return <G>
        <Ellipse cx={160} cy={99} rx={114} ry={7} fill={line} />
        <Rect x={88} y={75} width={144} height={23} rx={8} fill={m.metalSide} />
        <Rect x={77} y={68} width={166} height={12} rx={6} fill={m.metal} />
        <Rect x={139} y={82} width={42} height={11} rx={3} fill={material.rubber} />
        <Path d="M117 68V35L129 28H204V62L192 68Z" fill={m.woodSide} />
        <Path d="M117 35L129 28H204L192 35Z" fill={material.plastic} />
        <Rect x={117} y={35} width={75} height={33} fill={m.wood} />
        <Path d="M117 53H192L204 46M154 68V35L166 28M160 31V11" {...rail} stroke={ink} />
        <Arrow x={160} y={29} length={25} angle={-90} color={accent} />
      </G>;
    case 'terminal-velocity':
      return <G>
        <Path d="M59 83Q46 66 46 49V32M81 86Q66 67 66 48M261 83Q274 66 274 49V32M239 86Q254 67 254 48" {...streak} />
        <Path d="M144 76L74 28M175 76L246 28M100 39L141 46M220 39L179 46" {...rail} strokeWidth={5} />
        <Path d="M73 12L132 39L121 53L64 25ZM247 12L188 39L199 53L256 25Z" fill={m.clothB} />
        <Path d="M65 25L122 53M255 25L198 53" {...rail} />
        <Path d="M145 18H175L191 76Q193 99 160 102Q127 99 129 76Z" fill={m.metal} />
        <Path d="M145 18H175L178 31H142Z" fill={m.metalSide} />
        <Path d="M129 75H191Q191 99 160 102Q129 99 129 75" fill={m.clothA} />
        <Circle cx={160} cy={53} r={14} fill={material.rubber} />
        <Circle cx={160} cy={53} r={10} fill={material.water} />
        <Path d="M135 86Q160 92 185 86" stroke="#FFFFFF" strokeWidth={3} fill="none" opacity={0.38} />
      </G>;
    case 'momentum':
      // The two arrow lengths encode +6 and −2 m/s, not the change.
      return <G>
        <Football x={51} y={28} />
        <Football x={213} y={84} />
        <Arrow x={82} y={28} length={150} color={ink} />
        <Arrow x={182} y={84} length={50} angle={180} color={ink} />
        <Path d="M259 9H290V58H261Z" fill={m.metal} />
        <Path d="M259 17H290M259 25H290" stroke={m.clothA} strokeWidth={4} />
        <Path d="M261 39Q277 53 292 45L297 67Q296 78 285 78H246Q232 78 232 69Q232 62 242 59L254 54Z"
          fill={m.clothB} />
        <Path d="M235 74H294M244 77V81M260 77V81M286 77V81" {...rail} strokeWidth={5} />
        <Path d="M253 54L260 60M260 49L267 55" stroke={material.ball} strokeWidth={3} strokeLinecap="round" />
      </G>;
    case 'collisions':
      // The pair is still moving together: no final velocity is indicated.
      return <G>
        <Path d="M16 91H304M60 100H113M192 100H273" {...streak} />
        <Path d="M92 56H110Q113 56 116 44T123 56T130 68T137 56T144 44T151 56T158 68T165 56H187" {...rail} />
        <Carrier x={48} y={88} double={false} color={m.clothA} rim={muted} />
        <Carrier x={178} y={88} double color={m.clothB} rim={muted} />
        <Arrow x={99} y={17} length={122} color={ink} />
      </G>;
    case 'moments':
      return <G>
        <Circle cx={160} cy={56} r={42} stroke={muted} strokeWidth={11} fill={paper} />
        <Path d="M125 48L160 56L195 48M160 56V95" stroke={m.metal} strokeWidth={12} fill="none" strokeLinejoin="round" />
        <Circle cx={160} cy={56} r={16} fill={m.metalSide} />
        <Circle cx={160} cy={56} r={8} fill={paper} />
        <Path d="M138 21Q160 7 182 21" stroke="#FFFFFF" strokeWidth={3.5} fill="none" opacity={0.45} />
        {[113, 207].map(x => <Circle key={x} cx={x} cy={56} r={6} fill={accent} stroke={paper} strokeWidth={2} />)}
        <Arrow x={113} y={56} length={49} color={accent} angle={-90} />
        <Arrow x={207} y={56} length={49} color={accent} angle={90} />
      </G>;
    case 'balance':
      // 240 drawing units for 3 m. Pivot 80 units from the cat, no centre mark.
      return <G>
        <Ellipse cx={127} cy={101} rx={51} ry={5} fill={line} />
        <Path d="M127 75L106 101H148Z" fill={m.metalSide} />
        <Circle cx={127} cy={85} r={4} fill={paper} />
        <Rect x={47} y={69} width={240} height={10} rx={2} fill={m.woodSide} />
        <Rect x={47} y={68} width={240} height={7} rx={2} fill={m.wood} />
        <Path d="M41 63Q18 71 16 53T8 37" stroke={m.woodSide} strokeWidth={8} fill="none" strokeLinecap="round" />
        <Path d="M38 64Q23 50 37 37H57Q71 49 59 66H46Z" fill={m.woodSide} />
        <Path d="M29 30L29 9L40 17Q48 15 55 17L66 8V30Q69 45 47 46Q25 45 29 30" fill={m.wood} />
        <Path d="M44 65Q36 47 47 45Q55 46 55 57V66Z" fill={material.plastic} />
        <Path d="M43 35H52L47 40Z" fill={material.rubber} />
        {[39, 55].map(x => <G key={x}>
          <Circle cx={x} cy={29} r={2.5} fill={material.rubber} />
        </G>)}
        <Ellipse cx={51} cy={65} rx={7} ry={3.5} fill={material.plastic} />
      </G>;
    case 'work':
      // Exactly 60 east and 80 north, with an independent westward fan force.
      return <G>
        <Path d="M75 96H135V16" stroke={muted} strokeWidth={24} strokeLinejoin="round" fill="none" />
        <Path d="M75 96H135V16" stroke={soft} strokeWidth={19} strokeLinejoin="round" fill="none" />
        <Path d="M103 90L109 96L103 102M129 43L135 37L141 43" {...rail} />
        <Ellipse cx={75} cy={97} rx={14} ry={12} fill={muted} />
        <Ellipse cx={75} cy={93} rx={14} ry={11} fill={m.metal} stroke={muted} strokeWidth={2} />
        <Arrow x={217} y={56} length={63} angle={180} color={accent} />
        <Path d="M211 31H180Q168 31 171 21M211 81H192Q180 81 182 91" {...streak} />
        <Path d="M237 39H259Q277 39 277 56Q277 73 259 73H237Z" fill={m.metalSide} />
        <Path d="M249 74V95M230 97H268" {...rail} strokeWidth={6} />
        <Path d="M236 55Q213 19 232 14Q246 14 236 55Q259 93 240 98Q226 98 236 55Z" fill={m.clothB} />
        <Circle cx={236} cy={56} r={8} fill={muted} />
      </G>;
    case 'ke-gpe':
      // Parallel lanes, with one and two mass blocks. No speed trails to spoil the comparison.
      return <G>
        <Path d="M23 51H297M23 105H297" {...rail} stroke={line} />
        <G transform="translate(53 4) scale(.82)">
          <Carrier x={102} y={55} double={false} color={dark ? '#E88786' : '#CA5154'} rim={muted} />
          <Carrier x={84} y={122} double color={accent} rim={muted} />
        </G>
      </G>;
    case 'conservation':
      return <G>
        <Path d="M17 101L300 9V100Z" fill={soft} />
        <Path d="M17 101L300 9" {...streak} />
        <Path d="M68 95L123 77M195 53L270 29" {...streak} strokeWidth={2} />
        <G transform="translate(117 69) rotate(-18) scale(.84)">
          <Path d="M-59 -10H-25M-46 -22H-9M-21 -31H-10" {...rail} />
          <Carrier x={0} y={0} double color={m.clothA} rim={muted} sled />
        </G>
      </G>;
    case 'power':
      return <G>
        <Path d="M62 6H258M62 18H258M74 17L93 7L112 17L131 7L150 17L169 7L188 17L207 7L226 17L245 7" {...rail} />
        <Path d="M144 18V40M86 18V42" {...rail} strokeWidth={8} />
        <Circle cx={144} cy={41} r={15} stroke={muted} strokeWidth={3} fill={m.metal} />
        <Circle cx={144} cy={41} r={5} fill={paper} />
        <Circle cx={86} cy={41} r={15} fill={m.clothA} />
        <Path d="M71 41Q71 26 86 26H144A16 16 0 0 1 160 42V53" {...rail} stroke={ink} />
        <Circle cx={86} cy={41} r={6} fill={paper} />
        <Path d="M160 49L170 67L191 70L176 85L179 106L160 96L141 106L144 85L129 70L150 67Z"
          fill={m.wood} stroke={m.woodSide} strokeWidth={2.5} strokeLinejoin="round" />
        <Path d="M160 52L160 78L133 71L151 68Z" fill={material.plastic} />
        <Path d="M160 78L187 71L175 84L178 104Z" fill={m.woodSide} />
        <Path d="M160 78V95L143 104Z" fill={m.woodSide} />
        <Path d="M104 90H52M214 90H264M91 102H33M229 102H287" {...rail} stroke={line} />
      </G>;
    default:
      return null;
  }
}
