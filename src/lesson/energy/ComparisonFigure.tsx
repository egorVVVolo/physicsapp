// Fixed view box: the apparatus fills the first frame without waiting on
// onLayout. The dark, open arrows indicate travel, the blue ones forces.
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Car, Datum, Label, useCopper, Vector } from '@/figures/energy-kit';
import { fixed, signed } from '@/physics/format';
import type { Evidence } from './comparison';
import { ConstraintFigure } from './ConstraintFigure';

type Sample<K extends Evidence['kind']> = Extract<Evidence, { kind: K }>;

function Pulls({ trial: t }: { trial: Sample<'pull'> }) {
  const { p, c, m } = useCopper();
  return <>
    <Path d="M170 8V162" stroke={p.lineStrong} strokeWidth={1.5} />
    {[t.left, t.right].map((work, i) => {
      const dx = i ? -34 : 34;
      const dy = -Math.sqrt(3) * 34;
      return <G key={i} transform={`translate(${85 + i * 170} 0)`}>
        <Label x={0} y={24} size={20}>{i ? '120°' : '60°'}</Label>
        <Path d="M-60 114H60" stroke={p.lineStrong} strokeWidth={3} />
        <Path d="M-8 73V64H8V73" stroke={m.rubber} strokeWidth={4} fill="none" />
        <Rect x={-18} y={69} width={36} height={40} rx={6} fill={c.side} />
        <Rect x={-18} y={69} width={31} height={40} rx={6} fill={c.face} />
        <Path d="M-10 75V103M-2 75V103M6 75V103" stroke={c.inner} strokeWidth={3} strokeLinecap="round" />
        <Circle cx={-12} cy={110} r={4} fill={p.draw} /><Circle cx={12} cy={110} r={4} fill={p.draw} />
        <Path d={`M${dx} ${90 + dy}V90H0`} fill="none" stroke={p.force} strokeWidth={2} strokeDasharray="4 3" />
        <Vector x={0} y={90} dx={dx} dy={dy} force />
        {t.bearing === 90 ? <Vector x={i ? 53 : -53} y={116} dy={-56} />
          : <Vector x={t.bearing ? 28 : -28} y={126} dx={t.bearing ? -56 : 56} />}
        <Datum x={0} y={161} size={26}>{signed(work, t.bearing === 90 ? 1 : 0) + ' J'}</Datum>
      </G>;
    })}
  </>;
}

function Barrier({ trial: t }: { trial: Sample<'barrier'> }) {
  const { p } = useCopper();
  const x = 81, limit = x + 112;
  return <>
    <Label x={limit} y={22} size={19} strong>{t.cap / 1000 + ' kJ limit'}</Label>
    {[t.light, t.heavy].map((energy, i) => {
      const end = x + energy / t.cap * 112;
      return <G key={i} transform={`translate(0 ${33 + i * 70})`}>
        <Car x={41} y={40} scale={0.42} van={!!i} />
        <Label x={41} y={61} size={17}>{t.mass / (i ? 1 : 2) + ' kg'}</Label>
        <Datum x={320} y={22} anchor="end" size={23}>{fixed(energy / 1000, 1) + ' kJ'}</Datum>
        <Rect x={x} y={34} width={240} height={15} rx={5} fill={p.line} />
        <Rect x={x} y={34} width={end - x} height={15} rx={4} fill={energy > t.cap ? p.bad : p.ok} />
        <Path d={`M${end} 30V53`} stroke={p.ink} strokeWidth={2.5} />
      </G>;
    })}
    <Path d={`M${limit} 28V161`} stroke={p.ink} strokeDasharray="6 4" strokeWidth={2} />
  </>;
}

function Fall({ trial: t }: { trial: Sample<'drop'> }) {
  const { p, c } = useCopper();
  const y = 35 + (1 - t.height / t.release) * 94;
  return <>
    {[t.light, t.heavy].map((stores, i) => <G key={i} transform={`translate(${170 * i} 0)`}>
      <Label x={80} y={22} size={20} strong>{t.mass * (i + 1) + ' kg'}</Label>
      <Path d="M30 35V129M14 35H46M14 129H46" strokeWidth={3} stroke={p.lineStrong} fill="none" />
      <Path d="M9 82H51" strokeWidth={2.4} stroke={c.text} strokeDasharray="4 3" />
      <Circle cx={30} cy={y} r={11} fill={c.side} />
      <Circle cx={28} cy={y - 2} r={8} fill={c.face} />
      <Label x={154} y={47} size={17} anchor="end" color={p.muted}>Kinetic</Label>
      <Datum x={154} y={72} size={23} anchor="end">{'≈' + fixed(stores.kinetic, 0) + ' J'}</Datum>
      <Label x={154} y={102} size={17} anchor="end" color={p.muted}>GPE</Label>
      <Datum x={154} y={127} size={23} anchor="end">{'≈' + fixed(stores.potential, 0) + ' J'}</Datum>
    </G>)}
    <Label x={170} y={161} strong size={19}>{'≈' + fixed(t.time, 1) + ' s · ' + fixed(t.height, 0) + ' m above ground'}</Label>
  </>;
}

function Gates({ trial: t }: { trial: Sample<'gates'> }) {
  const { p, c } = useCopper();
  return <>
    <Label x={170} y={22} strong size={19}>{t.drag + ' N of drag · ' + t.power + ' W to match it'}</Label>
    {[t.near, t.far].map(({ distance, time, work }, i) => {
      const length = 176 * distance / t.far.distance;
      return <G key={i} transform={`translate(20 ${37 + i * 68})`}>
        <Label x={0} y={19} size={19} anchor="start">{distance + ' m in ' + time + ' s'}</Label>
        <Datum x={298} y={41} size={24} anchor="end">{work + ' J'}</Datum>
        {Array.from({ length: time }, (_, j) => <Rect key={j} x={j * length / time} y={36}
          width={length / time - 3} height={14} rx={3} fill={j % 2 ? c.side : c.face} />)}
        <Path d={`M${length} 54V24h19l-5 7 5 7h-19`} fill={p.draw} stroke={p.draw} strokeWidth={2.5} />
      </G>;
    })}
  </>;
}

export function ComparisonFigure({ trial, label }: { trial: Evidence; label: string }) {
  const { p } = useCopper();
  return <View style={[s.drawing, { backgroundColor: p.paper }]} accessible
    accessibilityRole="image" accessibilityLabel={label} testID="energy-pair">
    <Svg aria-hidden width="100%" height="100%" viewBox="0 0 340 172">
      {trial.kind === 'pull' ? <Pulls trial={trial} />
        : trial.kind === 'barrier' ? <Barrier trial={trial} />
        : trial.kind === 'drop' ? <Fall trial={trial} />
        : trial.kind === 'gates' ? <Gates trial={trial} /> : <ConstraintFigure trial={trial} />}
    </Svg>
  </View>;
}

const s = StyleSheet.create({
  drawing: { width: '100%', maxWidth: 450, alignSelf: 'center', aspectRatio: 340 / 172, borderRadius: 16 },
});
