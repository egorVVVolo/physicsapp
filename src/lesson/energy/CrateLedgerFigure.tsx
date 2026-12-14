import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { G, Path, Rect } from 'react-native-svg';
import { Deck, Freight, useCopper, Vector, Wheel } from '@/figures/energy-kit';
import { sig } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, radius, stroke } from '@/theme/tokens';
import { ledgerShares, type CrateLedgerProps } from './ledger-geometry';

export type { CrateLedgerProps } from './ledger-geometry';

type Part = 'cargo' | 'support' | 'heating';

/** Neither the height of the lift nor the position of the moving parcel encodes a reading. */
function Load({ lift }: { lift: boolean }) {
  const { p, m, c } = useCopper();
  return <Svg width="100%" height="100%" viewBox="0 0 90 104">
    {lift ? <>
      <Path d="M81 97V9H38M77 36L55 12" stroke={m.metalSide} strokeWidth={6} fill="none" strokeLinecap="round" />
      <Rect x={43} y={5} width={34} height={17} rx={4} fill={c.side} />
      <Path d="M55 8V18M61 8V18M67 8V18" stroke={c.inner} strokeWidth={3} />
      <Wheel x={42} y={15} r={10} />
      <Path d="M41 25V35L15 71M41 35L66 71" stroke={p.label} strokeWidth={2} fill="none" />
      <Freight x={40} y={72} scale={0.72} />
      <Rect x={12} y={72} width={58} height={7} rx={2} fill={m.metalSide} />
      <Path d="M15 73H65" stroke={m.metal} strokeWidth={2} />
      <Deck x={5} y={94} width={81} />
      <Vector x={8} y={56} dy={-32} />
    </> : <>
      <Vector x={25} y={23} dx={48} />
      <Path d="M5 45H16M3 53H20M8 61H16" stroke={c.text} strokeWidth={2.5} strokeLinecap="round" />
      <Freight x={49} y={75} scale={0.83} />
      <Rect x={17} y={72} width={65} height={9} rx={2} fill={m.metalSide} />
      <Path d="M20 74H78" stroke={m.metal} strokeWidth={2} />
      <Wheel x={31} y={84} r={9} /><Wheel x={68} y={84} r={9} />
      <Deck x={4} y={93} width={82} />
    </>}
  </Svg>;
}

// The same marks identify each reading and its part of the strip, even in greyscale.
function Marking({ part, width, x = 0 }: { part: Part; width: number; x?: number }) {
  const { palette: p, level } = useTheme();
  const copper = level(levelColors.energy);
  return <G x={x} strokeWidth={stroke.body}>
    {part === 'cargo' ? <>
      <Rect y={1} width={width} height={18} fill={copper.text} />
      {Array.from({ length: Math.floor(width / 14) }, (_, i) =>
        <Path key={i} d={`M${3 + 14 * i} 15l9-10`} stroke={p.paper} />)}
    </> : part === 'support' ? <>
      <Rect y={1} width={width} height={18} fill={p.drawFill} />
      <Path d={`M2 7H${width - 2}M2 13H${width - 2}`} stroke={p.draw} />
    </> : <>
      <Rect y={1} width={width} height={18} fill={p.page} />
      {[-3, 3].map(offset =>
        <Path key={offset} d={`M${width / 2 + offset} 16c5-5-5-6 0-12`} fill="none" stroke={p.draw} />)}
    </>}
    <Rect y={1} width={width} height={18} fill="none" stroke={p.draw} strokeWidth={stroke.thin} />
  </G>;
}

function Ribbon({ shares }: { shares: readonly [number, number, number] }) {
  const [cargo, support, heating] = shares.map(value => 260 * value);
  return <Svg width="100%" height={20} viewBox="0 0 260 20" preserveAspectRatio="none">
    <Marking part="cargo" width={cargo} />
    <Marking part="support" width={support} x={cargo} />
    <Marking part="heating" width={heating} x={cargo + support} />
  </Svg>;
}

export function CrateLedgerFigure(props: CrateLedgerProps) {
  const { palette: p } = useTheme();
  const { fontScale } = useWindowDimensions();
  const [line, setLine] = useState(22);
  const stack = line > 24 || fontScale > 1.1;
  const { scene, inputJ, supportJ, dissipatedJ, usefulJ } = props;
  const lift = scene === 'lift';
  const shares = ledgerShares(props);
  const cargo = lift ? 'Crate' : 'Parcel';
  const support = lift ? 'Tray' : 'Carrier';
  const store = lift ? 'GPE' : 'KE';
  const gain = lift ? 'gain in gravitational potential energy' : 'gain in kinetic energy';
  const input = sig(inputJ / 1000);
  const summary = `${cargo} on a ${support.toLowerCase()}. Electrical input ${input} kilojoules. ` +
    `${cargo} ${gain}: ${shares ? usefulJ + ' joules' : 'unknown'}. ` +
    `${support} ${gain}: ${supportJ} joules. Drive heating: ${dissipatedJ} joules.`;
  const rows: [Part, string, string][] = [
    ['cargo', `${cargo} ${store}`, shares ? `${usefulJ} J` : '?'],
    ['support', `${support} ${store}`, `${supportJ} J`],
    ['heating', 'Heating', `${dissipatedJ} J`],
  ];
  return <View accessible accessibilityRole="image" accessibilityLabel={summary} aria-label={summary}
    style={[s.sheet, { backgroundColor: p.paper }]}>
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
      style={[s.content, stack && s.tight]}>
      <View style={[s.art, stack && s.smallArt]}><Load lift={lift} /></View>
      <View style={[s.row, stack ? s.stackInput : s.inset]}>
        <Text style={[s.label, { color: p.muted }]} onLayout={e => setLine(e.nativeEvent.layout.height)}>Input</Text>
        <Text style={[s.value, { color: p.ink }]}>{input} kJ</Text>
      </View>
      {rows.map(([part, label, value]) => <View key={part} style={[s.row, !stack && s.inset]}>
        <Svg width={18} height={18} viewBox="0 0 20 20"><Marking part={part} width={20} /></Svg>
        <Text style={[s.label, { color: p.ink }]}>{label}</Text>
        <Text style={[s.value, { color: p.ink }]}>{value}</Text>
      </View>)}
      {shares && <View style={s.ribbon}><Ribbon shares={shares} /></View>}
    </View>
  </View>;
}

const s = StyleSheet.create({
  sheet: { width: '100%', maxWidth: 430, alignSelf: 'center', borderRadius: radius.m, padding: 10 },
  content: { gap: 5, minHeight: 104 },
  tight: { gap: 3 },
  art: { position: 'absolute', width: 88, height: 104, top: 0, left: 0 },
  smallArt: { width: 69, height: 76 },
  inset: { marginLeft: 94 },
  stackInput: { marginLeft: 76, flexWrap: 'wrap', minHeight: 76 },
  row: { flexDirection: 'row', alignItems: 'center', columnGap: 5 },
  label: { flexGrow: 1, flexShrink: 1, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 22 },
  value: { flexShrink: 0, fontFamily: font.bodySemi, fontSize: 17, lineHeight: 22 },
  ribbon: { marginTop: 4 },
});
