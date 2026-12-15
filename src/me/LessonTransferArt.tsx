import { Circle, G, Path, Rect, Text } from 'react-native-svg';
import { font, type Palette } from '@/theme/tokens';

/** Supplementary pictures: every given is also in the spoken/written question. */
export function lessonTransferArt(id: string, solved: boolean, p: Palette) {
  const stroke = { fill: 'none', stroke: p.draw, strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const guide = { ...stroke, stroke: p.muted, strokeWidth: 1.4, strokeDasharray: '4 5' };
  const label = (x: number, y: number, str: string, color = p.ink) =>
    <Text x={x} y={y} textAnchor="middle" fill={color} fontFamily={font.bodySemi} fontSize={20}>{str}</Text>;
  function arrow(x: number, y: number, dx: number, dy: number, color = p.force) {
    return <G transform={`translate(${x} ${y}) rotate(${Math.atan2(dy, dx) * 180 / Math.PI})`}>
      <Path {...stroke} d={`M0 0 H${Math.hypot(dx, dy)} m-6 -4 l6 4 -6 4`} stroke={color} strokeWidth={2.6} />
    </G>;
  }
  const point = (cx: number, cy: number) => <Circle {...{ cx, cy }} r={3.5} fill={p.force} stroke={p.page} strokeWidth={1.3} />;
  switch (id) {
    case 'five-photos': return <>
      {/* These are frames on a clock, not scaled positions on a track. */}
      <Path d="M37 53 H263" {...guide} />
      {Array.from({ length: 5 }, (_, i) => {
        const x = 14 + i * 57;
        return <G key={i}>
          <Rect x={x} y={22} width={44} height={46} rx={5} fill={p.paper} stroke={p.paperLine} strokeWidth={2} />
          <Path d={`M${x + 7} 36 v-7 h7 m16 0 h7 v7 M${x + 7} 54 v7 h7 m16 0 h7 v-7`} {...stroke} stroke={p.muted} strokeWidth={1.4} />
          {label(x + 22, 52, String(i + 1))}
        </G>;
      })}
      {label(36, 90, '2 m')}{label(264, 90, '12 m')}
      {label(150, 90, '0.5 s apart', p.muted)}
      {solved && <>
        <Path d="M36 101 V110 H264 V101" {...stroke} stroke={p.force} />
        {label(150, 134, '4 gaps = 2 s', p.forceText)}
      </>}
    </>;
    case 'both-triangles': {
      // v = −4 + 2t. Exact plotted scale: 72px/s and 13px per m/s.
      const x = (t: number) => 57 + 72 * t;
      const y = (v: number) => 74 - 13 * v;
      const segment = `${x(0)} ${y(-4)} L${x(3)} ${y(2)}`;
      return <>
        {solved && <>
          <Path d={`M${x(0)} ${y(0)} V${y(-4)} L${x(2)} ${y(0)} Z`} fill={p.selectBg} />
          <Path d={`M${x(2)} ${y(0)} L${x(3)} ${y(2)} V${y(0)} Z`} fill={p.selectBg} />
        </>}
        <Path d={`M${x(0)} 11 V133 M50 ${y(0)} H286`} {...stroke} stroke={p.muted} />
        <Path d={`M${x(0)} ${y(2)} H${x(3)} V${y(0)}`} {...guide} />
        <Path d={`M${segment}`} {...stroke} stroke={p.force} strokeWidth={3} />
        {point(x(0), y(-4))}{point(x(3), y(2))}
        {label(29, 21, 'm/s', p.muted)}
        {label(36, y(2) + 6, '+2')}{label(35, y(0) + 6, '0')}{label(35, y(-4) + 6, '−4')}
        {label(x(3), y(0) + 22, '3 s')}
        {solved && <>
          {point(x(2), y(0))}
          {label(x(2), y(0) + 22, '2 s')}
          {/* These are magnitudes because the question asks for distance. */}
          {label(102, 99, '4 m', p.forceText)}{label(226, 35, '1 m', p.forceText)}
        </>}
      </>;
    }
    case 'opposing-areas': {
      // The vertices share a single affine time and velocity scale.
      const x = (t: number) => 48 + 35 * t;
      const y = (v: number) => 76 - 9 * v;
      const pxy = (t: number, v: number) => `${x(t)} ${y(v)}`;
      return <>
        {solved && <>
          <Path d={`M${pxy(0, 0)} L${pxy(1, 5)} L${pxy(2, 0)} Z`} fill={p.selectBg} />
          <Path d={`M${pxy(2, 0)} L${pxy(4, -4)} L${pxy(6, 0)} Z`} fill={p.selectBg} />
        </>}
        <Path d={`M${x(0)} 12 V128 M43 ${y(0)} H283`} {...stroke} stroke={p.muted} />
        <Path d={`M${pxy(0, 5)} H${x(1)} M${pxy(0, -4)} H${x(4)}`} {...guide} />
        <Path d={`M${pxy(0, 0)} L${pxy(1, 5)} L${pxy(2, 0)} L${pxy(4, -4)} L${pxy(6, 0)}`}
          {...stroke} stroke={p.force} strokeWidth={3} />
        {point(x(1),y(5))}{point(x(2),y(0))}{point(x(4),y(-4))}{point(x(6),y(0))}
        {label(255, 24, 'm/s', p.muted)}
        {label(26, y(5) + 6, '+5')}{label(28, y(0) + 6, '0')}{label(26, y(-4) + 6, '−4')}
        {label(x(2), y(0) + 22, '2')}{label(x(6), y(0) + 22, '6')}
        {label(261, 138, 't in s', p.muted)}
        {solved && <>{label(124, 26, '+5 m', p.forceText)}{label(185, 138, '−8 m', p.forceText)}</>}
      </>;
    }
    case 'board-load': {
      const x = (m: number) => 45 + 52.5 * m;
      return <>
        <Rect x={x(0) - 5} y={64} width={220} height={13} rx={2} fill={p.drawFill} stroke={p.draw} strokeWidth={2} />
        <Rect x={x(1) - 13} y={52} width={26} height={12} rx={3} fill={p.drawFillDark} />
        {[0, 4].map(m => <Path key={m} d={`M${x(m)} 79 l-14 16 h28 Z`} {...stroke} fill={p.paper} />)}
        {arrow(x(1), 25, 0, 39)}{arrow(x(2), 51, 0, 13)}
        {label(x(1), 21, '60 N')}{label(x(2) + 4, 43, '20 N')}
        <Path d={`M${x(0)} 112 H${x(4)}`} {...stroke} stroke={p.muted} />
        {[0, 1, 2, 4].map(m => <G key={m}>
          <Path d={`M${x(m)} 106 v12`} {...stroke} stroke={p.muted} />
          {label(x(m), 139, `${m} m`)}
        </G>)}
        {solved ? <>
          <Circle cx={x(0)} cy={76} r={4} fill={p.force} />
          {arrow(x(4), 63, 0, -16.25)}
          {label(x(4) - 2, 39, '25 N up', p.forceText)}
        </> : label(x(4), 56, '?', p.muted)}
      </>;
    }
    case 'elastic-return': {
      // 100 GPa is 100 000 MPa per unit strain: 200/100 000 = 0.002.
      const x = (strain: number) => 49 + 30500 * strain;
      const y = (stress: number) => 108 - 0.385 * stress;
      return <>
        <Path d={`M${x(0)} 10 V${y(0)} H279`} {...stroke} stroke={p.muted} />
        <Path d={`M${x(0)} ${y(200)} H${x(.006)} V${y(0)}`} {...guide} />
        {arrow(x(.006), y(200), x(.004) - x(.006), y(0) - y(200))}
        {point(x(.006), y(200))}
        {label(96, 22, 'MPa', p.muted)}{label(23, y(200) + 7, '200')}
        {label(23, y(0) + 6, '0')}{label(265, 101, 'strain', p.muted)}
        {label(x(.006), 136, '0.006')}{label(118, 64, '100 GPa', p.forceText)}
        {solved && <>
          <Path d={`M${x(.004)} 116 V119 H${x(.006)} V116`} {...stroke} stroke={p.force} />
          {label(x(.004) - 6, 136, '0.004')}
          <Path d="M151 98 H160 L197 116" {...guide} stroke={p.force} />
          {label(120, 98, '0.002', p.forceText)}
        </>}
      </>;
    }
    case 'rail-slope': {
      // One possible position trace with the stated tangent:
      // x = 2 − 3(t − 3) + ½(t − 3)². The two labelled points are on
      // the tangent only, not on the position trace.
      const tx = (t: number) => 37 + 41 * t;
      const sy = (m: number) => 91 - 6.5 * m;
      const mid = 2 * sy(2) - (sy(10) + sy(-2)) / 2;
      return <>
        <Path d={`M${tx(0)} 13 V124 M${tx(0)} ${sy(0)} H286`} {...stroke} stroke={p.muted} />
        <Path d={`M${tx(1)} ${sy(10)} Q${tx(3)} ${mid} ${tx(5)} ${sy(-2)}`}
          {...stroke} stroke={p.muted} strokeWidth={2.2} />
        <Path d={`M${tx(1)} ${sy(8)} L${tx(5)} ${sy(-4)}`} {...stroke} stroke={p.force} strokeWidth={3} />
        {point(tx(1), sy(8))}{point(tx(3), sy(2))}{point(tx(5), sy(-4))}
        {label(77, 68, '(1, 8)')}{label(248, 137, '(5, −4)')}
        {label(24, 99, '0', p.muted)}{label(86, 20, 'x in m', p.muted)}{label(261, 20, 't in s', p.muted)}
        {label(tx(3), 112, '3 s', p.muted)}
        {solved && <>
          <Path d={`M${tx(1)} ${sy(8)} H${tx(5)} V${sy(-4)}`} {...guide} stroke={p.force} />
          {label(161, 29, '4 s', p.forceText)}
          {label(203, 68, '−12 m', p.forceText)}
        </>}
      </>;
    }
    default: return null;
  }
}
