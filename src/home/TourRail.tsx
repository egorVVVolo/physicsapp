import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { font, levelColors } from '@/theme/tokens';

const stations = [levelColors.motion, levelColors.forces, levelColors.fluids] as const;

/** The numbers are stops on this tour, never lesson marks. */
export function TourRail({ stop, compact = false }: { stop: 0 | 1 | 2 | 3; compact?: boolean }) {
  const { level, palette: p } = useTheme();
  return <View testID="app-tour-progress" accessible accessibilityRole="progressbar"
    accessibilityLabel="App tour" accessibilityValue={{ min: 0, max: 3, now: stop, text: stop ? `Step ${stop} of 3` : 'Three stops' }}
    style={s.row}>
    <Text style={[s.number, { color: p.muted }]}>{stop} / 3</Text>
    {!compact && <View style={s.track} aria-hidden>
      {stations.map((tone, index) => <View key={index} style={[s.segment,
        { backgroundColor: index < stop ? level(tone).text : p.lineStrong }]} />)}
    </View>}
  </View>;
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  number: { fontFamily: font.displaySemi, fontSize: 17, lineHeight: 22 },
  track: { flexDirection: 'row', gap: 4 },
  segment: { width: 22, height: 5, borderRadius: 3 },
});
