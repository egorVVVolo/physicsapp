import { Platform, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors } from '@/theme/tokens';
import { useTween } from '@/figures/anim';
import { Bead, Block, Glass, LabLabel, Meniscus, Water } from '@/figures/FluidMaterials';
import { diagramLabel } from '@/figures/fluids-layout';
import { draftFraction, samples, type Experiment } from './workbench';

function Balance({ solved }: { solved: boolean }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  return <G>
    <Ellipse cx={132} cy={141} rx={114} ry={5} fill={p.ink} opacity={0.1} />
    <Path d="M37 106 H205 L265 76 H97Z" fill={m.metal} stroke={p.draw} strokeWidth={2} />
    <Path d="M37 106 H205 V137 H37Z M205 106 L265 76 V107 L205 137Z" fill={m.metalSide} stroke={p.draw} strokeWidth={2} />
    <Rect x={80} y={109} width={81} height={25} rx={4} fill={p.page} />
    <LabLabel x={121} y={128} text="32 g" strong size={19} />
    <Circle cx={181} cy={121} r={5} fill={p.draw} />
    <Block x={59} y={58} w={110} h={44} depth={53} wood />
    <Path d="M112 29 V20 M112 25 H222 M222 20 V29 M52 58 H42 M47 58 V102 M42 102 H52 M177 58 l-4 -9 M175 53 L228 26 M226 22 l4 9"
      stroke={p.label} strokeWidth={1.5} fill="none" />
    <LabLabel x={167} y={18} text="5 cm" />
    <LabLabel x={22} y={84} text="2 cm" />
    <LabLabel x={251} y={49} text="4 cm" />
    {solved && <G>
      <Block x={275} y={85} w={22} h={22} depth={13} wood />
      <LabLabel x={283} y={131} text="0.8 g" color={c.text} strong />
    </G>}
  </G>;
}

function Overflow({ solved }: { solved: boolean }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const height = useTween(solved ? 36 : 0, solved ? 0 : undefined, 640);
  const can = { x: 60, w: 126, bottom: 143, surface: 87 };
  const vial = { x: 219, w: 40, bottom: 143, surface: 143 - height };
  return <G>
    <Water {...can} />
    <Block x={83} y={23} w={80} h={96} depth={18} />
    <Rect x={85} y={39} width={76} height={26} rx={3} fill={p.page} />
    <LabLabel x={123} y={58} text="5 × 4 cm" size={16} />
    <Meniscus {...can} />
    <Glass {...can} top={71} />
    <Path d="M186 84 l44 8 v6 l-44 -9Z" stroke={p.draw} strokeWidth={1.5} fill={p.line} />
    <Path d="M79 23 h-8 V119 h8 M72 87 H50 M72 119 H50 M54 87 V119" stroke={p.label} strokeWidth={1.5} fill="none" />
    <LabLabel x={38} y={60} text="6 cm" />
    <LabLabel x={27} y={109} text="2 cm" color={c.text} strong />
    <Water {...vial} />
    <Meniscus {...vial} />
    <Glass {...vial} top={102} />
    <Path d="M220 107 h9 M220 116 h6 M220 125 h9 M220 134 h6" stroke={p.label} strokeWidth={1.4} />
    <LabLabel x={250} y={66} text={solved ? '40 cm³' : '? cm³'} color={c.text} size={20} strong />
  </G>;
}

function Raft({ value }: { value: string }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const draft = useTween(80 * draftFraction(value), 40, 350);
  const top = 88 - 80 + draft;
  const tank = { x: 1, w: 313, surface: 88, bottom: 155 };
  return <G>
    <Water {...tank} />
    <Block x={80} y={top} w={150} h={80} depth={12} wood />

    {value && <Block x={117} y={top - 25} w={74} h={25} />}
    {!value && <Block x={117} y={6} w={74} h={25} />}
    <Rect x={126} y={value ? top - 24 : 7} width={56} height={23} rx={3} fill={p.page} />
    <LabLabel x={154} y={value ? top - 7 : 24} text="60 g" />
    <Path d={`M84 ${top + 20} h16 m-16 20 h22 m-22 20 h16`} stroke={p.draw} strokeWidth={2} />
    <Meniscus {...tank} />
    <Path d={`M58 23 H68 V${top + 47} H78`} fill="none" stroke={p.draw} strokeWidth={1.6} />
    <LabLabel x={31} y={28} text="120 g" />
    <Path d={`M250 ${top} h6 v80 h-6 M256 ${top + 20} h-5 m5 20 h-7 m7 20 h-5`}
      fill="none" stroke={p.draw} strokeWidth={1.5} />
    <LabLabel x={275} y={80} text={value === 'loaded' ? '¾' : value === 'cargo' ? '¼' : '½'} color={c.text} size={20} strong />
  </G>;
}

