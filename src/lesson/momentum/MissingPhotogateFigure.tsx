import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useFrame } from '@/figures/anim';
import { Rail, face } from '@/figures/momentum/LabKit';
import { fixed } from '@/physics/format';
import { position } from '@/physics/kinematics';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, radius, stroke, touch } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

export type GateReading = { ms: number; dir: 'left' | 'right' };
export type GateRun = {
  flagMm: number; aKg: number; bKg: number;
  beforeA: GateReading; beforeB: GateReading; afterA: GateReading;
};
type TimingProps = { flagMm: number; reading: GateReading };
type Props = { run: GateRun; part?: 'camera' | 'readings' } & (
  | { stage: 'sealed'; predictedB?: never; afterB?: never }
  | { stage: 'prediction'; predictedB: number; afterB?: never }
  | { stage: 'observed'; afterB: GateReading; predictedB?: never }
);

const sign = (r: GateReading) => r.dir === 'left' ? -1 : 1;
// One flag crosses a fixed beam. mm/ms = m/s; only the camera supplies the sign.
const velocity = (mm: number, r: GateReading) => sign(r) * mm / r.ms;
const coast = (v: number, ms: number) => position(ms / 1000, { s0: 0, u: v, a: 0 });
const describe = (r: GateReading) => `${r.dir}, ${r.ms} milliseconds`;
const lineHeight = 23;
const boardWidth = 288;
const centre = boardWidth / 2;
const bumper = 27; // from the centre of a glider to its contact face
const startA = centre - bumper;
const startB = centre + bumper;

/** One finite, linear slow-motion clock. Edge inspection never changes an answer. */
function useFilm(atEnd: boolean) {
  const reduced = useReducedMotionPref();
  const [film, setFilm] = useState({ fraction: atEnd ? 1 : 0, playing: false });
  const point = (fraction: 0 | 1) => setFilm({ fraction, playing: false });
  useEffect(() => {
    if (reduced) setFilm(f => f.playing ? { fraction: 1, playing: false } : f);
  }, [reduced]);
  useFrame(film.playing && !reduced, dt => {
    setFilm(f => {
      if (!f.playing) return f;
      const fraction = Math.min(1, f.fraction + Math.max(0, dt) / 1.4);
      return { fraction, playing: fraction < 1 };
    });
  });
  const toggle = () => setFilm(f => ({ fraction: f.fraction === 1 ? 0 : f.fraction, playing: !f.playing }));
  const label = film.playing ? 'Pause' : film.fraction === 1 ? 'Replay' : film.fraction === 0 ? 'Play' : 'Resume';
  return { ...film, label, toggle, point, reduced };
}

function Control({ label, press, selected, hint }: { label: string; press: () => void; selected?: boolean; hint?: string }) {
  const { palette: p } = useTheme();
  const { fontScale } = useWindowDimensions();
  // Reserve the widest label, not the height of the text inside the button.
  // On 320pt a wrapped "First edge" used to widen, unwrap and shrink forever.
  const flexBasis = (selected === undefined ? 68 : 84) * fontScale + 12;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={press}
    accessibilityState={{ selected }} aria-pressed={selected}
    style={({ pressed }) => [s.control, { flexBasis, backgroundColor: pressed || selected ? p.selectBg : p.page,
      borderColor: selected ? p.select : p.lineStrong }]}>
    <Text style={[s.value, { color: selected ? p.forceText : p.ink }]}>{label}</Text>
  </Pressable>;
}

function Record({ label, children }: { label: string; children: ReactNode }) {
  const { palette: p } = useTheme();
  return <View style={[s.paper, { backgroundColor: p.paper }]} accessible
    accessibilityRole="image" accessibilityLabel={label} aria-label={label}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{children}</View>
  </View>;
}

/** Keep the scale and the camera fixed across stages. Captions grow into their own band. */
function Camera({ headline, height, caption, children }: {
  headline: string; height: number; caption?: string; children: ReactNode;
}) {
  const { palette: p } = useTheme();
  const { fontScale } = useWindowDimensions();
  const scale = Math.min(1.25, Math.max(1, fontScale));
  const line = lineHeight * scale;
  const total = height + (caption ? 2 : 1) * line;
  return <View style={{ width: '100%', aspectRatio: boardWidth / total }}>
    <Svg width="100%" height="100%" viewBox={`0 ${-line} ${boardWidth} ${total}`}>
      <SvgText x={10} y={-5} fill={p.ink} fontFamily={font.bodySemi} fontSize={16 * scale}>{headline}</SvgText>
      <SvgText x={boardWidth - 10} y={-5} textAnchor="end" fill={p.muted} fontFamily={font.bodySemi} fontSize={16 * scale}>Right is +</SvgText>
      {children}
      {caption && <SvgText x={centre} y={height + line - 5} textAnchor="middle" fill={p.muted}
        fontSize={16 * scale} fontFamily={font.bodyMedium}>{caption}</SvgText>}
    </Svg>
  </View>;
}

