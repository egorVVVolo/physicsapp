import { Platform, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors } from '@/theme/tokens';
import { useTween } from '@/figures/anim';
import { Bead, Block, Glass, LabLabel, Meniscus, Water } from '@/figures/FluidMaterials';
import { diagramLabel } from '@/figures/fluids-layout';
import { currentTrial, raftTrial, samples, type Experiment, type RaftTrial, type ReferenceFrame } from './workbench';

function Balance({ solved }: { solved: boolean }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  return <G>
    <Ellipse cx={132} cy={141} rx={114} ry={5} fill={p.ink} opacity={0.1} />
    <Path d="M37 106 H205 L265 76 H97Z" fill={m.metal} stroke={p.draw} strokeWidth={2} />
    <Path d="M37 106 H205 V137 H37Z M205 106 L265 76 V107 L205 137Z" fill={m.metalSide} stroke={p.draw} strokeWidth={2} />
    <Rect x={80} y={109} width={81} height={25} rx={4} fill={p.page} />
    <LabLabel x={121} y={128} text="32 g" strong size={24} />
    <Circle cx={181} cy={121} r={5} fill={p.draw} />
    <Block x={59} y={58} w={110} h={44} depth={53} wood />
    <Path d="M112 29 V20 M112 25 H222 M222 20 V29 M52 58 H42 M47 58 V102 M42 102 H52 M177 58 l-4 -9 M175 53 L228 26 M226 22 l4 9"
      stroke={p.label} strokeWidth={1.5} fill="none" />
    <LabLabel x={167} y={23} text="5 cm" size={20} strong />
    <LabLabel x={23} y={84} text="2 cm" size={19} strong />
    <LabLabel x={253} y={49} text="4 cm" size={20} strong />
    {solved && <G>
      <Block x={275} y={85} w={22} h={22} depth={13} wood />
      <LabLabel x={283} y={131} text="0.8 g" color={c.text} size={21} strong />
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
    <LabLabel x={123} y={58} text="5 × 4 cm" size={19} strong />
    <Meniscus {...can} />
    <Glass {...can} top={71} />
    <Path d="M186 84 l44 8 v6 l-44 -9Z" stroke={p.draw} strokeWidth={1.5} fill={p.line} />
    <Path d="M79 23 h-8 V119 h8 M72 87 H50 M72 119 H50 M54 87 V119" stroke={p.label} strokeWidth={1.5} fill="none" />
    <LabLabel x={38} y={60} text="6 cm" />
    <LabLabel x={27} y={109} text="2 cm" color={c.text} strong size={22} />
    <Water {...vial} />
    <Meniscus {...vial} />
    <Glass {...vial} top={102} />
    <Path d="M220 107 h9 M220 116 h6 M220 125 h9 M220 134 h6" stroke={p.label} strokeWidth={1.4} />
    <LabLabel x={250} y={66} text={solved ? '40 cm³' : '? cm³'} color={c.text} size={25} strong />
  </G>;
}

function Raft({ trial, applied }: { trial: RaftTrial; applied: boolean }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const h = 62;
  const target = h * raftTrial(trial).fraction;
  // Cargo meets the deck first. The box then settles under real load,
  // while the dashed mark shows where the old waterline met the hull.
  const t = useTween(trial === 'empty' ? 0 : 1, 0, 540);
  const loading = Math.min(1, t / 0.52);
  const draft = h / 2 + (target - h / 2) * Math.max(0, (t - 0.52) / 0.48);
  const draftText = Math.abs(draft - target) < 0.4 ? trial === 'empty' ? '½' : trial === 'cargo' ? '¾' : '100%'
    : `${Math.round(100 * draft / h)}%`;
  const tank = { x: 1, w: 318, surface: 82, bottom: 154 };
  const top = tank.surface - h + draft;
  const cargo = trial === 'limit' ? [83, 158] : applied ? [] : [117];
  return <G>
    <Water {...tank} />
    <Block x={80} y={top} w={150} h={h} depth={12} wood />

    {cargo.map((x, i) => {
      const y = top - 25 - 17 * (1 - loading);
      return <G key={i}>
        <Block x={x} y={y} w={70} h={25} />
        <Rect x={x + 8} y={y + 1} width={55} height={23} rx={3} fill={p.page} />
        <LabLabel x={x + 35} y={y + 18} text="60 g" size={21} strong />
      </G>;
    })}
    <Path d={`M84 ${top + h / 4} h16 m-16 ${h / 4} h22 m-22 ${h / 4} h16`} stroke={p.draw} strokeWidth={2} fill="none" />
    <Meniscus {...tank} />
    {trial !== 'empty' && <Path d={`M112 ${top + h / 2} H230`} stroke={p.ink} strokeWidth={1.6} strokeDasharray="4 4" />}
    <Path d={`M58 23 H68 V${top + h / 2 + 9} H78`} fill="none" stroke={p.draw} strokeWidth={1.6} />
    <LabLabel x={31} y={28} text="120 g" size={21} strong />
    <Path d={`M250 ${top} h6 v${h} h-6 M256 ${top + h / 4} h-5 m5 ${h / 4} h-7 m7 ${h / 4} h-5`}
      fill="none" stroke={p.draw} strokeWidth={1.5} />
    <Rect x={260} y={55} width={59} height={53} rx={6} fill={p.paper} />
    <LabLabel x={289} y={98} text={draftText} color={c.text} size={25} strong />
    <LabLabel x={289} y={68} text="under" color={p.label} size={16} />
  </G>;
}

function Current({ motion, solved }: { motion: ReturnType<typeof currentTrial>; solved: boolean }) {
  const { palette: p, level, material: m } = useTheme();
  const c = level(levelColors.fluids);
  const y = 73;
  const arrow = (x: number, v: number, color: string) => {
    const dy = 12 * v;
    const end = y + dy;
    const head = -Math.sign(dy) * 8;
    return v === 0
      ? <Circle cx={x} cy={y} r={6} stroke={color} strokeWidth={3} fill={p.page} />
      : <Path d={`M${x} ${y} V${end} l-7 ${head} m7 ${-head} l7 ${head}`}
          stroke={color} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
  };
  return <G>
    <Rect x={112} y={4} width={96} height={143} rx={11} fill={m.water} stroke={m.waterLine} strokeWidth={1.6} />
    <Path d="M123 16 V135 M197 16 V135" stroke={c.text} opacity={0.45} strokeWidth={1.3} strokeDasharray="3 5" />
    <Path d="M49 73 H129 M191 73 H271" stroke={p.label} strokeDasharray="3 5" strokeWidth={1.1} />
    {arrow(53, motion.bead, p.ink)}
    {arrow(267, motion.water, c.text)}
    <Bead x={160} y={73} r={24} />
    <LabLabel x={53} y={18} text="Bead" strong />
    <LabLabel x={267} y={18} text="Water" strong />
    <LabLabel x={53} y={149} text={`${Math.abs(motion.bead)} cm/s`} size={23} strong />
    <LabLabel x={267} y={149} text={`${Math.abs(motion.water)} cm/s`} size={23} strong color={c.text} />
    {solved && <>
      {motion.drag !== 'none' && <Path
        d={motion.drag === 'down' ? 'M160 101 v21 l-7 -7 m7 7 l7 -7' : 'M160 45 v-21 l-7 7 m7 -7 l7 7'}
        stroke={p.forceText} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
      <LabLabel x={160} y={144} size={20} text={motion.drag === 'none' ? 'No drag' : 'Drag'} color={p.forceText} strong />
    </>}
  </G>;
}

function Streams({ solved }: { solved: boolean }) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  return <G>
    <LabLabel x={80} y={24} text="A" strong size={24} />
    <LabLabel x={240} y={24} text="B" strong size={24} />
    <Line x1={160} y1={36} x2={160} y2={143} stroke={p.line} strokeWidth={1.4} />
    <Path d="M10 73 C60 73 66 44 108 44 H146 M10 103 C60 103 66 74 108 74 H146 M10 133 C60 133 66 104 108 104 H146
      M176 49 L304 129 M176 129 L304 49" stroke={c.text} fill="none" strokeWidth={4} strokeLinecap="round" />
    <Path d="M113 38 l9 6 l-9 6 M113 68 l9 6 l-9 6 M113 98 l9 6 l-9 6 M271 102 l5 10 l-12 -1 M271 76 l5 -10 l-12 1"
      stroke={c.text} fill="none" strokeWidth={3.6} strokeLinejoin="round" />
    {solved && <Circle cx={240} cy={89} r={16} fill="none" stroke={p.ink} strokeWidth={2.5} />}
  </G>;
}

function Micrometer({ solved }: { solved: boolean }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  return <G>
    <Path d="M20 20 H300 V43 H20Z M29 43 H61 V107 L45 128 L29 107Z M147 43 H178 V107 L162 128 L147 107Z"
      fill={m.metal} stroke={p.draw} strokeWidth={1.8} strokeLinejoin="round" />
    <Rect x={129} y={12} width={106} height={39} rx={5} fill={m.rubber} stroke={p.draw} strokeWidth={2} />
    <Rect x={136} y={17} width={92} height={27} rx={3} fill={p.page} />
    <LabLabel x={181} y={39} text="1.6 mm" size={23} strong />
    <Path d={Array.from({ length: 10 }, (_, i) => `M${63 + i * 7} 42 v${i % 5 === 0 ? -14 : -7}`).join(' ')}
      stroke={p.draw} strokeWidth={1.4} />
    <Bead x={104} y={91} r={43} />
    <Path d={solved ? 'M104 91 H147' : 'M61 91 H147'} stroke={p.ink} strokeWidth={2.2} />
    <Circle cx={104} cy={91} r={3.5} fill={p.ink} />
    {solved ? <G>
      <LabLabel x={242} y={84} text="Radius" color={p.label} />
      <LabLabel x={242} y={119} text="0.8 mm" size={25} strong color={c.text} />
    </G> : <LabLabel x={242} y={104} text="Diameter" size={21} color={p.label} />}
  </G>;
}

const velocityWords = (v: number) => v === 0 ? 'stationary' : `${Math.abs(v)} centimetres per second ${v > 0 ? 'down' : 'up'}`;

type LabVisual = { name: Experiment; solved: boolean; trial: RaftTrial; frame: ReferenceFrame; applied: boolean;
  setting: string };

export function BenchFigures({ name, solved, trial, frame, applied, setting }: LabVisual) {
  const width = Math.max(220, Math.min(380, useWindowDimensions().width - 32));
  const motion = currentTrial(frame, applied, setting);
  const box = raftTrial(trial);
  const label = name === 'flow' ? 'A has parallel curved lines. B has two straight lines crossing in an X.'
    : name === 'floating' ? `${trial === 'empty' ? 'No cargo aboard' : `${box.grams} grams aboard`}. At rest, ${Math.round(100 * box.fraction)} percent of the box is under water.`
    : name === 'viscosity' ? `${frame === 'bench' ? 'Seen from the bench' : 'Moving with the water'}. Bead: ${velocityWords(motion.bead)}. Water: ${velocityWords(motion.water)}.${solved ? motion.drag === 'none' ? ' No drag.' : ' Drag acts ' + motion.drag + '.' : ''}`
    : samples[name].observation;
  return <View style={{ width: '100%', alignItems: 'center' }}>
    <Svg width="100%" height={width * 156 / 320} viewBox="0 0 320 156" {...diagramLabel(Platform.OS, label)}>
      {name === 'density' && <Balance solved={solved} />}
      {name === 'upthrust' && <Overflow solved={solved} />}
      {name === 'floating' && <Raft key={trial} trial={trial} applied={applied} />}
      {name === 'viscosity' && <Current motion={motion} solved={solved} />}
      {name === 'flow' && <Streams solved={solved} />}
      {name === 'stokes' && <Micrometer solved={solved} />}
    </Svg>
  </View>;
}
