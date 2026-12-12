import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { trayTransfer as tray, trayTrials } from '@/physics/projectile-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { Body } from '../text';
import { ToolButton } from './Controls';

type Trial = typeof trayTrials[number];
const fast = trayTrials[2];
const metres = (v: number) => v.toFixed(3) + ' m';
const speedLabel = (t: Trial) => t.speed.toFixed(2) + ' m/s';

// Optional second page of Why. No new attempts or marks; the first tap is a prediction.
export function TraySpeedProbe() {
  const [picked, setPicked] = useState<Trial['location']>();
  const [trial, setTrial] = useState(fast);
  const prediction = picked === fast.location ? 'Correct.' : 'Not quite.';
  const verdict = trial === fast ? prediction + ' It passes the far edge.'
    : trial.location === 'Inside' ? 'Between the two edges.' : 'Short of the near edge.';
  return <View style={styles.block}>
    <Body style={styles.prompt} accessibilityLiveRegion="polite">
      {picked ? verdict : `Same tray. At ${speedLabel(fast)}, where is the ball when it reaches rim height?`}
    </Body>
    <RimView trial={picked ? trial : undefined} />
    <View style={styles.row}>
      {trayTrials.map(t => picked
        ? <ToolButton key={t.speed} label={speedLabel(t)} toggle selected={trial === t}
            onPress={() => { feedback.pick(); setTrial(t); }} />
        : <ToolButton key={t.location} label={t.location}
            onPress={() => { feedback.pick(); setPicked(t.location); }} />)}
    </View>
    {picked && <Body accessibilityLiveRegion="polite">
      {`The drop is still ${metres(tray.depth)}, so the time stays ${trial.time.toFixed(3)} s. Changing the speed moves the crossing point.`}
    </Body>}
  </View>;
}

// A fixed, enlarged section around the opening. The centre of the dot is the point mass.
const x = (distance: number) => 144 + 840 * (distance - (tray.minOffset + tray.maxOffset) / 2);
const near = x(tray.minOffset), far = x(tray.maxOffset);
const edges = `The tray runs from ${tray.minOffset.toFixed(2)} to ${tray.maxOffset.toFixed(2)} metres from release.`;

function RimView({ trial }: { trial?: Trial }) {
  const { palette: p, dark } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const label = trial
    ? `${edges} At ${trial.time.toFixed(3)} seconds the ball is ${metres(trial.distance)} from release. ${trial.location}.`
    : edges;
  return <View style={[styles.diagram, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={label}>
    <Svg width="100%" height="100%" viewBox="0 0 288 104" aria-hidden>
      <Line x1={12} x2={276} y1={47} y2={47} stroke={p.muted} strokeDasharray="4 4" strokeWidth={1.5} />
      <Path d={`M${near} 47 l6 17 H${far - 6} L${far} 47`} strokeWidth={3} stroke={teal.edge}
        fill={teal.fill} strokeLinejoin="round" strokeLinecap="round" />
      {[tray.minOffset, tray.maxOffset].map(offset => <SvgText key={offset} x={x(offset)} y={89}
        fontFamily={font.bodySemi} fontSize={16} fill={p.ink} textAnchor="middle">{offset.toFixed(2)} m</SvgText>)}
      <SvgText x={trial ? x(trial.distance) : 144} y={26} textAnchor="middle" fill={trial ? p.forceText : p.ink}
        fontSize={17} fontFamily={font.bodyBold}>{trial ? metres(trial.distance) : 'Distance from release'}</SvgText>
      {trial && <Circle cx={x(trial.distance)} cy={47} r={6} fill={blue.fill} stroke={blue.edge} strokeWidth={2.5} />}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  block: { gap: 12 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' },
  prompt: { fontFamily: font.bodyBold },
  diagram: { width: '100%', maxWidth: 420, aspectRatio: 288 / 104, alignSelf: 'center', borderRadius: radius.m },
});
