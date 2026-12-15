import { Circle, Ellipse, G, Path, Rect, Text } from 'react-native-svg';
import { darkMaterial, font, material } from '../../theme/tokens';
import type { ArtProps } from './shared';

// Draw only the recorded interval. No extrapolation, zero-crossing marker,
// highlighted gradient or area: those are for the learner to reason about.
function Trace({ lessonId, muted, ink, accent, paper }: ArtProps) {
  const position = lessonId === 'position-graph';
  const [start, end, high, low] = position ? [2, 5, 8, -4] : [0, 4, 6, -2];
  const x = (t: number) => 66 + t * 182 / end;
  const y = (v: number) => 18 + (high - v) * 78 / (high - low);
  const zero = y(0);
  const text = { fill: ink, fontFamily: font.bodySemi, fontSize: 18, textAnchor: 'middle' } as const;
  const axis = { stroke: muted, fill: 'none', strokeWidth: 2 } as const;
  return <G>
    <Path d={`M66 6 V106 M60 ${zero} H267 M61 18 H66 M61 96 H66 M248 ${zero - 4} v8`} {...axis} />
    <Path d={`M66 18 H${x(start)} V${zero} M66 96 H248 V${zero}`}
      {...axis} strokeWidth={1.5} opacity={0.65} strokeDasharray="4 5" />
    <Text {...text} transform="translate(18 56) rotate(-90)" x={0} y={0}>{position ? 'x (m)' : 'v (m/s)'}</Text>
    <Text {...text} x={293} y={zero + 6}>t (s)</Text>
    <Text {...text} x={45} y={24}>{'+' + high}</Text>
    <Text {...text} x={45} y={zero + 5}>0</Text>
    <Text {...text} x={45} y={102}>{'−' + Math.abs(low)}</Text>
    {start > 0 && <G>
      <Path d={`M${x(start)} ${zero - 4} v8`} {...axis} />
      <Text {...text} x={x(start)} y={zero + 22}>{start}</Text>
    </G>}
    <Text {...text} x={248} y={zero - 9}>{end}</Text>
    <Path d={`M${x(start)} 18 L248 96`} stroke={accent} strokeWidth={4} />
    {[start, end].map(t => <Circle key={t} cx={x(t)} cy={y(t === start ? high : low)}
      r={5} fill={paper} stroke={accent} strokeWidth={3.5} />)}
  </G>;
}