function Current({ solved }: { solved: boolean }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const channel = { x: 83, w: 146, bottom: 156, surface: 0 };
  return <G>
    <Water {...channel} />
    <Path d="M95 0 V156 M112 0 V156 M200 0 V156 M217 0 V156" stroke={c.main} strokeWidth={1.5} opacity={0.55} />
    <Path d="M89 46 l6 7 l6 -7 M106 89 l6 7 l6 -7 M194 46 l6 7 l6 -7 M211 89 l6 7 l6 -7"
      fill="none" stroke={c.text} strokeWidth={2.2} />
    <Circle cx={156} cy={24} r={16} stroke={p.draw} strokeWidth={1.4} fill="none" strokeDasharray="4 3" />
    <Bead x={156} y={92} r={16} />
    <Path d="M51 24 H132 M51 92 H132 M183 24 H250 M183 126 H250" stroke={p.label} strokeDasharray="3 4" strokeWidth={1.5} />
    <Path d="M61 24 V92 l-6 -8 m6 8 l6 -8 M246 24 V126 l-6 -8 m6 8 l6 -8"
      fill="none" stroke={p.draw} strokeWidth={2.2} strokeLinejoin="round" />
    <LabLabel x={30} y={49} text="Bead" />
    <LabLabel x={30} y={75} text="2 cm" />
    <LabLabel x={282} y={60} text="Fluid" />
    <LabLabel x={282} y={85} text="3 cm" />
    {solved && <Path d="M156 92 V126 l-7 -9 m7 9 l7 -9" fill="none" stroke={p.force} strokeWidth={3} strokeLinejoin="round" />}
    <LabLabel x={156} y={147} text="After 1 s" />
  </G>;
}

function Streams({ solved }: { solved: boolean }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  return <G>
    <LabLabel x={80} y={24} text="A" strong size={21} />
    <LabLabel x={240} y={24} text="B" strong size={21} />
    <Line x1={160} y1={36} x2={160} y2={143} stroke={p.line} strokeWidth={1.4} />
    <Path d="M10 73 C60 73 66 44 108 44 H146 M10 103 C60 103 66 74 108 74 H146 M10 133 C60 133 66 104 108 104 H146
      M176 49 L304 129 M176 129 L304 49" stroke={c.text} fill="none" strokeWidth={3} strokeLinecap="round" />
    <Path d="M113 38 l9 6 l-9 6 M113 68 l9 6 l-9 6 M113 98 l9 6 l-9 6 M271 102 l5 10 l-12 -1 M271 76 l5 -10 l-12 1"
      stroke={c.text} fill="none" strokeWidth={3} strokeLinejoin="round" />
    {solved && <Circle cx={240} cy={89} r={16} fill="none" stroke={p.ink} strokeWidth={2.5} />}
  </G>;
}

function Micrometer({ solved }: { solved: boolean }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  return <G>
    <Path d="M20 20 H300 V43 H20Z M29 43 H61 V107 L45 128 L29 107Z M147 43 H178 V107 L162 128 L147 107Z"
      fill={m.metal} stroke={p.draw} strokeWidth={1.8} strokeLinejoin="round" />
    <Rect x={135} y={12} width={93} height={39} rx={5} fill={m.rubber} stroke={p.draw} strokeWidth={2} />
    <Rect x={143} y={18} width={77} height={27} rx={3} fill={p.page} />
    <LabLabel x={181} y={38} text="1.6 mm" size={18} strong />
    <Path d={Array.from({ length: 10 }, (_, i) => `M${63 + i * 7} 42 v${i % 5 === 0 ? -14 : -7}`).join(' ')}
      stroke={p.draw} strokeWidth={1.4} />
    <Bead x={104} y={91} r={43} />
    <Path d={solved ? 'M104 91 H147' : 'M61 91 H147'} stroke={p.ink} strokeWidth={2.2} />
    <Circle cx={104} cy={91} r={3.5} fill={p.ink} />
    <LabLabel x={242} y={83} text={solved ? 'Radius' : 'Diameter'} color={p.label} />
    <LabLabel x={242} y={111} text={solved ? '0.8 mm' : '1.6 mm'} size={22} strong color={c.text} />
  </G>;
}

export function BenchFigures({ name, raw, solved }: { name: Experiment; raw: string; solved: boolean }) {
  const width = Math.max(220, Math.min(380, useWindowDimensions().width - 48));
  const value = solved ? 'loaded' : raw;
  const label = name === 'flow' ? 'A has parallel curved lines. B has two straight lines crossing in an X.'
    : name === 'floating' ? `Preview: ${draftFraction(value) * 100} percent submerged.${value ? '' : ' Load above the box.'}`
      : samples[name].observation;
  return <View style={{ width: '100%', alignItems: 'center' }}>
    <Svg width="100%" height={width * 156 / 320} viewBox="0 0 320 156" {...diagramLabel(Platform.OS, label)}>
      {name === 'density' && <Balance solved={solved} />}
      {name === 'upthrust' && <Overflow solved={solved} />}
      {name === 'floating' && <Raft value={value} />}
      {name === 'viscosity' && <Current solved={solved} />}
      {name === 'flow' && <Streams solved={solved} />}
      {name === 'stokes' && <Micrometer solved={solved} />}
    </Svg>
  </View>;
}
