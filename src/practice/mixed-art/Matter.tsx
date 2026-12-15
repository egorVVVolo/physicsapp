import { Circle, Ellipse, G, Path, Rect, Text } from 'react-native-svg';
import { darkMaterial, font, material } from '@/theme/tokens';
import type { ArtProps } from './shared';

// Each turn has a darker return behind the front of the wire.
function coil(turns: number, pitch: number, r: number) {
  let front = '', back = '';
  for (let i = 0; i < turns; i++) {
    const x = pitch * i;
    front += `M${x} ${r} c-3 0 ${pitch / 2 - 3} ${-2 * r} ${pitch / 2} ${-2 * r}`;
    back += `M${x + pitch / 2} ${-r} c3 0 ${pitch / 2 + 3} ${2 * r} ${pitch / 2} ${2 * r}`;
  }
  return { front, back };
}

const hanger = coil(6, 9, 10);
const plunger = coil(8, 15, 17);
const surface = 'M20 75Q34 70 48 75T76 75T104 75T132 75T160 75T188 75T216 75T244 75T272 75T300 75';

export default function Matter({ lessonId, dark, ink, muted, accent, line, soft, paper }: ArtProps) {
  const m = dark ? darkMaterial : material;
  const label = { fontFamily: font.bodySemi, fontSize: 22, fill: ink } as const;

  switch (lessonId) {
    case 'density-upthrust':
      return <G strokeLinejoin="round" strokeLinecap="round">
        <Ellipse cx={160} cy={82} rx={144} ry={23} fill={m.water} />
        <Path d="M56 59H264L244 87H76Z" fill={accent} />
        <Path d="M56 59H264L246 79H74Z" fill={soft} fillOpacity={0.61} />
        <Path d="M56 59L72 51H248L264 59Z" fill={m.metal} />
        <Rect x={53} y={57} width={214} height={7} rx={3} fill={muted} />
        <Path d="M89 67V71M231 67V71" stroke={muted} strokeWidth={8} />
        <Path d="M114 25L136 12H206L184 25Z" fill={m.plastic} />
        <Path d="M184 25L206 12V47L184 60Z" fill={m.woodSide} />
        <Path d="M114 25H184V60H114Z" fill={m.wood} />
        <Path d="M122 30H176V55H122ZM122 30L176 55M122 55L176 30" stroke={m.plastic} strokeWidth={4} fill="none" />
        <Path d="M191 28L200 23" stroke={m.rubber} strokeWidth={4} />
        <Path d={surface + 'V87H20Z'}
          fill={m.water} fillOpacity={0.78} />
        <Path d={surface + 'M59 90H101M174 96H227'}
          fill="none" stroke={m.waterLine} strokeWidth={3} />
      </G>;

    case 'viscosity':
      // Both balls start at the same mark. Over equal times their travels are 3:1.
      return <G>
        {[39, 13].map((travel, i) => <G key={i} transform={`translate(${107 + 130 * i} 0)`}>
          <Text {...label} x={-55} y={62} textAnchor="middle">{i ? 'B' : 'A'}</Text>
          <Ellipse cx={0} cy={99} rx={43} ry={6} fill={line} />
          <Path d="M-31 13V90C-31 104 31 104 31 90V13" fill={soft} stroke={muted} strokeWidth={2} />
          <Path d="M-29 26V89C-29 101 29 101 29 89V26Z" fill={m.waterLine} />
          <Path d="M-29 26V89Q-22 98 18 95V26Z" fill={m.water} />
          <Ellipse cx={0} cy={26} rx={29} ry={5} fill={m.waterLine} />
          <Ellipse cx={0} cy={13} rx={31} ry={6} fill={paper} stroke={muted} strokeWidth={2} />
          <Path d="M-22 33V86" fill="none" stroke="#FFF" strokeOpacity={dark ? 0.3 : 0.72} strokeWidth={4} strokeLinecap="round" />
          <Path d="M-31 39H-23M23 39H31" stroke={muted} strokeWidth={2} />
          <Path d={`M0 39v${travel}`} stroke={muted} strokeWidth={2.5} strokeDasharray="2 6" />
          <Circle cx={0} cy={39 + travel} r={8} fill={accent} stroke={ink} strokeWidth={1.5} />
          <Circle cx={-2} cy={36 + travel} r={2.6} fill="#FFF" />
        </G>)}
      </G>;

    case 'hooke':
      return <G strokeLinecap="round" strokeLinejoin="round">
        <Rect x={57} y={5} width={206} height={8} rx={3} fill={m.metal} />
        <Path d="M60 13H260" stroke={muted} strokeWidth={3} />
        {[87, 233].map(x => <G key={x} transform={`translate(${x} 23) rotate(90)`} fill="none">
          <Path d="M-10 0H-5L0 10M54 10L59 0H68" stroke={muted} strokeWidth={3} />
          <Path d={hanger.back} stroke={m.metal} strokeWidth={3} />
          <Path d={hanger.front} stroke={accent} strokeWidth={3.5} />
        </G>)}
        <Rect x={74} y={89} width={172} height={11} rx={4} fill={m.metalSide} />
        <Rect x={74} y={89} width={172} height={5} rx={2} fill={m.metal} />
        <Path d="M124 53H143L150 44H172L179 53H196Q202 53 202 59V83Q202 89 196 89H124Q118 89 118 83V59Q118 53 124 53Z" fill={muted} />
        <Rect x={118} y={62} width={84} height={23} rx={3} fill={m.rubber} />
        <Rect x={125} y={49} width={12} height={5} rx={2} fill={accent} />
        <Circle cx={160} cy={70} r={18} fill={soft} stroke={m.metalSide} strokeWidth={3} />
        <Circle cx={160} cy={70} r={13} fill={accent} />
        <Circle cx={160} cy={70} r={8} fill={m.rubber} />
        <Circle cx={156} cy={65} r={3.5} fill="#FFF" />
      </G>;

    case 'young':
      // Crop out the supports: encode only diameter, never the unknown extension.
      return <G>
        {[3, 6].map((diameter, i) => <G key={i} transform={`translate(${107 + 130 * i} 0)`}>
          <Text {...label} x={-55} y={67} textAnchor="middle">{i ? 'B' : 'A'}</Text>
          <Path d="M0 0V39" stroke={muted} strokeWidth={diameter} />
          <Rect x={-7} y={30} width={14} height={11} rx={3} fill={m.metalSide} />
          <Path d="M-25 51H25L20 89H-20Z" fill="#FFC531" />
          <Path d="M-16 51H10L8 89H-12Z" fill="#FFE89B" />
          <Path d="M-8 55H2V84H-6Z" fill="#FFF7D6" />
          <Path d="M-24 51L-20 89H20L24 51" fill="none" stroke={muted} strokeWidth={3} />
          <Path d="M-14 37H14L31 49V54H-31V49Z" fill={accent} />
          <Path d="M-14 37H14L31 49H-31Z" fill={muted} />
          <Rect x={-26} y={87} width={52} height={10} rx={4} fill={muted} />
          <Rect x={-18} y={97} width={36} height={4} rx={2} fill={accent} />
        </G>)}
      </G>;

    case 'material-graphs':
      // Origin (32, 84), 24 per mm and 6 per N. Only the two measured points.
      return <G strokeLinecap="round" strokeLinejoin="round">
        <Path d="M32 6V84H305M27 12L32 6L37 12M299 79L305 84L299 89" stroke={muted} strokeWidth={2} fill="none" />
        <Text {...label} x={46} y={36}>F (N)</Text>
        <Text {...label} x={295} y={104} textAnchor="end">Extension (mm)</Text>
        <Path d="M32 48H200V84M32 12H272V84" stroke={line} strokeWidth={2} strokeDasharray="4 5" fill="none" />
        <Path d="M200 48L272 12" stroke={accent} strokeWidth={4} />
        <Circle cx={200} cy={48} r={6} fill={accent} />
        <Circle cx={272} cy={12} r={6} fill={accent} />
      </G>;

    case 'strain-energy':
      return <G strokeLinecap="round" strokeLinejoin="round">
        <Rect x={18} y={88} width={284} height={9} rx={4} fill={m.metal} />
        <Rect x={209} y={22} width={16} height={66} rx={4} fill={m.metalSide} />
        <Path d={plunger.back} transform="translate(80 56)" stroke={m.metalSide} strokeWidth={4} fill="none" />
        <Rect x={36} y={50} width={207} height={12} rx={2} fill={m.metal} />
        <Path d="M39 53H241" stroke={paper} strokeWidth={2} />
        <Path d={plunger.front} transform="translate(80 56)" stroke={accent} strokeWidth={5} fill="none" />
        <Path d="M72 73H80M200 73H211" stroke={accent} strokeWidth={4} />
        <Rect x={61} y={33} width={13} height={46} rx={3} fill={muted} />
        <Rect x={13} y={30} width={28} height={52} rx={11} fill={accent} />
        <Path d="M21 43V63" stroke={soft} strokeWidth={4} />
        <Rect x={234} y={40} width={11} height={32} rx={4} fill={muted} />
        <Circle cx={273} cy={61} r={27} fill={m.metalSide} />
        <Circle cx={270} cy={57} r={23} fill={m.metal} />
        <Ellipse cx={264} cy={49} rx={10} ry={6} fill="#FFF" />
      </G>;

    default: return null;
  }
}
