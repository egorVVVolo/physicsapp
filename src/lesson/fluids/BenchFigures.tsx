import { Platform, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { levelColors } from '@/theme/tokens';
import { useTween } from '@/figures/anim';
import { Bead, Block, Glass, LabLabel, Meniscus, useFluidClip, Water } from '@/figures/FluidMaterials';
import { diagramLabel } from '@/figures/fluids-layout';
import {
  currentTrial, displacedCm3, raftReading, raftTrial, samples, spillTarget, towReference, tracerPaths, waxSample,
  type Experiment, type RaftTrial, type ReferenceFrame, type submittedTrial,
} from './workbench';

type Run = NonNullable<ReturnType<typeof submittedTrial>>;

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

function WaxScale({ cut }: { cut: boolean }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  const progress = useFluidClip({ playing: cut }, 'cut', 0.65);
  const t = cut ? progress / 0.65 : 0;
  // The cut mounts at t = 0 with all of the wax still on the pan.
  // Wait for the lift to finish before displaying the new measurements.
  const moving = cut && t < 1;
  const reading = waxSample(cut);
  const x = 50, third = 70;
  const span = third * (cut ? 1 : 3);
  return <G>
    <Ellipse cx={160} cy={149} rx={132} ry={5} fill={p.ink} opacity={0.10} />
    <Rect x={25} y={103} width={260} height={44} rx={9} fill={m.metal} stroke={p.draw} strokeWidth={2} />
    <Path d="M25 104 l12 -11 H297 l-12 11Z" fill={m.metalSide} stroke={p.draw} strokeWidth={1.6} />
    <Rect x={110} y={109} width={90} height={32} rx={5} fill={p.page} />
    <LabLabel x={155} y={133} text={moving ? '…' : reading.grams + ' g'} size={25} strong />
    <Circle cx={252} cy={124} r={6} fill={p.draw} />
    {cut ? <>
      <Rect x={x + third} y={52} width={2 * third} height={49} fill="none"
        stroke={p.label} strokeWidth={1.6} strokeDasharray="5 5" />
      {t < 1 && <G opacity={1 - t}>
        <Block x={x + third + t * 15} y={52 - t * 42} w={2 * third} h={49} depth={11} wood />
      </G>}
      <Block x={x} y={52} w={third} h={49} depth={11} wood />
    </> : <>
      <Block x={x} y={52} w={span} h={49} depth={11} wood />
      <Path d="M131 46.5 L120 52 V101" stroke={p.ink} strokeWidth={3} strokeDasharray="5 4" fill="none" />
    </>}
    {!moving && <G>
      <Path d={`M${x} 39 v-7 h${span} v7`} stroke={p.label} strokeWidth={2} fill="none" />
      <LabLabel x={x + span / 2} y={24} text={reading.cm3 + ' cm³'} size={22} strong color={c.text} />
    </G>}
  </G>;
}

function Overflow({ solved, applied, run }: {
  solved: boolean; applied: boolean; run?: Extract<Run, { kind: 'upthrust' }>;
}) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const reading = applied ? run?.volume : solved ? displacedCm3(2) : undefined;
  const t = useTween(reading === undefined ? 0 : 1, 0, 800);
  const can = { x: 70, w: 116, bottom: 143, surface: 87 };
  const scale = 0.43;
  const vial = { x: 215, w: 50, bottom: 143, surface: 143 - (reading ?? 0) * t * scale };
  const mark = vial.bottom - spillTarget * scale;
  // Keep the 5:6 front elevation. Use a smaller scale on the second run
  // so even the deepest setting has clearance above the can floor.
  const cm = applied ? 12 : 16;
  const base = can.surface + (applied ? (run?.depth ?? 0) * t : 2) * cm;
  const x = applied ? 95 : 85;
  return <G>
    <Water {...can} />
    <Block x={x} y={base - 6 * cm} w={5 * cm} h={6 * cm} depth={18} />
    <Path d={[1, 2, 3, 4, 5].map(i => `M${x + 2} ${base - cm * i} h12`).join(' ')}
      stroke={p.draw} strokeWidth={2} />
    {!applied && <G>
      <Path d="M81 23 h-6 V119 h6" stroke={p.label} strokeWidth={1.5} fill="none" />
      <LabLabel x={38} y={60} text="6 cm" />
    </G>}
    <Meniscus {...can} />
    <Glass {...can} top={71} />
    <Path d="M186 84 l44 8 v6 l-44 -9Z" stroke={p.draw} strokeWidth={1.5} fill={p.line} />
    {(!applied || run && t === 1) && <G>
      <Path d={`M${x} 87 H78 V${base} H${x}`} stroke={p.label} strokeWidth={1.7} fill="none" />
      <LabLabel x={32} y={(base + 87) / 2 + 6} text={`${run?.depth ?? 2} cm`} color={c.text} strong size={20} />
    </G>}
    {t > 0 && t < 0.98 && <Path d={`M229 95 Q239 96 239 ${vial.surface}`} fill="none" stroke={c.text} strokeWidth={3} />}
    <Water {...vial} />
    <Meniscus {...vial} />
    <Glass {...vial} top={100} />
    <Path d={[1, 2, 3, 4].map(i => `M216 ${143 - i * 20 * scale} h8`).join(' ')}
      stroke={p.label} strokeWidth={1.5} />
    {applied && <G>
      <Path d={`M208 ${mark} H272`} stroke={p.ink} strokeDasharray="5 3" strokeWidth={2} />
      <Path d={`M273 ${mark} l10 -6 v12Z`} fill={p.ink} />
    </G>}
    <LabLabel x={246} y={66} text={`${t === 1 ? reading : '?'} cm³`} color={c.text} size={25} strong />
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
    <LabLabel x={289} y={98} text={draftText} color={c.text} size={draftText.length > 3 ? 19 : 25} strong />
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
    <LabLabel x={80} y={24} text="Bend" strong size={22} />
    <LabLabel x={240} y={24} text="Crossing" strong size={22} />
    <Line x1={160} y1={36} x2={160} y2={143} stroke={p.line} strokeWidth={1.4} />
    <Path d="M10 73 C60 73 66 44 108 44 H146 M10 103 C60 103 66 74 108 74 H146 M10 133 C60 133 66 104 108 104 H146
      M176 49 L304 129 M176 129 L304 49" stroke={c.text} fill="none" strokeWidth={4} strokeLinecap="round" />
    <Path d="M113 38 l9 6 l-9 6 M113 68 l9 6 l-9 6 M113 98 l9 6 l-9 6 M271 102 l5 10 l-12 -1 M271 76 l5 -10 l-12 1"
      stroke={c.text} fill="none" strokeWidth={3.6} strokeLinejoin="round" />
    {solved && <Circle cx={240} cy={89} r={16} fill="none" stroke={p.ink} strokeWidth={2.5} />}
  </G>;
}

