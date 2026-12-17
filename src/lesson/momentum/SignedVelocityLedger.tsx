import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { WallFig } from '@/content/types';
import { HollowArrow } from '@/figures/kit';
import { fixed, signed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

/** The two measured velocities are given; the change in momentum is not. */
export function SignedVelocityLedger({ figure }: { figure: WallFig }) {
  const { palette: p } = useTheme();
  const readings = [['Before', figure.u], ['After', -figure.back]] as const;
  const read = (v: number) => `${signed(v, 1)}\u00a0m/s`;
  return (
    <View testID="signed-velocity-ledger" style={styles.ledger}>
      <View style={styles.axisLine}>
        <Text style={[styles.axis, { color: p.ink }]}>Right is positive</Text>
        <Text style={[styles.axis, { color: p.ink }]}>{`${fixed(figure.m, 2)}\u00a0kg`}</Text>
      </View>
      <View style={[styles.row, { borderColor: p.lineStrong }]}>
        {readings.map(([label, velocity]) => (
          <View key={label} style={styles.column}>
            <Text style={[styles.phase, { color: p.muted }]}>{label}</Text>
            <Svg width={92} height={24} viewBox="0 0 92 24" accessible={false} aria-hidden>
              {velocity === 0 ? <Circle cx={46} cy={12} r={4} fill={p.ink} /> :
                <HollowArrow from={[46 - 18 * velocity, 12]} to={[46 + 18 * velocity, 12]} color={p.ink} weight="track" />}
            </Svg>
            <Text style={[styles.speed, { color: p.ink }]}>{read(velocity)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ledger: { gap: 7 },
  axisLine: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  axis: { fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 23 },
  row: { flexDirection: 'row', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  column: { flex: 1, minWidth: 0, alignItems: 'center', gap: 1 },
  phase: { fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  speed: { fontFamily: font.bodySemi, fontSize: 20, lineHeight: 26, fontVariant: ['tabular-nums'] },
});
