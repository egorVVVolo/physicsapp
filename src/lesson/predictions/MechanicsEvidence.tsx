import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { Fig } from '@/content/types';
import { construction } from '@/figures/spanner-construction';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { mechanicsSetup } from './mechanics-setup';
import { EvidencePlate, EvidenceRows } from './PredictionPlate';

type Props = { lessonId: string; fig: Fig; room: number };

function vector(x: number, y: number, dx: number, dy: number, color: string) {
  const length = Math.hypot(dx, dy);
  const degrees = Math.atan2(dy, dx) * 180 / Math.PI;
  return (
    <G transform={`translate(${x} ${y}) rotate(${degrees})`}>
      <Line x1={0} y1={0} x2={length - 2} y2={0} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d={`M${length - 6} -4L${length} 0l-6 4`} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </G>
  );
}

/** Only the initial comparison. No correct-answer colours, projections, or readouts of the result. */
export function MechanicsEvidence({ lessonId, fig, room }: Props) {
  const { palette: p, soft, dark } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const setup = mechanicsSetup(fig);
  if (!setup || setup.lesson !== lessonId) return null;

  const text = (s: string, x: number, y: number, color = p.ink, size = 17, anchor: 'middle' | 'start' | 'end' = 'middle') =>
    <SvgText x={x} y={y} textAnchor={anchor} fontSize={size} fontFamily={font.bodySemi} fill={color}>{s}</SvgText>;
  const panel = (height: number, art: ReactNode) =>
    <EvidencePlate summary={setup.summary}>
      <View testID={'prediction-evidence-' + lessonId}>
        {room >= height && width >= 302 && fontScale <= 1.25
          ? <Svg width="100%" height={height} viewBox={`0 0 288 ${height}`} aria-hidden>{art}</Svg>
          : <EvidenceRows rows={setup.rows} />}
      </View>
    </EvidencePlate>;
  const metal = soft.metal;
  const cart = (id: string, mass: string, x: number, y: number) => {
    const tone = id === 'A' ? soft.A : soft.B;
    return (
      <G transform={`translate(${x} ${y})`}>
        <Rect width={104} height={26} rx={6} fill={tone.fill} stroke={tone.edge} strokeWidth={1.6} />
        {text(`${id}  ${mass} kg`, 52, 18, p.ink, 16)}
        {[14, 90].map(cx => <Circle key={cx} cx={cx} cy={26} r={5} fill={metal.fill} stroke={metal.edge} strokeWidth={2.5} />)}
      </G>
    );
  };
  const split = <Line x1={144} x2={144} y1={8} y2={94} stroke={p.paperLine} strokeWidth={1.5} />;

  switch (setup.lesson) {
    case 'momentum': return panel(120, <>
      {text(`Both enter at +${setup.u} m/s`, 12, 22, p.ink, 17, 'start')}
      {vector(205, 16, 36 * setup.incoming, 0, p.ink)}
      <Rect x={265} y={8} width={11} height={104} rx={3} fill={metal.edge} />
      <Path d="M12 69H265M12 111H265" fill="none" stroke={metal.edge} strokeWidth={1.5} />
      {text(`${setup.back} m/s`, 40, 55)}
      {vector(118, 49, 36 * setup.outgoing, 0, p.ink)}
      <Path d="M237 49l4 -7 5 14 5 -14 4 7" fill="none" stroke={p.muted} strokeWidth={2.4} />
      {cart('A', setup.m, 133, 36)}
      {text('Stopped', 48, 97)}
      <Circle cx={256} cy={91} r={9} fill="#DC853E" />
      {cart('B', setup.m, 144, 78)}
    </>);

    case 'collisions': return panel(112, <>
      <Path d="M10 96H278" stroke={metal.edge} strokeWidth={2} />
      <Circle cx={128} cy={76} r={10} fill="#DC853E" />
      {setup.bodies.map((b, i) => {
        const x = i ? 219 : 69;
        return (
          <G key={b.id}>
            {text(b.speed, x, 27, p.ink, 19)}
            {vector(x - 22 * b.u, 43, 44 * b.u, 0, p.ink)}
            {cart(b.id, b.m, x - 52, 63)}
          </G>
        );
      })}
    </>);

    case 'moments': return panel(108, <>
      {split}
      {setup.pulls.map((pull, i) => {
        const x = i * 144 + 21, y = 65, scale = 323;
        const { hand, dir } = construction([x, y], scale, pull);
        const tone = i ? soft.B : soft.A;
        return (
          <G key={pull.who}>
            {text(`${pull.name} · ${pull.angle}°`, x + 51, 21)}
            <Rect x={x} y={y - 5} width={setup.length * scale + 5} height={10} rx={5} fill={tone.fill} stroke={tone.edge} strokeWidth={1.7} />
            <Circle cx={x} cy={y} r={11} fill={tone.fill} stroke={tone.edge} strokeWidth={2} />
            <Path d={`M${x - 6} ${y}l3 -5h6l3 5 -3 5h-6Z`} fill={metal.edge} />
            {vector(hand[0], hand[1], 36 * dir[0], 36 * dir[1], p.forceText)}
            <Circle cx={hand[0]} cy={hand[1]} r={3.4} fill={p.forceText} />
            <Path d={`M${x} 79v6m0 -3H${hand[0]}m0 -3v6`} stroke={p.muted} strokeWidth={1.3} fill="none" />
            {text(pull.radius, (x + hand[0]) / 2, 101)}
          </G>
        );
      })}
    </>);

    case 'balance': return panel(92, <>
      {text(`${setup.total} broom`, 12, 23, p.ink, 17, 'start')}
      {text('Cut', 198, 23, p.muted, 16, 'end')}
      <Rect x={12} y={41} width={224} height={12} rx={6} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={1.6} />
      <Rect x={12} y={39} width={38} height={16} rx={6} fill={soft.A.edge} />
      <Path d="M232 34L274 24 277 72 232 60Z" fill={soft.B.fill} stroke={soft.B.edge} strokeWidth={1.5} />
      {[-8, -4, 0, 4, 8].map(y =>
        <Line key={y} x1={235} x2={274} y1={47 + y} y2={47 + 2.1 * y} stroke={soft.B.edge} strokeWidth={1.5} />
      )}
      <Rect x={223} y={33} width={13} height={29} rx={3} fill={metal.edge} />
      <Path d="M211 8V59" stroke={p.ink} strokeWidth={2} strokeDasharray="4 3" />
      <Path d="M192 82L211 54 230 82Z" fill={metal.edge} />
      <Circle cx={211} cy={53} r={3.6} fill={p.ink} />
    </>);

    case 'work': return panel(126, <>
      {split}
      {setup.lanes.map((lane, i) => {
        const x = 34 + 144 * i, y = lane.wheels ? 77 : 67;
        return (
          <G key={lane.name}>
            {text(lane.name, x + 55, 21)}
            {text(lane.force, x + 55, 45, p.forceText)}
            {lane.wheels && <>
              <Line x1={x} x2={x + 84} y1={y} y2={y} stroke={p.muted} strokeWidth={1.5} strokeDasharray="3 3" />
              {text(`${lane.angle}°`, x + 54, 68, p.forceText)}
            </>}
            <Path d={`M${x - 6} ${y + 8}v-8h12v8`} stroke={p.ink} strokeWidth={2} fill="none" />
            <Rect x={x - 18} y={y + 7} width={36} height={26} rx={5} fill={dark ? '#E58447' : '#DB6426'} />
            <Path d={`M${x - 7} ${y + 13}v14M${x + 7} ${y + 13}v14`} stroke="#FDC69C" strokeWidth={3} />
            {lane.wheels && [-12, 12].map(t => <Circle key={t} cx={x + t} cy={112} r={3} fill={metal.edge} />)}
            {vector(x, y, .38 * lane.dx, .38 * lane.dy, p.forceText)}
            {text(setup.travel, x + 55, 95, p.muted, 16)}
            {vector(x + 29, 106, 52, 0, p.ink)}
          </G>
        );
      })}
      <Path d="M11 115H277" stroke={metal.edge} strokeWidth={1.7} />
    </>);

    case 'ke-gpe': return panel(110, <>
      <Path d="M14 23L26 12H48L61 21 72 23V31H14Z" fill="#E5772C" />
      <Path d="M24 21L30 15H46L55 21Z" fill="#293644" />
      {[26, 59].map(x => <Circle key={x} cx={x} cy={31} r={5} fill={metal.fill} stroke={metal.edge} strokeWidth={2} />)}
      {text(`${setup.mass} · level road`, 180, 27)}
      {[0, 1].map(i => <G key={i}>
        {text(`+${setup.step} m/s`, 87 + i * 109, 58)}
        {vector(41 + i * 109, 70, 92, 0, p.muted)}
      </G>)}
      {setup.speeds.map((v, i) => <G key={v}>
        <Circle cx={34 + i * 109} cy={70} r={4} fill="#D77436" />
        {text(`${v} m/s`, 35 + i * 108, 97, p.ink, 16)}
      </G>)}
    </>);

    case 'conservation': return panel(122, <>
      <Path d="M11 59H86L76 107H11Z" fill={metal.fill} stroke={metal.edge} strokeWidth={1.5} />
      <Path d="M9 109H279" stroke={dark ? '#6CBFD7' : '#247794'} strokeWidth={3} />
      {text(`All: ${setup.speed}`, 59, 25)}
      {text(setup.height, 43, 90, p.ink, 16)}
      {setup.stones.map(s => <G key={s.id}>
        {vector(86, 55, s.dx * 4.5, s.dy * 4.5, p.ink)}
        {text(`${s.id}   ${s.direction}`, 177, 61 + s.dy * 4.5, p.ink, 18, 'start')}
      </G>)}
      <Circle cx={86} cy={55} r={6} fill="#E5772C" />
    </>);

    case 'power': return panel(98, <>
      {text('Drag', 51, 20, p.forceText, 16)}
      {text('Steady speed', 214, 20, p.muted, 16)}
      {setup.speeds.map((speed, i) => {
        const y = 42 + 32 * i;
        return (
          <G key={speed}>
            {text(i ? '?' : setup.drag, 35, y + 6, p.forceText)}
            {i === 0 && vector(103, y, -30, 0, p.forceText)}
            <G transform={`translate(119 ${y})`}>
              <Circle cx={0} cy={5} r={7.5} stroke={p.muted} strokeWidth={1.7} fill="none" />
              <Circle cx={26} cy={5} r={7.5} stroke={p.muted} strokeWidth={1.7} fill="none" />
              <Path d="M0 5L9 -7 13 5H0M9 -7H21L26 5M13 5L21 -7" stroke="#DD722F" strokeWidth={2.2} fill="none" />
            </G>
            {vector(163, y, 22 * (i + 1), 0, p.ink)}
            {text(speed, 247, y + 6)}
          </G>
        );
      })}
    </>);
  }
}