// A recording of the previous release, not a second current. The two
// trajectories share a point but not a time. Never show the second trace
// before the learner releases the dye, including under reduced motion.
function Tracer({ released }: { released: boolean }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  const { north, east } = tracerPaths;
  const elapsed = useFluidClip({ playing: released }, 'release', 0.9);
  const y = north.from.y + (north.to.y - north.from.y) * (released ? elapsed / 0.9 : 0);
  return <G>
    <Rect x={3} y={4} width={314} height={148} rx={18} fill={m.water} stroke={m.waterLine} strokeWidth={2} />
    <LabLabel x={70} y={58} text="Earlier" color={c.text} size={21} strong />
    <Path d={`M${east.from.x} ${east.from.y} H${east.to.x}`} fill="none" stroke={c.text} strokeWidth={4}
      strokeLinecap="round" strokeDasharray="9 8" />
    <Path d="M282 68 l11 10 -11 10" stroke={c.text} strokeWidth={4} fill="none" strokeLinecap="round" />
    <LabLabel x={224} y={139} text="Now" size={21} strong />
    <Path d="M258 139 V111 m-8 9 l8 -9 8 9" stroke={p.ink} strokeWidth={3.5} fill="none" strokeLinecap="round" />
    {released && <Line x1={north.from.x} y1={north.from.y} x2={north.to.x} y2={y} stroke={p.ink} strokeWidth={4} />}
    {y <= east.from.y && <Circle cx={north.from.x} cy={east.from.y} r={14} stroke={p.ink} strokeWidth={2.5} fill="none" />}
    <Circle cx={north.from.x} cy={y} r={9} stroke={p.page} strokeWidth={2} fill={p.ink} />
  </G>;
}

function Calliper({ solved }: { solved: boolean }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  // Retract the left half once so the measured width becomes the radius.
  const elapsed = useFluidClip({ playing: solved }, 'radius', 0.36);
  const x = solved ? 104 - 43 * (1 - elapsed / 0.36) ** 2 : 61;
  return <G>
    <Path d="M20 20 H300 V43 H20Z M29 43 H61 V107 L45 128 L29 107Z M147 43 H178 V107 L162 128 L147 107Z"
      fill={m.metal} stroke={p.draw} strokeWidth={1.8} strokeLinejoin="round" />
    <Rect x={129} y={12} width={106} height={39} rx={5} fill={m.rubber} stroke={p.draw} strokeWidth={2} />
    <Rect x={136} y={17} width={92} height={27} rx={3} fill={p.page} />
    <LabLabel x={181} y={39} text="1.6 mm" size={23} strong />
    <Path d={Array.from({ length: 10 }, (_, i) => `M${63 + i * 7} 42 v${i % 5 === 0 ? -14 : -7}`).join(' ')}
      stroke={p.draw} strokeWidth={1.4} />
    <Bead x={104} y={91} r={43} />
    <Line x1={x} x2={147} y1={91} y2={91} stroke={m.rubber} strokeWidth={2.6} />
    <Circle cx={104} cy={91} r={3.5} fill={m.rubber} />
    {solved ? <G>
      <LabLabel x={242} y={84} text="Radius" color={p.label} />
      <LabLabel x={242} y={119} text="0.8 mm" size={25} strong color={c.text} />
    </G> : <LabLabel x={242} y={104} text="Diameter" size={21} color={p.label} />}
  </G>;
}

