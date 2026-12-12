import { useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { sig } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors, radius, stroke } from '@/theme/tokens';
import { ledgerShares, type CrateLedgerProps } from './ledger-geometry';

export type { CrateLedgerProps } from './ledger-geometry';

type Part = 'cargo' | 'support' | 'heating';

/** Neither the height of the lift nor the position of the moving parcel encodes a reading. */
function Load({ lift }: { lift: boolean }) {
  const { material: m, palette: p, level } = useTheme();
  const copper = level(levelColors.energy);
  return <Svg width="100%" height="100%" viewBox="0 0 90 104">
    <G stroke={p.draw} strokeWidth={stroke.thin} strokeLinejoin="round" strokeLinecap="round">
      {lift ? <>
        <Rect x={77} y={5} width={7} height={94} rx={2} fill={m.metal} />
        <Path d="M81 11v80" stroke={p.muted} />
        <Path d="M15 22h56v-9h9v12H15Z" fill={m.metalSide} />
        <Rect x={24} y={7} width={32} height={15} rx={4} fill={copper.inner} />
        <Path d="M30 11v7m5-7v7m5-7v7m5-7v7" stroke={copper.lip} />
        <Circle cx={59} cy={14} r={10} fill={m.metal} />
        <Circle cx={59} cy={14} r={5} fill={copper.face} />
        <Path d="M69 14v65" strokeWidth={stroke.body} />
        <Rect x={66} y={66} width={11} height={20} rx={2} fill={m.metalSide} />
        <Path d="M71 99h17" strokeWidth={stroke.body} />
      </> : <>
        <Path d="M4 49h17M9 55h9M2 61h17" stroke={p.muted} strokeWidth={stroke.body} />
        <Path d="M4 88h82l-5 5H9Z" fill={m.metal} />
        {[31, 69].map(cx => <G key={cx}>
          <Circle cx={cx} cy={80} r={8} fill={m.rubber}/>
          <Circle cx={cx} cy={80} r={4} fill={m.metal} stroke={p.muted}/>
        </G>)}
      </>}
      <G x={lift ? 12 : 27} y={lift ? 36 : 28}>
        <Path d="M0 5 7 0H46L39 5Z" fill={copper.soft} />
        <Path d="M39 5 46 0V37L39 42Z" fill={m.woodSide} />
        <Rect y={5} width={39} height={37} fill={lift ? m.wood : m.plastic} />
        {lift ? <>
          <Path d="M4 10H35V37H4ZM4 19H35M4 28H35" fill="none" stroke={p.muted} />
          <Path d="M0 36 33 5H39V10L6 42H0Z" fill={copper.inner} />
          <Path d="M2 7h1m33 33h1" strokeWidth={stroke.body} />
        </> : <>
          <Path d="M15 42V5L22 0H31L24 5V42Z" fill={copper.inner}/>
          <Rect x={27} y={28} width={9} height={8} rx={1} fill={p.page}/>
        </>}
      </G>
      <G x={lift ? 5 : 17} y={lift ? 78 : 70}>
        <Rect width={69} height={9} rx={2} fill={m.metal} strokeWidth={stroke.body}/>
        <Path d="M5 5H64" stroke={p.muted} strokeWidth={stroke.body} />
      </G>
    </G>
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
