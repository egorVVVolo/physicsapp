import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace } from '@/theme/tokens';
import { beamPivot, extensionPlot, physicsReadout, scaledPair } from './fresh-physics';
import type { PhysicsVisual } from './fresh-visual';

// The question, feedback and review always use the same physical drawing
// and footprint. Only the worked layer can show derived quantities.
export function FreshPhysics({ visual: v, reveal }: { visual: PhysicsVisual; reveal: boolean }) {
  const { palette: p, material: m, dark } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const { evidence, description, balancingForce, targetVelocity, newArm } = physicsReadout(v, reveal);
  const label = (x: number, y: number, value: string, color = p.ink, size = 21, anchor: 'middle'|'start'|'end' = 'middle') =>
    <Text x={x} y={y} fontFamily={size >= 20 ? font.bodySemi : font.bodyMedium}
      fontSize={size} textAnchor={anchor} fill={color}>{value}</Text>;
  const rule = (x1: number, y1: number, x2: number, y2: number, color = p.muted, width = 2, dashed = false) =>
    <Line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={width} strokeDasharray={dashed ? '5 4' : undefined} />;
  // Only horizontal and vertical arrows. The head fits *inside* the full
  // vector length, even when comparing a much smaller opposing force.
  const arrow = (x: number, y: number, dx: number, dy: number, color: string, unknown = false) => {
    const length = Math.abs(dx || dy);
    if (!length) return null;
    const head = Math.min(12, length * 0.62);
    const angle = dy ? (dy > 0 ? 90 : -90) : dx > 0 ? 0 : 180;
    return <G transform={`translate(${x} ${y}) rotate(${angle})`}>
      {rule(0, 0, length - head + 1, 0, color, 3.8, unknown)}
      <Path d={`M${length} 0l${-head} -7v14Z`} fill={color} />
    </G>;
  };
  const n = (value: number | null) => (value ?? '?') + ' N';
  const block = (x: number, y: number, kg?: number) => <G>
    <Rect x={x-39} y={y-19} width={78} height={38} rx={6} fill={p.drawFill} stroke={p.draw} strokeWidth={2.2} />
    <Path d={`M${x-35} ${y+13}h70`} stroke={m.metalSide} strokeWidth={3} strokeLinecap="round" />
    {kg !== undefined && label(x, y+5, kg + ' kg')}
  </G>;

  let scene, height, resultY;
  switch (v.kind) {
    case 'forces': {
      const ring = v.shape === 'ring';
      const horizontal = v.axis === 'horizontal';
      const [a, b] = scaledPair(v.negative, v.positive, horizontal ? 96 : 60);
      const body = (x: number, y: number) => ring ? <G>
        <Circle cx={x} cy={y} r={22} stroke={p.draw} strokeWidth={10} fill="none" />
        <Circle cx={x} cy={y} r={22} stroke={m.metal} strokeWidth={5} fill="none" />
      </G> : block(x, y, v.kg);
      if (horizontal) {
        height = 108;
        const edge = ring ? 27 : 39;
        scene = <G>
          {body(150, 52)}
          {arrow(150-edge, 52, -a, 0, p.force, v.negative === null)}
          {arrow(150+edge, 52, b, 0, p.force, v.positive === null)}
          {label(69, 26, n(v.negative), p.forceText)}
          {label(231, 26, n(v.positive), p.forceText)}
        </G>;
      } else {
        // Keep the length ratio, but move the block up when the downward
        // force is greater so both vectors share the available height.
        const span = 82 / (a + b || 1);
        const up = b * span, down = a * span;
        const edge = ring ? 27 : 19;
        const y = 12 + up + edge;
        height = 12 + 82 + 2 * edge + 32;
        scene = <G>
          {body(112, y)}
          {arrow(112, y-edge, 0, -up, p.force, v.positive === null)}
          {arrow(112, y+edge, 0, down, p.force, v.negative === null)}
          {label(166, 12 + up * 0.5 + 7, n(v.positive), p.forceText, 21, 'start')}
          {label(166, y+edge+down*0.5+7, n(v.negative), p.forceText, 21, 'start')}
        </G>;
      }
      break;
    }
    case 'work': {
      height = 123;
      const force = Math.sign(v.force), travel = Math.sign(v.distance);
      scene = <G>
        {block(150, 37)}
        {arrow(150 + 39 * force, 37, 100 * force, 0, p.force)}
        {label(150 + 88 * force, 23, n(Math.abs(v.force)), p.forceText)}
        {rule(8, 58, 292, 58, p.lineStrong)}
        {arrow(150 - 118 * travel, 79, 236 * travel, 0, p.draw)}
        <Rect x={115} y={65} width={70} height={26} fill={p.page} />
        {label(150, 86, Math.abs(v.distance) + ' m')}
      </G>;
      break;
    }
    case 'carts': {
      height = 132;
      const lengths = scaledPair(v.left.velocity, targetVelocity ?? v.right.velocity, 110);
      scene = <G>
        {rule(8, 97, 292, 97, p.muted)}
        {[v.left, v.right].map(({ velocity, kg }, i) => {
          const x = i ? 225 : 75;
          const changed = i === 1 && targetVelocity !== undefined;
          const shown = changed ? targetVelocity : velocity;
          const dx = Math.sign(shown) * lengths[i];
          const original = changed ? Math.abs(velocity) + ' to ' : '';
          return <G key={i}>
            {label(x, 23, original + Math.abs(shown) + ' m/s', changed ? teal.edge : p.ink)}
            {arrow(x-dx/2, 36, dx, 0, changed ? teal.edge : p.draw)}
            <Rect x={x-54} y={49} width={108} height={35} rx={6} fill={p.paper} stroke={p.draw} strokeWidth={2.5} />
            <Path d={`M${x-50} 80h100`} stroke={i ? m.carB : m.carA} strokeWidth={5} />
            {label(x, 72, (i ? 'B' : 'A') + '  ' + kg + ' kg', p.ink, 20)}
            {[-32, 32].map(d => <Circle key={d} cx={x+d} cy={90} r={7} fill={m.metal} stroke={p.draw} strokeWidth={2} />)}
          </G>;
        })}
      </G>;
      break;
    }
    case 'balance': {
      height = 154;
      const pivot = beamPivot(v.left.arm, v.right.arm);
      const forces = [v.left.force ?? balancingForce ?? null, v.right.force ?? balancingForce ?? null];
      const lengths = scaledPair(forces[0], forces[1], 48);
      scene = <G>
        <Rect x={19} y={76} width={262} height={10} rx={2} fill={m.wood} stroke={p.draw} strokeWidth={2} />
        <Path d={`M${pivot} 85l-12 21h24Z`} fill={m.metal} stroke={p.draw} strokeWidth={2} strokeLinejoin="round" />
        <Circle cx={pivot} cy={85} r={4} fill={p.page} stroke={p.draw} strokeWidth={2} />
        {forces.map((force, i) => {
          const moved = i === 0 && newArm !== undefined;
          const arm = moved ? newArm : (i ? v.right : v.left).arm;
          const x = moved ? pivot - (pivot - 38) * arm / v.left.arm : i ? 262 : 38;
          const end = pivot + (i ? 16 : -16);
          return <G key={i}>
            {moved && <G>
              {rule(38, 29, 38, 75, p.muted, 2, true)}
              {rule(38, 47, x-6, 47, p.muted, 2, true)}
            </G>}
            {label(x, 22, n(force), p.forceText)}
            {arrow(x, 75-lengths[i], 0, lengths[i], p.force, force === null)}
            {rule(x, 91, x, 101)}
            {rule(x, 96, end, 96, p.muted, 1.65)}
            {label((x+end)/2, 120, arm + ' m', moved ? teal.edge : p.ink, 20)}
          </G>;
        })}
      </G>;
      break;
    }
    case 'bars': {
      const max = Math.max(...v.entries.map(d => d.value)) || 1;
      height = v.entries.length * 38 + (v.result ? 32 : 0);
      scene = <G>
        {v.entries.map(({ label: name, value }, i) => {
          const y = 20 + i * 38;
          const length = 111 * value / max;
          return <G key={i}>
            {label(3, y + 6, name, p.ink, 18, 'start')}
            <Rect x={94} y={y-10} width={length} height={20} fill={blue.fill} />
            {rule(94+length, y-10, 94+length, y+10, blue.edge, 3)}
            {label(297, y + 7, value + ' ' + v.unit, p.ink, 21, 'end')}
          </G>;
        })}
        {rule(94, 4, 94, 38*v.entries.length-2, p.muted, 1.5)}
      </G>;
      break;
    }
    case 'extension': {
      height = 163;
      resultY = 22;
      const { x, y, xs, ys, segments } = extensionPlot(v);
      scene = <G>
        {label(42, 22, 'F (N)', p.muted, 18, 'start')}
        {label(297, 123, 'x (' + v.unit + ')', p.muted, 18, 'end')}
        {xs.map(t => <G key={t}>
          {rule(x(t), 35, x(t), 134, t === 0 ? p.muted : p.line, t ? 1.5 : 2)}
          {label(x(t), 155, String(t), p.ink, 20)}
        </G>)}
        {ys.map(f => <G key={f}>
          {rule(38, y(f), 230, y(f), f === 0 ? p.muted : p.line, f ? 1.5 : 2)}
          {!!f && label(22, y(f)+7, String(f), p.ink, 20)}
        </G>)}
        {segments.map(({ x1, y1, x2, y2, unloading }, i) => <G key={i}>
          {reveal && v.shade && !unloading &&
            <Path d={`M${x1} ${y(0)}V${y1}L${x2} ${y2}V${y(0)}Z`} fill={i % 2 ? teal.fill : blue.fill} opacity={0.75} />}
          {rule(x1, y1, x2, y2, unloading ? teal.edge : blue.edge, 3.5, unloading)}
        </G>)}
        {v.points.map(([d, f], i) => <Circle key={i} cx={x(d)} cy={y(f)} r={4.5} fill={p.page}
          stroke={i && d < v.points[i-1][0] ? teal.edge : blue.edge} strokeWidth={2.5} />)}
      </G>;
      break;
    }
    case 'cylinder': {
      height = 152;
      scene = <G>
        {[v.before, v.after].map((reading, i) => {
          const x = i ? 162 : 12;
          const scale = (volume: number) => 115 - 73 * volume / v.after;
          const level = scale(reading);
          const graduations = Math.floor(v.after / 10);
          return <G key={i}>
            {label(x+64, 21, i ? 'After' : 'Before', p.muted, 18)}
            <Rect x={x} y={level} width={48} height={115-level} fill={m.water} />
            {i === 1 && <Path d={`M${x+5} 105l3 -13 14 -11 15 3 6 19 -8 12H${x+13}Z`}
              fill={m.metalSide} stroke={p.draw} strokeWidth={2} strokeLinejoin="round" />}
            <Path d={`M${x} 30v85h48V30M${x-7} 116h62`} stroke={p.draw} strokeWidth={2.5} fill="none" />
            {Array.from({ length: graduations }, (_, j) => {
              const y = scale((j + 1) * 10);
              return <Line key={j} x1={x} y1={y} x2={x+8} y2={y} stroke={p.muted} strokeWidth={1.5} />;
            })}
            {rule(x, level, x+57, level, teal.edge, 2.5)}
            {label(x+61, level+7, reading + ' cm³', p.ink, 20, 'start')}
          </G>;
        })}
      </G>;
      break;
    }
    case 'fall': {
      height = 156;
      scene = <G>
        <Rect x={89} y={4} width={55} height={119} fill={m.water} />
        {rule(89, 4, 89, 123, p.draw, 2.4)}{rule(144, 4, 144, 123, p.draw, 2.4)}
        {v.times.map((time, i) => {
          const y = 18 + i * 46;
          return <G key={i}>
            {label(64, y+7, time + ' s', p.ink, 21, 'end')}
            {rule(74, y, 155, y, p.muted, 1.6, true)}
            <Circle cx={116.5} cy={y} r={9} fill={m.metal} stroke={p.draw} strokeWidth={2.4} />
            {rule(162, y, 176, y)}
            {i < 2 && <G>
              {rule(169, y, 169, y+46)}
              {label(185, y+30, v.gap + ' cm', p.ink, 20, 'start')}
            </G>}
          </G>;
        })}
        {arrow(265, 17, 0, 94, p.draw)}
      </G>;
      break;
    }
  }

  return <View accessible accessibilityRole="image" accessibilityLabel={description} testID={'fresh-physics-' + v.kind}
    style={{ width: '100%', maxWidth: 340, aspectRatio: 300 / height, alignSelf: 'center' }}>
    <Svg width="100%" height="100%" viewBox={'0 0 300 ' + height} aria-hidden>
      {scene}
      {evidence && label(resultY ? 186 : 150, resultY ?? height - 8, evidence, teal.edge, 20)}
    </Svg>
  </View>;
}
