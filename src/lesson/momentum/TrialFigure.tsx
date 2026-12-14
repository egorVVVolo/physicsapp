import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { ForceArrow, SheetScale } from '@/figures/draw';
import { Dim } from '@/figures/kit';
import { Bearing, Cart, EndStop, Label, Plank, Rail, Stand } from '@/figures/momentum/LabKit';
import { Cargo } from '@/figures/momentum/BeamLoads';
import { fixed, signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { formatSetting, momentText, type Trial } from './trials';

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

// A retry turns the same drawing into an instrument. Never draw the winning
// setting or give it away via the accessible name before a check.
export function TrialFigure({ t, value, observed, guided }: { t: Trial; value: number; observed: boolean; guided: boolean }) {
  const run = observed || guided ? measuredRun(t, value) : null;
  const detail = run?.kind === 'turn' ? run.direction === 'balanced' ? ' The moments cancel.' : ` Net moment: ${momentText(run.arm)} ${run.direction}.`
    : run?.kind === 'bridge' ? ` Load cells: left ${fixed(run.left, 0)} newtons, right ${fixed(run.right, 0)} newtons, ${run.support} support: ${limitLabel(run.status)}.`
    : guided && run?.kind === 'rebound' ? ` Momentum change: ${signed(run.change, 2)} kg m s⁻¹.`
    : guided && run?.kind === 'gates' ? ` Your prediction: ${signed(run.prediction, 2)} m/s.` : '';
  const description = `${setup(t, value)} ${t.caption}: ${formatSetting(t, value)}.${detail}`;
  return <View style={{ width: '100%', maxWidth: 430, aspectRatio: 340 / 188, alignSelf: 'center' }}
    testID={'experiment-' + t.kind} accessible accessibilityLabel={description} accessibilityRole="image">
    <SheetScale.Provider value={.84}>
      <Svg width="100%" height="100%" viewBox="0 0 340 188" aria-hidden>
        {t.kind === 'rebound' && <BounceExposure t={t} value={value} change={guided && run?.kind === 'rebound' ? run.change : undefined} />}
        {t.kind === 'gates' && <GuideGate t={t} prediction={guided && run?.kind === 'gates' ? run.prediction : undefined} />}
        {t.kind === 'turn' && <StartTurning t={t} value={value} report={run?.kind === 'turn' ? run : undefined} guided={guided} />}
        {t.kind === 'bridge' && <LoadBridge t={t} value={value} report={run?.kind === 'bridge' ? run : undefined} guided={guided} />}
      </Svg>
    </SheetScale.Provider>
  </View>;
}


/** Direction marks, not scaled vectors: a 0.1 m/s rebound still needs a
 * legible direction. Compare speeds using the signed readings. */
function Direction({ x, y, v }: { x: number; y: number; v: number }) {
  const { palette: p } = useTheme();
  return Math.abs(v) < 1e-8 ? <Circle cx={x} cy={y} r={5} fill={p.ink} /> :
    <Path d="M-14 -3H2V-9L14 0 2 9V3H-14Z" fill={p.ink}
      transform={`translate(${x} ${y}) scale(${v < 0 ? -1 : 1} 1)`} />;
}

function BounceExposure({ t, value, change }: { t: Trial & { kind: 'rebound' }; value: number; change?: number }) {
  const wall = 312, size = 1.29;
  const last = wall - size * 105 + value * 46;
  return <>
    <Rail y={85} x={12} end={wall} slim />
    <EndStop x={wall} y={85} h={50} />
    <Cart rear={15} floor={85} facing={1} text={`${fixed(t.mass, 2)} kg`} buffer="spring" tone="A" scale={size} />
    <Label x={12} y={21} text={`Before: ${speed(t.u)}`} size={22} anchor="start" />
    <Direction x={179} y={52} v={t.u} />
    <Rail y={180} x={12} end={wall} slim />
    <EndStop x={wall} y={180} h={50} />
    <Cart rear={last} floor={180} facing={1} text={`${fixed(t.mass, 2)} kg`} buffer="spring" tone="A" scale={size} />
    <Label x={12} y={113} text={change === undefined ? `After: ${speed(value)}` : `Δp = ${signed(change, 2)} kg m s⁻¹`} size={22} anchor="start" />
    <Direction x={last - 27} y={147} v={value} />
  </>;
}

/** Two exposures of one experiment. The joined cart body is not a third
 * object: its painted halves carry the exact same masses as in the before shot. */
function GuideGate({ t, prediction }: { t: Trial & { kind: 'gates' }; prediction?: number }) {
  const zoom = 1.14;
  const v = prediction ?? t.v;
  const joined = 60 + v * 27;
  const gap = 2 * 90 * zoom + 9 * zoom;
  return <>
    <Label x={73} y={22} text={speed(t.u)} size={22} />
    <Label x={267} y={22} text={speed(t.w)} size={22} />
    <Rail y={84} slim />
    <Cart rear={12} floor={84} facing={1} text={`A ${fixed(t.a, 1)} kg`} buffer="putty" tone="A" scale={zoom} />
    <Cart rear={328} floor={84} facing={-1} text={`B ${fixed(t.b, 1)} kg`} buffer="none" tone="B" scale={zoom} />
    <Direction x={157} y={53} v={t.u} />
    <Direction x={200} y={53} v={t.w} />
    <Label x={12} y={113} text={prediction === undefined ? 'Stuck together' : 'Your prediction'} size={19} anchor="start" />
    <Label x={328} y={113} text={`${signed(v, 2)} m/s`} size={22} anchor="end" />
    <Rail y={178} slim />
    <Cart rear={joined} floor={178} facing={1} text={`A ${fixed(t.a, 1)} kg`}
      buffer="putty" squashed={6} tone="A" scale={zoom} />
    <Cart rear={joined + gap} floor={178} facing={-1} text={`B ${fixed(t.b, 1)} kg`} buffer="none" tone="B" scale={zoom} />
    <Direction x={v < 0 ? joined - 22 : joined + gap + 20} y={148} v={v} />
  </>;
}

type TurnReport = Extract<ReturnType<typeof measuredRun>, { kind: 'turn' }>;

/** An initial direction test. Travel is bounded by the apparatus, not a
 * prediction of the angle or the rate for that moment. */
function StartTurning({ t, value, report, guided }: { t: Trial & { kind: 'turn' }; value: number; report?: TurnReport; guided: boolean }) {
  const { palette: p } = useTheme();
  const direction = report?.direction;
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
    {report && <Label x={170} y={172} text={direction === 'balanced' ? 'No net turn' :
      guided ? `${momentText(report.arm)} ${direction}` : `Starts ${direction}`} size={22} />}
    {direction && direction !== 'balanced' &&
      <TurnArc cx={cx} cy={cy + 1} r={42} from={direction === 'clockwise' ? 19 : 161}
        sweep={direction === 'clockwise' ? 125 : -125} color={p.ink} />}
  </G>;
}

type LoadReport = Extract<NonNullable<ReturnType<typeof measuredRun>>, { kind: 'bridge' }>;
const limitLabel = (state: LoadReport['status']) => state === 'over' ? 'Over limit' : state === 'limit' ? 'At limit' : 'Below limit';

function LoadBridge({ t, value, report, guided }: { t: Trial & { kind: 'bridge' }; value: number; report?: LoadReport; guided: boolean }) {
  const { palette: p } = useTheme();
  const x = 28 + value * 284 / t.length;
  const frame = p.lineStrong;
  const limitInk = report?.status === 'over' ? p.badText : p.ink;
  const total = t.plank + t.box;
  // Animate only the first reveal. Once live, both meters track the crate
  // in the same frame and their fractions continue to add up to one.
  const reveal = useTween(report ? 1 : 0, 0, 410);
  const fill = guided ? 1 : reveal;
  const load = (cx: number, part: number, amount: string, limited: boolean) => <G>
    <Rect x={cx - 52} y={131} width={104} height={8} rx={4} fill={p.drawFill} stroke={frame} />
    {report && <Rect x={cx - 52} y={131} width={104 * part} height={8} rx={4} fill={limited ? limitInk : p.force} />}
    {limited && <Path d={`M${cx - 52 + 104 * t.limit / total} 128v14`} stroke={p.ink} strokeWidth={2} />}
    <Label x={cx} y={164} text={amount} color={limited ? limitInk : p.ink} size={21} />
  </G>;
  return <>
    <Label x={170} y={16} text={report ? `Uniform ${fixed(t.length, 1)} m beam · ${t.plank} N` : `Uniform beam · ${t.plank} N`} />
    <Stand x={28} top={101} base={124} trestle />
    <Stand x={312} top={101} base={124} trestle />
    <Plank x={28} y={93} width={284} thickness={20} />
    <Cargo x={x} y={83} width={40} />
    <Label x={x} y={42} text={`${t.box} N`} size={21} />
    <ForceArrow x1={170} x2={170} y1={93} y2={124} color={p.force} />
    <Circle cx={170} cy={93} r={3.5} fill={p.force} />
    {load(80, report ? fill * report.left / total : 0, report ? `L: ${fixed(report.left, 0)} N`
      : t.support === 'left' ? `Limit: ${t.limit} N` : 'Left scale', t.support === 'left')}
    {load(260, report ? fill * report.right / total : 0, report ? `R: ${fixed(report.right, 0)} N`
      : t.support === 'right' ? `Limit: ${t.limit} N` : 'Right scale', t.support === 'right')}
    {report ? <Label x={t.support === 'left' ? 80 : 260} y={186} text={limitLabel(report.status)} color={limitInk} size={16} />
      : <Dim a={[28, 176]} b={[312, 176]} text={`${fixed(t.length, 1)} m`} />}
  </>;
}