// Compare equal half-second exposures, at a constant 24 diagram units/mm.
// The motor prescribes each speed; neither bead is falling freely.
function Tow({ run }: { run?: Extract<Run, { kind: 'stokes' }> }) {
  const { palette: p, material: m, level } = useTheme();
  const c = level(levelColors.fluids);
  const clip = useFluidClip({ playing: !!run }, run?.value ?? 'ready', 0.5);
  const elapsed = run ? clip : 0;
  return <G>
    {[towReference, run].map((bead, index) => {
      const start = 32;
      const r = 24 * (bead?.radius ?? towReference.radius / 2);
      const x = start + 24 * (bead?.speed ?? 0) * elapsed;
      return <G key={index} y={index * 80 + 38}>
        <Rect x={1} y={-34} width={182} height={68} rx={9} fill={m.water} />
        {run && <>
          <Circle cx={start} cy={0} r={r} fill="none" stroke={p.label} strokeDasharray="3 4" strokeWidth={1.6} />
          <Path d={`M${start} 0 H${x}`} stroke={c.text} strokeWidth={3} strokeLinecap="round" />
        </>}
        <Bead x={x} y={0} r={r} />
        <LabLabel x={252} y={-11} text={bead ? `${bead.speed} mm/s` : 'Your speed'} color={p.label} size={19} />
        <LabLabel x={252} y={22} text={bead ? `${bead.force.toFixed(1)} μN` : '? μN'} color={c.text} size={24} strong />
      </G>;
    })}
  </G>;
}

const velocityWords = (v: number) => v === 0 ? 'stationary'
  : `${Math.abs(v)} ${Math.abs(v) === 1 ? 'centimetre' : 'centimetres'} per second ${v > 0 ? 'down' : 'up'}`;

type LabVisual = { name: Experiment; solved: boolean; trial: RaftTrial; frame: ReferenceFrame; applied: boolean; after: boolean;
  setting: string; run?: Run };

export function BenchFigures({ name, solved, trial, frame, applied, setting, run, after }: LabVisual) {
  const width = Math.max(220, Math.min(380, useWindowDimensions().width - 32));
  const motion = currentTrial(frame, applied, setting);
  const spill = run?.kind === 'upthrust' ? run : undefined;
  const tow = run?.kind === 'stokes' ? run : undefined;
  const changed = after && !!run;
  const wax = waxSample(changed);
  const label = name === 'density' && applied ? `${changed ? 'One third of the wax' : 'Whole wax bar, marked at one third'}. ${wax.grams} grams. ${wax.cm3} cubic centimetres.`
    : name === 'flow' && applied ? 'Dashed recording: the first drop moved right. ' +
      (changed ? 'The second passed the same point later, moving upwards.' : 'The new drop is below the old trail. The current now flows up.')
    : name === 'flow' ? 'Bend: parallel curved lines. Crossing: two straight lines forming an X.'
    : name === 'floating' ? raftReading(trial, applied)
    : name === 'upthrust' && applied ? `Full can. Mark at ${spillTarget} cubic centimetres.` +
      (spill ? ` Depth ${spill.depth} centimetres. Collected ${spill.volume} cubic centimetres.` : '')
    : name === 'stokes' && applied ? `At ${towReference.speed} millimetres per second the original bead has ${towReference.force.toFixed(1)} micronewtons of drag.` +
      (tow ? ` The smaller bead at ${tow.speed} millimetres per second has ${tow.force.toFixed(1)} micronewtons of drag.` : '')
    : name === 'viscosity' ? `${frame === 'bench' ? 'Seen from the bench' : 'Moving with the water'}. Bead: ${velocityWords(motion.bead)}. Water: ${velocityWords(motion.water)}.${solved ? motion.drag === 'none' ? ' No drag.' : ' Drag acts ' + motion.drag + '.' : ''}`
    : name === 'stokes' && solved ? samples.stokes.instrument + ' The radius is 0.8 millimetres.'
    : samples[name].instrument;
  return <View style={{ width: '100%', alignItems: 'center' }}>
    <Svg width="100%" height={width * 156 / 320} viewBox="0 0 320 156" {...diagramLabel(Platform.OS, label)}>
      {name === 'density' && (applied ? <WaxScale key={String(changed)} cut={changed} /> : <Balance solved={solved} />)}
      {name === 'upthrust' && <Overflow key={spill?.value} solved={solved} applied={applied} run={spill} />}
      {name === 'floating' && <Raft key={trial} trial={trial} applied={applied} />}
      {name === 'viscosity' && <Current motion={motion} solved={solved} />}
      {name === 'flow' && (applied ? <Tracer key={String(changed)} released={changed} /> : <Streams solved={solved} />)}
      {name === 'stokes' && (applied ? <Tow key={tow?.value} run={tow} /> : <Calliper solved={solved} />)}
    </Svg>
  </View>;
}
