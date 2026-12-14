import { useState } from 'react';
import { View } from 'react-native';
import { Circle, Line, Path, Rect } from 'react-native-svg';
import { beaconReading, dropFrames } from '@/physics/motion-evidence';
import { workoutWall } from '@/physics/motion-workout';
import { components } from '@/physics/vectors';
import { useTheme } from '@/theme/ThemeContext';
import { motionTrace } from '@/theme/tokens';
import { ToolButton } from './Controls';
import { EvidenceLabel, EvidencePanel } from './EvidencePaper';

export function BeaconBearing() {
  const { dark, palette: p } = useTheme();
  const blue = motionTrace[dark ? 'dark' : 'light'].blue;
  const { distance, westOfNorth } = beaconReading;
  const o = { x: 158, y: 112 };
  const leg = components(distance, westOfNorth);
  const x = o.x - 4.7 * leg.across, y = o.y - 4.7 * leg.along;
  const a = components(30, westOfNorth);
  return <EvidencePanel title="Beacon bearing" height={142}
    description={`Compass, north up and east right. A ${distance}-metre arrow goes from the origin to the beacon in the north-west quadrant. The marked angle of ${westOfNorth} degrees is between north and the arrow, not between west and the arrow.`}>
    <Path d={`M42 ${o.y}h225m-5-4 5 4-5 4M${o.x} 122V11m-4 5 4-5 4 5`} fill="none" stroke={p.muted} strokeWidth={1.6} />
    <EvidenceLabel x={o.x + 11} y={17} align="start">N</EvidenceLabel>
    <EvidenceLabel x={278} y={o.y + 5} align="start">E</EvidenceLabel>
    <Path d={`M${o.x} ${o.y}L${x} ${y}`} fill="none" stroke={blue.edge} strokeWidth={3} />
    <Path d={`M${x+0.6} ${y+10} L${x} ${y} L${x+8.5} ${y+5.5}`} fill="none" stroke={blue.edge} strokeWidth={2.5} strokeLinecap="round" />
    <Path d={`M${o.x} ${o.y-30}A30 30 0 0 0 ${o.x-a.across} ${o.y-a.along}`} fill="none" stroke={p.ink} strokeWidth={1.4} />
    <EvidenceLabel x={99} y={65}>{distance} m</EvidenceLabel><EvidenceLabel x={142} y={66} size={14}>{westOfNorth}°</EvidenceLabel>
    <Circle cx={o.x} cy={o.y} r={3.5} fill={p.ink} /><EvidenceLabel x={o.x} y={135}>Origin</EvidenceLabel>
  </EvidencePanel>;
}

export function DropTriggerFrames() {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const [selected, setSelected] = useState(0);
  const f = dropFrames[selected];
  const beamY = 76;
  const ballY = selected === 2 ? beamY - 6 : 25;
  return <View style={{gap: 6}}>
    <EvidencePanel title="Drop rig · video frames" height={98} description={f.description}>
      <Path d="M56 5v76h36M56 7h47" fill="none" stroke={p.muted} strokeWidth={2} />
      <Path d={selected === 0 ? 'M99 10v10l3 2m9-12v10l-3 2' : 'M97 10v8l-3 3m19-11v8l3 3'}
        fill="none" stroke={p.ink} strokeWidth={2} />
      <Rect x={55} y={beamY-5} width={9} height={10} rx={2} fill={p.muted} />
      <Line x1={64} x2={133} y1={beamY} y2={beamY} stroke={teal.edge} strokeWidth={2} strokeDasharray="4 3" />
      <Rect x={133} y={beamY-5} width={8} height={10} rx={2} fill={p.muted} />
      <Circle cx={105} cy={ballY} r={6} fill={blue.fill} stroke={blue.edge} strokeWidth={2} />
      <EvidenceLabel x={184} y={23} align="start" size={14}>Timer</EvidenceLabel>
      <EvidenceLabel x={184} y={51} align="start" size={27}>{f.clock}</EvidenceLabel>
      <EvidenceLabel x={184} y={77} align="start" size={18}>{f.ball}</EvidenceLabel>
      <EvidenceLabel x={100} y={beamY + 17} size={13}>Light gate</EvidenceLabel>
    </EvidencePanel>
    <View style={{flexDirection:'row',gap:6}}>
      {dropFrames.map((event,i)=><View key={event.label} style={{flex:1}}>
        <ToolButton label={event.label} selected={i === selected} onPress={()=>setSelected(i)} />
      </View>)}
    </View>
  </View>;
}

/** An evidence sketch, not a model trajectory: the ball is drawn only at release. */
export function RunwaySideView() {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const { launch, height, distance } = workoutWall;
  const floor = 114, release = 39, edge = 77, face = 225;
  const top = floor - (floor - release) * height / launch.h;
  return <EvidencePanel title="Side view · not to scale" height={157}
    description={`Side view, not to scale. A ball starts ${launch.h} metres above the floor, moving horizontally right at ${launch.u} metres per second. The near face of a ${height}-metre wall is ${distance} metres to the right of release on the same level floor.`}>
    <Path d={`M11 ${release + 5}H${edge}V${floor}H11Z`} fill={blue.fill} />
    <Path d={`M11 ${release + 5}H${edge}V${floor}`} fill="none" stroke={blue.edge} strokeWidth={2} />
    <Path d={`M12 ${floor}H299`} stroke={p.muted} strokeWidth={1.7} />
    <Path d={`M20 ${release}v${floor-release}m-4 0h8M16 ${release}h8`} fill="none" stroke={p.ink} strokeWidth={1.4} />
    <EvidenceLabel x={48} y={87} size={23}>{launch.h} m</EvidenceLabel>
    <Circle cx={edge} cy={release} r={6} stroke={blue.edge} strokeWidth={2} fill={p.ink} />
    <Path d={`M${edge+10} ${release}h79m-10-7 10 7-10 7`} fill="none" stroke={blue.edge} strokeWidth={3.8} strokeLinejoin="round" />
    <EvidenceLabel x={126} y={28} size={23}>{launch.u} m/s</EvidenceLabel>
    <Rect x={face} y={top} width={16} height={floor-top} fill={teal.fill} stroke={teal.edge} strokeWidth={2} />
    <Path d={`M${face+16} ${top}l10-17h11`} fill="none" stroke={p.muted} strokeWidth={1.5} />
    <EvidenceLabel x={300} y={84} size={22} align="end">{height} m wall</EvidenceLabel>
    <Path d={`M${edge} 128v13m0-6h40m68 0h40m0-7v13`} fill="none" stroke={p.muted} strokeWidth={1.5} />
    <EvidenceLabel x={(edge+face)/2} y={143} size={23}>{distance} m</EvidenceLabel>
  </EvidencePanel>;
}
