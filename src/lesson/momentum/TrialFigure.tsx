import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { ForceArrow, SheetScale } from '@/figures/draw';
import { Dim, HollowArrow } from '@/figures/kit';
import { Bearing, Cart, EndStop, Label, Plank, Rail, Stand } from '@/figures/momentum/LabKit';
import { Cargo } from '@/figures/momentum/BeamLoads';
import { fixed, signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { formatSetting, type Trial } from './trials';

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
export function TrialFigure({ t, value }: { t: Trial; value: number }) {
  const { palette: p } = useTheme();
  const description = `${setup(t, value)} ${t.caption}: ${formatSetting(t, value)}.`;
  return <View style={{ width: '100%', maxWidth: 430, aspectRatio: 340 / 188, alignSelf: 'center' }}
    accessible accessibilityLabel={description} accessibilityRole="image">
    <SheetScale.Provider value={.84}>
      <Svg width="100%" height="100%" viewBox="0 0 340 188" aria-hidden>
        {t.kind === 'rebound' && <>
          <Label x={9} y={22} text={`Before: ${speed(t.u)}`} anchor="start" />
          <Label x={331} y={22} text="Right is +" color={p.label} anchor="end" />
          <Rail y={80} slim end={311} />
          <EndStop x={311} y={80} h={39} />
          <Cart rear={30} floor={80} facing={1} text={`${fixed(t.mass, 2)} kg`} buffer="spring" tone="A" />
          <HollowArrow from={[145, 53]} to={[145 + 52 * t.u, 53]} color={p.ink} weight="track" />
          <Label x={9} y={112} text={`After: ${speed(value)}`} anchor="start" />
          <Rail y={173} slim end={311} />
          <EndStop x={311} y={173} h={39} />
          {/* Snapshot a fixed interval after impact: Δx on the track is proportional to v. */}
          <Cart rear={206 + value * 31} floor={173} facing={1} text={`${fixed(t.mass, 2)} kg`} buffer="spring" tone="A" />
          {value === 0 ? <Circle cx={191} cy={147} r={3.5} fill={p.ink} /> :
            <HollowArrow from={[195 + value * 31, 147]} to={[195 + value * 83, 147]} minLen={3} color={p.ink} weight="track" />}
        </>}
        {t.kind === 'gates' && <>
          <Label x={65} y={21} text={speed(t.u)} />
          <Label x={170} y={21} text="Right is +" color={p.label} />
          <Label x={275} y={21} text={speed(t.w)} />
          <Rail y={81} slim />
          <Cart rear={18} floor={81} facing={1} text={`A ${fixed(t.a, 1)} kg`} buffer="putty" tone="A" />
          <Cart rear={322} floor={81} facing={-1} text={`B ${fixed(t.b, 1)} kg`} buffer="none" tone="B" />
          <HollowArrow from={[131, 53]} to={[131 + t.u * 22, 53]} color={p.ink} weight="track" />
          <HollowArrow from={[223, 53]} to={[223 + t.w * 22, 53]} color={p.ink} weight="track" />
          <Label x={170} y={112} text={`Together: ${speed(t.v)}`} />
          <Label x={26} y={143} text="Δp" />
          <Path d="M56 133H316M186 127V139" stroke={p.label} strokeWidth={1.5} opacity={.5} />
          {value === 0 ? <Circle cx={186} cy={133} r={4} fill={p.ink} /> :
            <ForceArrow x1={186} y1={133} x2={186 + value * 130} y2={133} color={p.ink} />}
          <Label x={56} y={163} text="−1" />
          <Label x={186} y={163} text="0" />
          <Label x={186} y={183} text="Δp / (kg m s⁻¹)" color={p.label} size={14} />
          <Label x={316} y={163} text="+1" />
        </>}
        {t.kind === 'turn' && <G>
          <Dim a={[170 - t.d1 * 440, 26]} b={[170, 26]} text={`${fixed(t.d1, 2)} m`} />
          <Dim a={[170, 26]} b={[170 + t.d2 * 440, 26]} text={`${fixed(t.d2, 2)} m`} />
          <Stand x={170} top={69} base={106} />
          <Plank x={20} y={66} width={298} thickness={18} />
          <Bearing x={170} y={66} />
          {[-1, 1].map(side => {
            const x = 170 + (side < 0 ? -t.d1 : t.d2) * 440;
            const strength = side < 0 ? t.left : value;
            return <G key={side}>
              <Path d={`M${x} 33V59`} strokeDasharray="2 3" stroke={p.label} strokeWidth={1.5} />
              <Circle cx={x} cy={75} r={3.5} fill={p.force} />
              {strength > 0 && <ForceArrow x1={x} y1={75} x2={x} y2={75 + strength * 3.4} color={p.force} />}
              <Label x={x - side * 15} y={107} text={`${fixed(strength, 0)} N`} color={p.forceText} anchor={side < 0 ? 'start' : 'end'} />
            </G>;
          })}
        </G>}
        {t.kind === 'bridge' && <>
          <Label x={170} y={20} text={`Uniform beam · ${t.plank} N`} />
          <Stand x={28} top={109} base={147} trestle />
          <Stand x={312} top={109} base={147} trestle />
          <Plank x={28} y={101} width={284} thickness={16} />
          <Cargo x={28 + value * 284 / t.length} y={93} width={40} />
          <Label x={28 + value * 284 / t.length} y={45} text={`${t.box} N`} />
          <ForceArrow x1={170} x2={170} y1={101} y2={135} color={p.force} />
          <Circle cx={170} cy={101} r={3.5} fill={p.force} />
          <Dim a={[28, 169]} b={[312, 169]} text={`${fixed(t.length, 1)} m`} />
        </>}
      </Svg>
    </SheetScale.Provider>
  </View>;
}