export default function Motion(props: ArtProps) {
  const { lessonId, dark, ink, muted, accent, line, soft, paper } = props;
  const m = dark ? darkMaterial : material;
  const track = lessonId === 'constant-acceleration';
  const strong = track || lessonId === 'average-speed';
  const edge = { stroke: strong ? ink : dark ? muted : m.rubber, strokeWidth: strong ? 2.5 : 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const rule = { ...edge, fill: 'none' } as const;
  const wheel = (x: number) => <G key={x}>
    <Circle cx={x} cy={79} r={13} fill={track ? ink : m.rubber} stroke={track ? ink : muted} strokeWidth={1.5} />
    <Circle cx={x} cy={79} r={7} fill={track ? paper : m.metal} />
    <Circle cx={x} cy={79} r={3.5} fill={track ? muted : m.rubber} />
  </G>;
  const road = <Path d="M12 93 H308 M62 101 H191" {...rule} stroke={line} strokeWidth={4} />;
  switch (lessonId) {
    case 'position-graph':
    case 'velocity-graph':
      return <Trace {...props} />;

    case 'average-speed':
      return <G>
        <Path d="M10 55 H36 Q46 99 104 99 H216 Q274 99 284 55 H310 V106 H10 Z" fill={line} />
        <Path d="M10 55 H36 Q46 99 104 99 H216 Q274 99 284 55 H310" {...rule} stroke={muted} />
        <Ellipse cx={160} cy={98} rx={45} ry={5} fill={ink} opacity={0.16} />
        {[77, 243].map(x => <G key={x}>
          <Ellipse cx={x} cy={17} rx={45} ry={8} fill={soft} stroke={accent} strokeWidth={1.5} />
          <Path d={`M${x-39} 17 h78 M${x} 12 v19`} {...rule} strokeWidth={4} />
          <Rect x={x-9} y={24} width={18} height={13} fill={accent} rx={4} {...edge} />
        </G>)}
        <Path d="M77 34 L126 47 M243 34 L194 47 M130 52 L113 77 H102 M190 52 L207 77 H218" {...rule} strokeWidth={6} />
        <Path d="M117 39 Q126 26 160 26 T203 39 L195 57 H125 Z" fill={soft} {...edge} />
        <Path d="M118 40 H202 L195 56 H125 Z" fill={accent} {...edge} />
        <Rect x={144} y={50} width={32} height={26} rx={7} fill={ink} />
        <Circle cx={160} cy={63} r={9} fill={accent} stroke={paper} strokeWidth={3} />
        <Circle cx={157} cy={60} r={2.5} fill={paper} />
      </G>;

    case 'distance-direction':
      return <G>
        <Path d="M12 10 H308 V102 H12 Z" fill={m.water} />
        <Path d="M12 10 H308 M25 17 H60 M228 18 H273" {...rule} stroke={m.waterLine} />
        <Path d="M12 98 Q72 87 126 97 T212 96 Q236 80 255 93 Q274 80 308 95 V104 H12 Z" fill={m.plasticSide} />
        <Path d="M257 93 Q258 76 251 62 M256 78 Q237 76 235 62 M254 72 Q270 69 273 48 M269 62 Q285 61 288 49"
          {...rule} stroke={dark ? m.skinA : m.clothA} strokeWidth={6} />
        <Path d="M235 64 L228 59 M252 66 L258 57 M274 58 L267 47 M286 53 L295 51"
          {...rule} stroke={dark ? m.skinA : m.clothA} strokeWidth={4} />
        <Path d="M47 36 L79 48 L109 48 M52 78 L83 61 L110 55" {...rule} stroke={dark ? muted : m.rubber} strokeWidth={9} />
        <Path d="M26 17 L56 31 L51 42 L18 37 Q26 28 26 17 Z M19 80 L52 70 L59 81 L32 99 Q29 88 19 80 Z" fill={accent} {...edge} />
        <Path d="M94 41 Q128 31 153 38 L158 55 L103 62 Z" fill={dark ? m.metal : m.trousers} {...edge} />
        <Rect x={99} y={27} width={51} height={14} rx={7} fill={m.metal} {...edge} />
        <Path d="M111 28 V40 M137 28 V40" stroke={m.trousers} strokeWidth={4} />
        <Circle cx={163} cy={44} r={15} fill={m.rubber} stroke={dark ? m.metal : m.trousers} strokeWidth={2} />
        <Rect x={162} y={36} width={21} height={13} rx={5} fill={m.ball} {...edge} />
        <Path d="M142 49 L166 66 L191 56" {...rule} stroke={dark ? muted : m.trousers} strokeWidth={8} />
        <Rect x={187} y={43} width={21} height={18} rx={4} fill={accent} {...edge} />
        <Path d="M208 47 L217 43 V60 L208 56 Z" fill={ink} />
        <Circle cx={195} cy={52} r={3.5} fill={m.ball} />
        {[0, 1, 2].map(n => <Circle key={n} cx={188 + 10*n} cy={30 - n*6} r={2 + n} fill={paper} stroke={m.waterLine} strokeWidth={1.5} />)}
      </G>;

    case 'another-seat':
      return <G>
        <Path d="M12 76 H308 V94 Q181 110 12 96 Z" fill={m.water} />
        <Path d="M16 74 H304 M41 90 H113 M140 98 H195 M225 88 H274" {...rule} stroke={m.waterLine} />
        <Path d="M30 74 V29 M23 29 H37 M24 42 H36" {...rule} stroke={dark ? m.wood : m.woodSide} strokeWidth={5} />
        <Circle cx={136} cy={24} r={12} fill={m.skinA} {...edge} />
        <Path d="M123 25 Q123 9 136 10 Q146 10 151 19 L132 19 L128 25 Z" fill={m.hairA} stroke={dark ? muted : m.hairA} strokeWidth={1.5} />
        <Path d="M119 62 Q118 38 134 38 Q145 38 150 61 Z" {...edge} fill={m.clothA} />
        <Path d="M133 45 L163 48 L181 35" {...rule} stroke={m.clothA} strokeWidth={8} />
        <Path d="M53 51 Q131 69 216 48 L194 72 Q138 85 77 72 Z" fill={m.wood} {...edge} />
        <Path d="M67 61 Q140 77 203 59" {...rule} stroke={m.woodSide} strokeWidth={4} />
        <Path d="M192 17 L143 87" {...rule} stroke={dark ? muted : m.trousers} strokeWidth={4} />
        <Path d="M155 66 Q140 66 133 89 L146 95 Q164 76 155 66" fill={m.woodSide} {...edge} />
        <Path d="M260 44 V26 L282 33 L260 38" fill={accent} {...edge} />
        <Path d="M239 74 Q239 44 260 44 T281 74 Z" fill={m.ball} {...edge} />
        <Path d="M242 60 H278 L281 70 H239 Z" fill={accent} />
      </G>;

    case 'constant-acceleration':
      return <G>
        {road}
        {[39, 281].map(x => <G key={x}>
          <Path d={`M${x} 22 V90 M${x-14} 90 h28`} {...rule} strokeWidth={5} />
          <Rect x={x-11} y={20} width={22} height={29} rx={5} fill={soft} {...edge} />
          <Circle cx={x} cy={34} r={5} fill={accent} />
        </G>)}
        <Path d="M91 59 L113 53 L132 32 Q137 28 148 28 H174 L200 52 L224 59 Q235 62 235 78 H81 V68 Z"
          fill={accent} {...edge} />
        <Path d="M124 52 L140 35 H172 L191 52 Z" fill={paper} {...edge} />
        <Path d="M155 36 V52" {...rule} />
        <Path d="M90 63 H102 M218 65 H230" {...rule} stroke={m.ball} strokeWidth={4} />
        <Path d="M99 59 Q155 52 214 58" {...rule} stroke="#FFF" opacity={0.28} strokeWidth={4} />
        <Path d="M133 69 H177" {...rule} stroke={soft} />
        {[113, 201].map(wheel)}
      </G>;

    case 'measuring-g':
      return <G>
        <G transform="translate(255 32) rotate(-23)">
          <Circle cx={0} cy={0} r={19} fill={soft} stroke={accent} strokeWidth={2} />
          <Path d="M-19 -5 C-55 -4 -43 6 0 6 S55 -4 19 -5" {...rule} stroke={accent} strokeWidth={3} />
        </G>
        <Path d="M10 89 L56 52 L106 85 L145 75 L195 93 L273 65 L310 90 V102 H10 Z" fill={m.metal} />
        <Path d="M10 93 Q58 83 126 94 T222 91 L310 97 V106 H10 Z" fill={m.floor} />
        <Path d="M95 95 L113 18 H167 M82 95 H110" {...rule} strokeWidth={6} />
        <Rect x={126} y={9} width={55} height={21} rx={5} fill={accent} {...edge} />
        <Path d="M145 31 L133 44 M162 31 L174 44" {...rule} strokeWidth={6} />
        <Path d="M142 65 L149 53 L162 55 L167 66 L157 74 L146 73 Z" fill={m.plasticSide} {...edge} />
        <Path d="M145 64 L150 54 L161 56 L157 63 Z" fill={m.plastic} />
        <Path d="M194 96 V19 M194 35 H203 M194 51 H207 M194 67 H203 M194 83 H207" {...rule} stroke={muted} />
        <Ellipse cx={154} cy={94} rx={19} ry={3.5} fill={muted} opacity={0.4} />
      </G>;

    case 'adding-vectors':
      // Map view. Only the current has a direction here; no kayak heading is suggested.
      return <G>
        <Path d="M10 16 H307 V96 H10 Z" fill={m.water} />
        <Path d="M10 16 H307 M10 96 H307" {...rule} stroke={muted} />
        {[34, 56, 78].map((y, i) => <G key={y} transform={`translate(${i === 1 ? 93 : 119} ${y})`}>
          <Path d="M0 0 H106 M94 -7 L106 0 L94 7" {...rule} stroke={accent} strokeWidth={4} />
        </G>)}
        <Text x={45} y={43} textAnchor="middle" fill={ink} fontFamily={font.bodySemi} fontSize={18}>N</Text>
        <Path d="M45 51 L34 82 L45 76 L56 82 Z" fill={ink} />
        <Path d="M251 42 H281 M237 64 H265 M68 30 H89 M66 78 H93" {...rule} stroke={m.waterLine} />
      </G>;

    case 'one-clock':
      return <G>
        <Path d="M25 42 H144 V54 H25 Z" fill={m.wood} {...edge} />
        <Path d="M44 55 V96 M115 55 V96 M44 58 L115 95 M115 58 L44 95" {...rule} stroke={muted} strokeWidth={4} />
        <Path d="M13 98 H307" {...rule} stroke={line} strokeWidth={5} />
        <Circle cx={144} cy={25} r={16} fill={m.clothA} {...edge} />
        <Path d="M131 33 Q151 39 158 20 Q160 35 148 39 Q137 42 131 33" fill={m.rubber} opacity={0.23} />
        <Path d="M133 15 Q149 18 153 37 M129 28 Q149 32 156 14" {...rule} stroke={m.ball} />
        <Path d="M176 25 H253 M240 16 L253 25 L240 34" {...rule} stroke={accent} strokeWidth={4} />
      </G>;

    case 'motion-workout':
      return <G>
        {road}
        <Rect x={46} y={60} width={110} height={18} rx={5} fill={m.clothB} {...edge} />
        <Path d="M51 64 H150" stroke="#FFF" strokeWidth={3} opacity={0.4} />
        {[68, 133].map(wheel)}
        <Path d="M87 59 L102 41 L115 59 M26 66 H36 M16 77 H37" {...rule} />
        <Rect x={75} y={16} width={53} height={28} rx={5} fill={m.metal} {...edge} />
        <Path d="M128 25 L150 17 V44 L128 36 Z" fill={m.trousers} {...edge} />
        <Circle cx={88} cy={29} r={7} fill={m.rubber} />
        <Circle cx={86} cy={27} r={3} fill={m.waterLine} />
        <Path d="M258 91 V14 M245 91 H271" {...rule} strokeWidth={4} />
        <Path d="M260 15 H300 V43 H260 Z" fill={soft} {...edge} />
        <Path d="M260 15 H280 V29 H260 Z M280 29 H300 V43 H280 Z" fill={ink} />
      </G>;

    default: return null;
  }
}
