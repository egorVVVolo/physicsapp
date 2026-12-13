import { useState } from 'react';
import { View } from 'react-native';
import { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { carriageStills, stationFrame, stationTrains } from '@/physics/motion-evidence';
import { useTheme } from '@/theme/ThemeContext';
import { motionTrace } from '@/theme/tokens';
import { ToolButton } from './Controls';
import { EvidenceLabel, EvidencePanel } from './EvidencePaper';

export function CarriageStrobe() {
  const { dark, palette: p } = useTheme();
  const blue = motionTrace[dark ? 'dark' : 'light'].blue;
  const toX = (metres: number) => 278 + metres * 29;
  const spoken = carriageStills.map(({ time, x }) => `at ${time} ${time === 1 ? 'second' : 'seconds'}, ${x === 0 ? '0' : 'minus ' + Math.abs(x)} metres`).join('; ');
  return <EvidencePanel title="Strobe photo · one flash per second" height={78}
    description={'East points right. The same carriage is recorded on the track: ' + spoken + '. The last two images are closer together.'}>
    <Line x1={22} x2={299} y1={47} y2={47} stroke={p.lineStrong} strokeWidth={2} />
    {carriageStills.map(({ time, x }) => <G key={time}>
      <EvidenceLabel x={toX(x)} y={18}>{time} s</EvidenceLabel>
      <Rect x={toX(x)-12} y={28} width={24} height={11} rx={3} fill={blue.fill} stroke={blue.edge} strokeWidth={1.7} />
      <Circle cx={toX(x)-7} cy={43} r={3.5} fill={p.ink} /><Circle cx={toX(x)+7} cy={43} r={3.5} fill={p.ink} />
      <EvidenceLabel x={toX(x)} y={70}>{x < 0 ? '−' + -x : x} m</EvidenceLabel>
    </G>)}
  </EvidencePanel>;
}

export function TrainSnapshots() {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = motionTrace[dark ? 'dark' : 'light'];
  const [time, setTime] = useState<0 | 1>(0);
  const position = stationFrame(time);
  const toX = (metres: number) => 125 + metres * 8.5;
  const rows = [
    { name: 'Faster train', v: stationTrains.ahead, m: position.ahead, c: blue, y: 22, camera: false },
    { name: 'Camera train', v: stationTrains.camera, m: position.camera, c: teal, y: 68, camera: true },
  ];
  return <View style={{gap: 6}}>
    <EvidencePanel title="Station view · east →" height={106}
      description={`Station view at ${time} ${time === 1 ? 'second' : 'seconds'}. The faster train moves east at ${stationTrains.ahead} metres per second; its nose is at ${position.ahead} metres. The camera train moves east at ${stationTrains.camera} metres per second; its nose is at ${position.camera} metres.`}>
      <Line x1={toX(0)} x2={toX(0)} y1={4} y2={91} stroke={p.muted} strokeWidth={1.3} strokeDasharray="3 4" />
      {rows.map(({name,v,m,c,y,camera})=><G key={name}>
        <EvidenceLabel x={3} y={y-3} align="start">{name}</EvidenceLabel>
        <EvidenceLabel x={3} y={y+14} align="start" size={14}>{v} m/s</EvidenceLabel>
        <Line x1={99} x2={301} y1={y+9} y2={y+9} stroke={p.lineStrong} />
        <Path d={`M${toX(m)-24} ${y-8}h17q5 0 7 11h-24z`} fill={c.fill} stroke={c.edge} strokeWidth={1.6} />
        {camera && <Rect x={toX(m)-18} y={y-5} width={7} height={4.5} fill={p.ink} />}
        <Circle cx={toX(m)-18} cy={y+6} r={2.6} fill={p.ink}/><Circle cx={toX(m)-5} cy={y+6} r={2.6} fill={p.ink}/>
      </G>)}
      <EvidenceLabel x={toX(0)} y={103}>Post</EvidenceLabel>
    </EvidencePanel>
    <View style={{flexDirection:'row',gap:8}}>
      {([0,1] as const).map(t => <View key={t} style={{flex:1}}><ToolButton label={t + ' s'} selected={time===t} onPress={()=>setTime(t)}/></View>)}
    </View>
  </View>;
}
