import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text } from 'react-native-svg';
import { signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { FreshPhysics } from './FreshPhysics';
import { positionPlot, routePlot } from './fresh-plot';
import type { FreshPoint, FreshVisual } from './fresh-visual';

const metres = (n: number) => signed(n, 0) + ' m';

export function FreshPlot({ visual, reveal }: { visual: FreshVisual; reveal: boolean }) {
  const { palette: p, dark } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const label = (x: number, y: number, text: string, fill = p.ink, bold = false) =>
    <Text x={x} y={y} textAnchor="middle" fill={fill} fontSize={17} fontFamily={bold ? font.bodyBold : font.bodyMedium}>{text}</Text>;
  const dot = (x: number, y: number, color = blue.edge) =>
    <Circle cx={x} cy={y} r={4.5} fill={p.page} stroke={color} strokeWidth={2.5} />;

  if (visual.kind !== 'route' && visual.kind !== 'position') return <FreshPhysics visual={visual} reveal={reveal} />;

  let description, scene, height;
  if (visual.kind === 'route') {
    height = 166;
    const plot = routePlot(visual, reveal);
    description = plot.description;
    const { marks: [start, turn, finish], readings: [a, b, c], shifted, evidence } = plot;
    const resultX = finish < 150 ? 232 : 68;
    const arrow = (from: number, to: number, y: number, color: string) => {
      const dir = Math.sign(to - from);
      return <G>
        <Line x1={from} x2={to - dir * 7} y1={y} y2={y} stroke={color} strokeWidth={3} />
        <Path d={`M${to} ${y}l${-dir * 11} -6v12Z`} fill={color} />
      </G>;
    };
    scene = <G>
      {label(start, 18, 'Start')}{label(start, 41, metres(a), p.ink, true)}
      {label(turn, 18, 'Turn')}{label(turn, 41, metres(b), p.ink, true)}
      {label(150, 18, 'Positive', p.muted)}
      {visual.positive === 'right' ? arrow(115, 185, 35, p.muted) : arrow(185, 115, 35, p.muted)}
      <Line x1={start} x2={start} y1={55} y2={110} stroke={p.muted} strokeWidth={1.5} strokeDasharray="4 4" />
      <Line x1={turn} x2={turn} y1={55} y2={110} stroke={p.muted} strokeWidth={2} />
      {arrow(start, turn, 55, blue.edge)}{dot(start, 55)}
      {arrow(turn, finish, 110, teal.edge)}{dot(turn, 110, teal.edge)}
      {label(finish, 135, 'Finish')}{label(finish, 158, metres(c), p.ink, true)}
      {evidence && <G>
        {label((start + turn) / 2, 76, metres(evidence.first), blue.edge, true)}
        {label((turn + finish) / 2, 100, metres(evidence.second), teal.edge, true)}
        {shifted && label(resultX, 135, 'New scale', p.muted)}
        {label(resultX, shifted ? 158 : 147, 'Δx = ' + metres(evidence.change), teal.edge, true)}
      </G>}
    </G>;
  } else {
    height = 209;
    const plot = positionPlot(visual, reveal);
    description = plot.description;
    const { x, y, times, grid, positions, focus, control, evidence } = plot;
    const { points, tangent } = visual;
    const xy = ([t, s]: FreshPoint) => x(t) + ' ' + y(s);
    const trace = control ? `M${xy(points[0])}Q${xy(control)} ${xy(points[points.length - 1])}` : 'M' + points.map(xy).join('L');
    // A solid trace always means the journey. Squares on a dashed line are
    // readings from the tangent or the whole-trip chord, not extra samples.
    const chord = tangent ?? (evidence && visual.focus === undefined && points.length > 2 ? [evidence.from, evidence.to] : undefined);
    scene = <G>
      {times.map(t => <G key={t}>
        <Line x1={x(t)} x2={x(t)} y1={31} y2={183} stroke={t === 0 ? p.muted : p.line} strokeWidth={t === 0 ? 1.8 : 1} />
        {label(x(t), 203, String(t))}
      </G>)}
      {grid.map(s => <G key={s}>
        <Line x1={38} x2={258} y1={y(s)} y2={y(s)} stroke={s === 0 ? p.muted : p.line} strokeWidth={s === 0 ? 1.8 : 1} />
        {positions.includes(s) && label(17, y(s) + 6, signed(s, 0))}
      </G>)}
      {label(34, 17, 'x (m)', p.muted)}{label(281, 203, 't (s)', p.muted)}
      {evidence ? <G>
        {label(126, 17, 'Δx = ' + metres(evidence.dx), teal.edge, true)}
        {label(239, 17, 'Δt = ' + evidence.dt + ' s', teal.edge, true)}
        {evidence.dx === 0
          ? <Path d={`M${xy(evidence.from)}v15H${x(evidence.to[0])}v-15`} fill="none" stroke={teal.edge} strokeWidth={2} />
          : <Path d={`M${xy(evidence.from)}H${x(evidence.to[0])}V${y(evidence.to[1])}`} fill="none"
              stroke={teal.edge} strokeWidth={2} strokeDasharray="4 4" />}
      </G> : tangent && <G>
        <Line x1={157} x2={201} y1={12} y2={12} stroke={teal.edge} strokeWidth={3} strokeDasharray="7 4" />
        {label(245, 17, 'Tangent', teal.edge)}
      </G>}
      <Path d={trace} fill="none" stroke={blue.edge} strokeWidth={3.5} strokeLinejoin="round" />
      {points.map(([t, s]) => <G key={t}>{dot(x(t), y(s))}</G>)}
      {chord && <G>
        <Path d={'M' + chord.map(xy).join('L')} fill="none" stroke={teal.edge} strokeWidth={3} strokeDasharray="7 4" />
        {chord.map(([t, s]) => <Rect key={t} x={x(t) - 4.5} y={y(s) - 4.5} width={9} height={9} fill={teal.edge} />)}
      </G>}
      {focus && <G>
        <Circle cx={x(focus[0])} cy={y(focus[1])} r={8} fill={p.page} stroke={p.ink} strokeWidth={2} />
        <Circle cx={x(focus[0])} cy={y(focus[1])} r={4} fill={blue.edge} />
      </G>}
    </G>;
  }

  return <View accessible accessibilityRole="image" accessibilityLabel={description}
    style={{ width: '100%', maxWidth: 340, aspectRatio: 300 / height, alignSelf: 'center' }}>
    <Svg width="100%" height="100%" viewBox={'0 0 300 ' + height} aria-hidden>{scene}</Svg>
  </View>;
}
