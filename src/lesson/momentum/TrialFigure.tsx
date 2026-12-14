import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { ForceArrow, SheetScale } from '@/figures/draw';
import { Dim, HollowArrow } from '@/figures/kit';
import { Bearing, Cart, EndStop, Label, Plank, Rail, Stand } from '@/figures/momentum/LabKit';
import { Cargo } from '@/figures/momentum/BeamLoads';
import { fixed, signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { formatSetting, type Trial } from './trials';

import { useTween } from '@/figures/anim';
import { TurnArc } from '@/figures/turning';
import { measuredRun } from './observations';

const speed = (x: number) => x === 0 ? '0 m/s' : `${signed(x, 1)} m/s`;

function setup(t: Trial, value: number) {
  switch (t.kind) {
    case 'rebound': return `Right is positive. ${t.mass} kg moving at ${speed(t.u)}.`;
    case 'gates': return `Right is positive. A: ${t.a} kg, ${speed(t.u)}. B: ${t.b} kg, ${speed(t.w)}. Together: ${speed(t.v)}.`;
    case 'turn': return `Left: ${t.left} N down, ${t.d1} m from pivot. Right: ${fixed(value, 0)} N down, ${t.d2} m from pivot.`;
    case 'bridge': return `Uniform ${t.length} m beam weighing ${t.plank} N, supported at both ends. Crate: ${t.box} N.`;
  }
}

// Each experiment has its own moving quantity. The marks track the proposed
// setting; only the feedback compares it with the target.
export function TrialFigure({ t, value, observed = false }: { t: Trial; value: number; observed?: boolean }) {
  const { palette: p } = useTheme();
  const run = observed ? measuredRun(t, value) : null;
  const direction = run?.kind === 'turn' ? run.direction : undefined;
  const detail = run?.kind === 'turn' ? run.direction === 'balanced' ? ' The moments cancel.' : ` The bar starts ${run.direction}.`
    : run?.kind === 'bridge' ? ` Load cells: left ${fixed(run.left, 0)} newtons, right ${fixed(run.right, 0)} newtons, ${run.support} support: ${limitLabel(run.status)}.`
    : '';
  const description = `${setup(t, value)} ${t.caption}: ${formatSetting(t, value)}.${detail}`;
  return <View style={{ width: '100%', maxWidth: 430, aspectRatio: 340 / 188, alignSelf: 'center' }}
    testID={'experiment-' + t.kind} accessible accessibilityLabel={description} accessibilityRole="image">
    <SheetScale.Provider value={.84}>
      <Svg width="100%" height="100%" viewBox="0 0 340 188" aria-hidden>
        {t.kind === 'rebound' && <BounceExposure t={t} value={value} />}
        {t.kind === 'gates' && <GuideGate t={t} value={value} />}
        {t.kind === 'turn' && <StartTurning t={t} value={value} direction={direction} />}
        {t.kind === 'bridge' && <LoadBridge t={t} value={value} report={run?.kind === 'bridge' ? run : undefined} />}
      </Svg>
    </SheetScale.Provider>
  </View>;
}


function BounceExposure({ t, value }: { t: Trial & { kind: 'rebound' }; value: number }) {
  const { palette: p } = useTheme();
  const wall = 312, size = 1.29;
  const last = wall - size * 105 + value * 29;
  const arrowY = 52;
  return <>
    <Rail y={85} x={12} end={wall} slim />
    <EndStop x={wall} y={85} h={50} />
    <Cart rear={15} floor={85} facing={1} text={`${fixed(t.mass, 2)} kg`} buffer="spring" tone="A" scale={size} />
    <Label x={12} y={21} text={`Before: ${speed(t.u)}`} size={22} anchor="start" />
    <HollowArrow from={[165, arrowY]} to={[165 + 59 * t.u, arrowY]} color={p.ink} weight="track" />
    <Rail y={180} x={12} end={wall} slim />
    <EndStop x={wall} y={180} h={50} />
    <Cart rear={last} floor={180} facing={1} text={`${fixed(t.mass, 2)} kg`} buffer="spring" tone="A" scale={size} />
    <Label x={12} y={116} text={`After: ${speed(value)}`} size={22} anchor="start" />
    {value === 0 ? <Circle cx={95} cy={151} r={5} fill={p.ink} /> :
      <HollowArrow from={[112, 145]} to={[112 + value * 53, 145]} minLen={3} color={p.ink} weight="track" />}
  </>;
}

/** Two exposures of one experiment. The joined cart body is not a third
 * object: its painted halves carry the exact same masses as in the before shot. */
function GuideGate({ t, value }: { t: Trial & { kind: 'gates' }; value: number }) {
  const { palette: p } = useTheme();
  const zoom = 1.14;
  const joined = 60 + t.v * 22;
  const gap = 2 * 90 * zoom + 9 * zoom;
  return <>
    <Label x={73} y={22} text={speed(t.u)} size={22} />
    <Label x={267} y={22} text={speed(t.w)} size={22} />
    <Rail y={87} slim />
    <Cart rear={12} floor={87} facing={1} text={`A ${fixed(t.a, 1)} kg`} buffer="putty" tone="A" scale={zoom} />
    <Cart rear={328} floor={87} facing={-1} text={`B ${fixed(t.b, 1)} kg`} buffer="none" tone="B" scale={zoom} />
    <HollowArrow from={[130, 64]} to={[130 + t.u * 22, 64]} color={p.ink} minLen={3} weight="track" />
    <HollowArrow from={[221, 64]} to={[221 + t.w * 22, 64]} color={p.ink} minLen={3} weight="track" />
    <Label x={9} y={106} text="Stuck together" anchor="start" />
    <Label x={331} y={110} text={speed(t.v)} size={22} anchor="end" />
    <Rail y={157} slim />
    <Cart rear={joined} floor={157} facing={1} text={`A ${fixed(t.a, 1)} kg`}
      buffer="putty" squashed={6} tone="A" scale={zoom} />
    <Cart rear={joined + gap} floor={157} facing={-1} text={`B ${fixed(t.b, 1)} kg`} buffer="none" tone="B" scale={zoom} />
    <HollowArrow from={[joined + gap + 13, 135]} to={[joined + gap + 13 + t.v * 22, 135]} color={p.ink} minLen={3} weight="track" />
    <Label x={22} y={182} text="Δp" />
    <Path d="M56 178H316M186 171V185" stroke={p.label} strokeWidth={1.5} opacity={.65} />
    {value === 0 ? <Circle cx={186} cy={178} r={4} fill={p.ink} /> :
      <ForceArrow x1={186} y1={178} x2={186 + value * 130} y2={178} color={p.ink} />}
  </>;
}

type Turn = 'clockwise' | 'anticlockwise' | 'balanced';

/** An initial direction test. Travel is bounded by the apparatus, not a
 * prediction of the angle or the rate for that moment. */
function StartTurning({ t, value, direction }: { t: Trial & { kind: 'turn' }; value: number; direction?: Turn }) {
  const { palette: p } = useTheme();
  const target = direction === 'clockwise' ? 7 : direction === 'anticlockwise' ? -7 : 0;
  const shown = useTween(target, 0, 420);
  const a = shown * Math.PI / 180;
  const cy = 67;
  const cx = 170;
  const k = 440;
  return <G>
    <Dim a={[cx - t.d1 * k, 24]} b={[cx, 24]} text={`${fixed(t.d1, 2)} m`} />
    <Dim a={[cx, 24]} b={[cx + t.d2 * k, 24]} text={`${fixed(t.d2, 2)} m`} />
    <Stand x={cx} top={cy + 3} base={106} />
    <Path d="M25 92V112M316 92V112" stroke={p.label} strokeWidth={3} strokeLinecap="round" />
    <G transform={`rotate(${shown} ${cx} ${cy})`}>
      <Plank x={20} y={cy} width={298} thickness={22} />
    </G>
    <Bearing x={cx} y={cy} />
    {[-1, 1].map(side => {
      const arm = (side < 0 ? -t.d1 : t.d2) * k;
      const x = cx + arm * Math.cos(a);
      const y = cy + arm * Math.sin(a) + 6;
      const strength = side < 0 ? t.left : value;
      return <G key={side}>
        <Path d={`M${cx + arm} 30L${x} ${y - 10}`} strokeDasharray="2 3" stroke={p.label} strokeWidth={1.5} />
        <Circle cx={x} cy={y} r={3.5} fill={p.force} />
        {strength > 0 && <ForceArrow x1={x} y1={y} x2={x} y2={y + strength * 2.45} color={p.force} />}
        <Label x={x - side * 13} y={y + 31} text={`${fixed(strength, 0)} N`} size={20}
          color={p.forceText} anchor={side < 0 ? 'start' : 'end'} />
      </G>;
    })}
    {direction && <Label x={170} y={165} text={direction === 'balanced' ? 'No net turn' : `Starts ${direction}`} size={22} />}
    {direction && direction !== 'balanced' &&
      <TurnArc cx={cx} cy={cy + 1} r={42} from={direction === 'clockwise' ? 19 : 161}
        sweep={direction === 'clockwise' ? 125 : -125} color={p.ink} />}
  </G>;
}

type LoadReport = Extract<NonNullable<ReturnType<typeof measuredRun>>, { kind: 'bridge' }>;
const limitLabel = (state: LoadReport['status']) => state === 'over' ? 'Over limit' : state === 'limit' ? 'At limit' : 'Below limit';

function LoadBridge({ t, value, report }: { t: Trial & { kind: 'bridge' }; value: number; report?: LoadReport }) {
  const { palette: p } = useTheme();
  const x = 28 + value * 284 / t.length;
  const frame = p.lineStrong;
  const limitInk = report?.status === 'over' ? p.badText : p.ink;
  const total = t.plank + t.box;
  const leftFraction = useTween(report ? report.left / total : 0, 0, 410);
  const rightFraction = useTween(report ? report.right / total : 0, 0, 410);
  const load = (cx: number, part: number, amount: string, limited: boolean) => <G>
    <Rect x={cx - 52} y={131} width={104} height={8} rx={4} fill={p.drawFill} stroke={frame} />
    {report && <Rect x={cx - 52} y={131} width={104 * part} height={8} rx={4} fill={limited ? limitInk : p.force} />}
    {limited && <Path d={`M${cx - 52 + 104 * t.limit / total} 128v14`} stroke={p.ink} strokeWidth={2} />}
    <Label x={cx} y={164} text={amount} color={limited ? limitInk : p.ink} size={21} />
  </G>;
  return <>
    <Label x={170} y={20} text={`Uniform beam · ${t.plank} N`} />
    <Stand x={28} top={101} base={124} trestle />
    <Stand x={312} top={101} base={124} trestle />
    <Plank x={28} y={93} width={284} thickness={20} />
    <Cargo x={x} y={83} width={51} />
    <Label x={x} y={39} text={`${t.box} N`} size={22} />
    <ForceArrow x1={170} x2={170} y1={93} y2={124} color={p.force} />
    <Circle cx={170} cy={93} r={3.5} fill={p.force} />
    {load(80, leftFraction, report ? `L: ${fixed(report.left, 0)} N`
      : t.support === 'left' ? `Limit: ${t.limit} N` : 'Left scale', t.support === 'left')}
    {load(260, rightFraction, report ? `R: ${fixed(report.right, 0)} N`
      : t.support === 'right' ? `Limit: ${t.limit} N` : 'Right scale', t.support === 'right')}
    {report ? <Label x={t.support === 'left' ? 80 : 260} y={186} text={limitLabel(report.status)} color={limitInk} size={16} />
      : <Dim a={[28, 176]} b={[312, 176]} text={`${fixed(t.length, 1)} m`} />}
  </>;
}
