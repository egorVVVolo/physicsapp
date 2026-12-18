import { useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useTweens } from '@/figures/anim';
import { Sheet } from '@/figures/Sheet';
import { Diver } from '@/figures/forces/AirRig';
import { Cargo, Note, Rail, Trolley, useRig, Vector } from '@/figures/forces/Studio';
import { MomentumDrawing } from '@/figures/MomentumDrawing';
import { fixed } from '@/physics/format';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { ToolButton } from '../motion/Controls';
import { Body, Prompt } from '../text';
import type { ForceTrial, Shot } from './force-trial';

type TrackShot = Extract<Shot, { kind: 'track' }>;
type Photos = Extract<Shot, { kind: 'photos' }>;
type SpeedShot = Extract<Shot, { kind: 'gain' }>;

/** The clock, origin and scale are identical for the two settings. */
function Track(shot: TrackShot) {
  const { object, points, limit, elapsed } = shot;
  const { p, violet } = useRig();
  const x = (s: number) => 38 + 252 * s / limit;
  const last = points[points.length - 1];
  const distance = object === 'crate' ? `${fixed(last, 2)} m` : `${fixed(last * 100, 0)} cm`;
  const reading = shot.object === 'trolley' ? `a = ${fixed(shot.acceleration, 2)} m/s²` : '';
  const tension = shot.object === 'trolley' ? `String tension ${fixed(shot.tension, 2)} N. Acceleration ${fixed(shot.acceleration, 2)} metres per second squared.` : '';
  return <MomentumDrawing description={`The ${object} travels ${distance} in ${fixed(elapsed, 2)} seconds. The gaps between photos ${object === 'crate' ? 'stay equal' : 'grow'}. ${tension}`}>
    <Note primary x={170} y={31} size={24}>{`${distance} in ${fixed(elapsed, 2)} s`}</Note>
    <Rail x={5} y={125} w={330} />
    <Path d={`M38 77V166 M${x(last)} 125V166`} stroke={p.muted} strokeWidth={2} strokeDasharray="4 5" />
    {shot.object === 'crate'
      ? <Cargo x={x(last)} y={96.2} scale={0.9} />
      : <>
        <Note primary x={170} y={65} size={23} ink={p.forceText}>{reading}</Note>
        <Trolley x={x(last)} y={125} w={82} roll={last * 500} />
        <Vector x1={x(last) + 41} x2={x(last) + 41 + shot.tension * 14} y1={97} y2={97} color={p.force} />
      </>}
    <Path d={`M38 166H${x(last)}`} stroke={violet.text} strokeWidth={3} />
    {points.map((s, i) => <Circle key={i} cx={x(s)} cy={166} r={i === points.length - 1 ? 9 : 5}
      fill={violet.text} stroke={p.page} strokeWidth={1.5} />)}
  </MomentumDrawing>;
}

function PhotoStrip({ interval, times, positions }: Photos) {
  const { p, violet } = useRig();
  const ys = positions.map(s => 26 + 136 * s / positions[2]);
  // Move only the measuring bracket. The three photos stay registered;
  // moving them would imply a different trajectory.
  const [top, bottom] = useTweens([
    { to: ys[interval], ms: 155 }, { to: ys[interval + 1], ms: 155 },
  ]);
  const gap = fixed(positions[interval + 1] - positions[interval], 0);
  return <MomentumDrawing description={`From ${times[interval]} to ${times[interval + 1]} seconds, Ines falls ${gap} metres.`}>
    {ys.map((y, i) => <G key={i} opacity={i === interval || i === interval + 1 ? 1 : 0.65}>
      <Note primary x={82} y={y + 8} anchor="end">{`${times[i]} s`}</Note>
      <Path d={`M93 ${y}H225`} stroke={p.muted} strokeWidth={2} strokeDasharray="4 5" />
      <Diver x={150} y={y} scale={0.57} suspension={i * 0.125} />
    </G>)}
    <Path d={`M211 ${top}h18 M220 ${top}V${bottom} M211 ${bottom}h18`}
      fill="none" stroke={violet.text} strokeWidth={4} strokeLinecap="round" />
    <Note primary x={240} y={(top + bottom) / 2 + 8} size={25} anchor="start" ink={violet.text}>{`${gap} m`}</Note>
  </MomentumDrawing>;
}

function SpeedBars({ start, end, limit }: SpeedShot) {
  const { p, violet, enamel } = useRig();
  return <MomentumDrawing description={`Speed rises from ${fixed(start, 1)} to ${fixed(end, 1)} metres per second in one second.`}>
    {[start, end].map((speed, i) => <G key={i} transform={`translate(15 ${i * 88 + 10})`}>
      <Note primary x={0} y={28} anchor="start">{i ? '1 s later' : 'Start'}</Note>
      <Note primary x={310} y={28} anchor="end" ink={violet.text}>{`${fixed(speed, 1)} m/s`}</Note>
      <Rect x={0} y={43} width={310} height={21} rx={4} fill={p.drawFill} />
      <Rect x={0} y={43} width={310 * speed / limit} height={21} rx={4} fill={enamel} />
      <Path d={`M${310 * speed / limit} 40v27`} stroke={violet.text} strokeWidth={4} />
    </G>)}
  </MomentumDrawing>;
}

function Evidence({ shot, figN }: { shot: Shot; figN: number }) {
  if (shot.kind === 'rig') return <Sheet fig={shot.fig} n={figN} live={shot.live} />;
  return <View style={styles.drawing}>
    <Svg width="100%" height="100%" viewBox="0 0 340 190">
      {shot.kind === 'track' ? <Track {...shot} /> : shot.kind === 'photos' ? <PhotoStrip {...shot} /> : <SpeedBars {...shot} />}
    </Svg>
  </View>;
}

export function ForceTest({ trial, figN, onBack }: { trial: ForceTrial; figN: number; onBack: () => void }) {
  const [selected, setSelected] = useState<number>(trial.initial ?? 0);
  const c = trial.cases[selected];
  const { height } = useWindowDimensions();
  // The lift sheet already has a heading about the riders. On the shortest
  // phones, keep the controls beside the cabins, not on a page of their own.
  const showTitle = height > 680 || c.shot.kind !== 'rig' || c.shot.fig.kind !== 'lift';
  return <Frame footer={<MainButton label="Back to question" onPress={onBack} />}>
    {showTitle && <Prompt>{trial.title}</Prompt>}
    <View style={styles.model} testID="force-comparison">
      <Evidence shot={c.shot} figN={figN} />
      <View style={styles.row}>
        {trial.cases.map(({ label }, i) => <View style={styles.button} key={label}>
          <ToolButton label={label} toggle selected={selected === i} onPress={() => setSelected(i)} />
        </View>)}
      </View>
    </View>
    <Body accessibilityLiveRegion="polite">{c.reason}</Body>
  </Frame>;
}

const styles = StyleSheet.create({
  drawing: { aspectRatio: 340 / 190, width: '100%' },
  model: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
});