function Gate({ x, y, height }: { x: number; y: number; height: number }) {
  const { palette: p, level } = useTheme();
  return <G x={x} y={y}>
    <Rect x={-4} y={0} width={8} height={height} fill="#798CA3" />
    <Rect x={-3} y={0} width={3} height={height} fill="#CFDCEA" />
    <Rect x={-8} y={height - 5} width={16} height={5} rx={1} fill="#566581" />
    <Path d="M-9 -7L-5 -11H11V6L7 10H-9Z" fill="#8095AF" />
    <Rect x={-9} y={-8} width={17} height={18} rx={4} fill="#27344D" />
    <Circle r={6} fill={p.page} />
    <Circle r={4} fill={level(levelColors['momentum-moments']).text} />
    <Circle cx={-1} cy={-1} r={1.6} fill="white" opacity={.88} />
  </G>;
}

function Arrow({ x, y, dx }: { x: number; y: number; dx: number }) {
  const { palette: p } = useTheme();
  const head = Math.sign(dx) * Math.min(7, Math.abs(dx) / 2);
  const wing = Math.abs(head) * 0.8;
  return <G x={x} y={y}>
    <Circle r={2} fill={p.ink} />
    {dx !== 0 && <Path d={`M0 0H${dx}m${-head} ${-wing}l${head} ${wing}l${-head} ${wing}`}
      stroke={p.ink} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
  </G>;
}

function FlagClip({ flagMm, reading }: TimingProps) {
  const { palette: p, soft, level } = useTheme();
  const { fontScale } = useWindowDimensions();
  const film = useFilm(false);
  const elapsed = reading.ms * film.fraction;
  const timer = film.fraction === 1 ? reading.ms : Math.floor(elapsed);
  const span = 72;
  const edge = centre - sign(reading) * span / 2;
  const x = edge + coast(velocity(flagMm, reading), elapsed) * (1000 * span / flagMm);
  const passed = span * film.fraction;
  const size = 17 * Math.min(1.2, Math.max(1, fontScale));
  const lens = level(levelColors['momentum-moments']).text;
  const label = `The camera shows the glider moving ${reading.dir}. Right is positive. ` +
    `The flag is ${flagMm} millimetres long. The beam is blocked for ${reading.ms} milliseconds. ` +
    (film.playing ? 'Playing in slow motion.' : elapsed === 0 ? 'First edge at the beam. Timer starts.'
      : elapsed === reading.ms ? 'Last edge at the beam. Timer stops.' : `Paused at ${timer} milliseconds.`);
  return <View style={s.lab}>
    <Record label={label}>
      <Camera headline={`Blocked: ${timer}/${reading.ms} ms`} height={102}>
        <G y={4}>
          <Rail y={82} end={282} />
          <Gate x={centre} y={43} height={39} />
          <G x={x}>
            <Path d={`M${-span / 2} 20v8m0-4h${span}m0-4v8`} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
            <SvgText y={17} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={size}>{flagMm + ' mm'}</SvgText>
            <Rect x={-4} y={49} width={8} height={16} fill={soft.A.edge} />
            <Rect x={-span / 2} y={30} width={span} height={25} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={stroke.body} />
            {/* Mark only the part of the flag already past the beam. */}
            <Rect x={reading.dir === 'left' ? -span / 2 : span / 2 - passed} y={34} width={passed} height={17} fill={soft.A.edge} />
            <Path d="M-65 61L-58 57H67V74L62 80H-65Z" fill={face('A').side} />
            <Path d="M-65 61L-58 57H67L60 61Z" fill={face('A').top} />
            <Rect x={-65} y={61} width={126} height={17} rx={4} fill={face('A').fill} />
            <Path d="M-60 64H57" stroke="#FFFFFF" strokeOpacity={0.65} strokeWidth={stroke.body} strokeLinecap="round" />
            <Path d="M-63 76H58" stroke={face('A').edge} strokeWidth={4} />
            {[-52, 48].map(cx => <Circle key={cx} cx={cx} cy={69} r={2.5} fill={face('A').side} />)}
          </G>
          <Line x1={centre} x2={centre} y1={28} y2={58} stroke={lens} strokeWidth={stroke.body} strokeDasharray="3 2" />
          <Circle cx={centre} cy={43} r={4} stroke={p.page} strokeWidth={stroke.body} fill={lens} />
          <SvgText x={37} y={26} textAnchor="middle" fill={p.ink} fontSize={size} fontFamily={font.bodyMedium}>Video</SvgText>
          <Arrow x={37 - sign(reading) * 17} y={43} dx={sign(reading) * 34} />
        </G>
      </Camera>
    </Record>
    <View style={s.controls}>
      <Control label="First edge" hint="Show where timing starts." selected={film.fraction === 0} press={() => film.point(0)} />
      <Control label="Last edge" hint="Show where timing stops." selected={film.fraction === 1} press={() => film.point(1)} />
      {!film.reduced && <Control label={film.label} press={film.toggle} />}
    </View>
  </View>;
}

export function FlagTimingFigure(props: TimingProps) {
  return <FlagClip key={`${props.flagMm}/${props.reading.dir}/${props.reading.ms}`} {...props} />;
}

function Glider({ id, x, flag }: { id: 'A' | 'B'; x: number; flag: number }) {
  const { soft, material: m } = useTheme();
  const paint = face(id);
  return <G x={x}>
    <Rect x={-bumper} y={32} width={2 * bumper} height={12} rx={2} fill={m.rubber} stroke={soft.metal.edge} strokeWidth={stroke.thin} />
    <Rect x={-2} y={19} width={4} height={10} fill={paint.edge} />
    <Rect x={-flag / 2} y={14} width={flag} height={9} fill={paint.fill} stroke={paint.edge} strokeWidth={stroke.thin} />
    <Path d="M-24 27L-20 24H24V44L19 49H-24Z" fill={paint.side} />
    <Path d="M-24 27L-20 24H24L19 27Z" fill={paint.top} />
    <Rect x={-24} y={27} width={44} height={21} rx={3} fill={paint.fill} />
    <Path d="M-21 29H17" stroke="white" strokeOpacity={0.6} strokeWidth={stroke.thin} strokeLinecap="round" />
    <Path d="M-23 47H19" stroke={paint.edge} strokeWidth={3} />
    <SvgText y={43} x={-2} fill="#172335" textAnchor="middle" fontFamily={font.display} fontSize={21}>{id}</SvgText>
  </G>;
}

export function GatePreview({ flagMm }: { flagMm: number }) {
  const width = flagMm * pixelsPerMetre / 1000;
  return <Record label="Two gliders meet between timing gates. The camera records direction. Each flag passes through a light beam.">
    <Camera headline={`${flagMm} mm flags`} height={66}>
      <Rail y={51} end={282} slim />
      {[12, boardWidth - 12].map(x => <Gate key={x} x={x} y={18} height={33} />)}
      <Glider id="A" x={startA} flag={width} />
      <Glider id="B" x={startB} flag={width} />
    </Camera>
  </Record>;
}

function ReadingRow({ name, before, after, heading = false, measure }: {
  name: string; before: string; after: string; heading?: boolean; measure?: (compact: boolean) => void;
}) {
  const { palette: p } = useTheme();
  return <View style={s.row} onLayout={measure && (e => {
    // Measure the single heading line: web text zoom need not change the OS fontScale.
    const { width, height } = e.nativeEvent.layout;
    if (width && height) measure(width < height * 12);
  })}>
    {[name, before, after].map((cell, i) => <Text key={i} style={[s.value, { flex: [1, 1.08, 0.94][i],
      color: heading || cell === 'Sealed' || cell === '?' ? p.muted : p.ink,
      fontFamily: heading ? font.bodyMedium : font.bodySemi,
    }]}>{cell}</Text>)}
  </View>;
}

const clipMs = 100; // A short film *before* the first outgoing flag reaches a gate.
const pixelsPerMetre = 280;

// B is on the right, so the gap grows exactly when its signed velocity exceeds A's.
// Never turn a hypothesis (even an impossible one) into a measured path.
function hypothesis(vA: number, vB: number) {
  const direction = vB === 0 ? 'still' : vB < 0 ? 'left' : 'right';
  return {
    sign: Math.sign(vB),
    caption: `Predicted B: ${direction} · ${vB > vA ? 'Gap opens' : 'No gap'}`,
    description: `You predicted B would ${vB === 0 ? 'stay still' : 'move ' + direction}. ` +
      `At that speed, the gliders would ${vB > vA ? '' : 'not '}separate.`,
  };
}

function Experiment(props: Props) {
  const { run } = props;
  const { palette: p } = useTheme();
  const { width: screen, fontScale } = useWindowDimensions();
  const [compact, setCompact] = useState(Math.min(430, screen - 32) < 12 * lineHeight * fontScale);
  const film = useFilm(true);
  const observed = props.stage === 'observed' ? props.afterB : undefined;
  const elapsed = film.fraction * clipMs;
  const timer = Math.floor(elapsed);
  const vA = velocity(run.flagMm, run.afterA);
  const guess = props.stage === 'prediction' && Number.isFinite(props.predictedB) ? hypothesis(vA, props.predictedB) : undefined;
  const dxA = observed ? coast(vA, elapsed) * pixelsPerMetre : 0;
  const dxB = observed ? coast(velocity(run.flagMm, observed), elapsed) * pixelsPerMetre : 0;
  const flagWidth = run.flagMm * pixelsPerMetre / 1000;
  const order = run.afterA.dir === 'left' ? 'A then B' : 'B then A';
  const later = observed && (observed.dir === run.afterA.dir ? `Later at ${observed.dir} gate: ${order}`
    : `Later: A at ${run.afterA.dir} gate, B at ${observed.dir}`);
  const mass = (id: string, kg: number) => compact ? `${id} ${fixed(kg, 2)}` : `${id}  ${fixed(kg, 2)} kg`;
  const time = (r: GateReading) => (r.dir === 'left' ? '←' : '→') + (compact ? r.ms : ` ${r.ms} ms`);
  const label = `Right is positive. Each flag is ${run.flagMm} millimetres long. Video directions and beam blockage times. ` +
    `A starts on the left, ${fixed(run.aKg, 2)} kilograms. Before, ${describe(run.beforeA)}. After, ${describe(run.afterA)}. ` +
    `B starts on the right, ${fixed(run.bKg, 2)} kilograms. Before, ${describe(run.beforeB)}. After, ${observed ? describe(observed) : 'sealed'}.` +
    (observed ? ` After contact: ${film.playing ? 'playing in slow motion' : timer + ' milliseconds'}. ` +
      (run.afterA.dir === observed.dir ? `Later, ${order} pass the ${observed.dir} gate.` : later + '.')
      : guess ? ' ' + guess.description : '');
  const readings = <>
    <ReadingRow heading name={compact ? 'Mass' : 'Glider'} before="Before" after="After" measure={setCompact} />
    {compact && <ReadingRow heading name="(kg)" before="(ms)" after="(ms)" />}
    <ReadingRow name={mass('A', run.aKg)} before={time(run.beforeA)} after={time(run.afterA)} />
    <ReadingRow name={mass('B', run.bKg)} before={time(run.beforeB)} after={observed ? time(observed) : compact ? '?' : 'Sealed'} />
  </>;
  if (props.part === 'readings') return <View style={s.lab}>
    <Record label={`Photogate readings. A: ${run.aKg} kilograms; before ${describe(run.beforeA)}, after ${describe(run.afterA)}. `
      + `B: ${run.bKg} kilograms; before ${describe(run.beforeB)}, after ${observed ? describe(observed) : 'sealed'}.`}>
      {readings}
    </Record>
  </View>;
  return <View style={s.lab}>
    <Record label={label}>
      <Camera headline={`${run.flagMm} mm flags`} height={66} caption={later ?? guess?.caption}>
        <Rail y={51} end={282} slim />
        {[12, boardWidth - 12].map(x => <Gate key={x} x={x} y={18} height={33} />)}
        <Glider id="A" x={startA + dxA} flag={flagWidth} />
        <Glider id="B" x={startB + dxB} flag={flagWidth} />
        {observed && <>
          <Arrow x={startA} y={7} dx={dxA} />
          <Arrow x={startB} y={7} dx={dxB} />
        </>}
        {guess && <Arrow x={startB - guess.sign * 13} y={7} dx={guess.sign * 26} />}
      </Camera>
      {props.part !== 'camera' && readings}
    </Record>
    {observed && <View style={s.controls}>
      <Text style={[s.value, { flexGrow: 1, color: p.ink }]}>
        {`${fixed(timer / 1000, 3)} s${compact ? '' : ' after contact'}`}
      </Text>
      {film.reduced ? <Control label={film.fraction === 1 ? 'Start' : 'End'}
        hint={film.fraction === 1 ? 'Show the gliders at contact.' : 'Show the last frame.'}
        press={() => film.point(film.fraction === 1 ? 0 : 1)} />
        : <Control label={film.label} press={film.toggle} />}
    </View>}
  </View>;
}

/** A checked guess stays a hypothesis. Only an observed run accepts the fourth, independent reading. */
export function MissingPhotogateFigure(props: Props) {
  return <Experiment key={`${props.run.flagMm}/${props.stage}`} {...props} />;
}

const s = StyleSheet.create({
  lab: { width: '100%', maxWidth: 430, alignSelf: 'center', gap: 6 },
  paper: { borderRadius: radius.m, paddingVertical: 6 },
  row: { flexDirection: 'row' },
  value: { textAlign: 'center', fontFamily: font.bodySemi, fontSize: 18, lineHeight, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 },
  control: { flexGrow: 1, minWidth: touch, maxWidth: '100%', minHeight: touch, borderRadius: radius.s, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4, paddingVertical: 2 },
});
