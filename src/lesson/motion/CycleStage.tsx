import Svg, { Circle, G, Image, Line, Path, Rect } from 'react-native-svg';
import { Label, blue, ink } from './plot';
import { cycleRide, rounded } from '@/physics/motion-lab';

const rider = require('../../../assets/motion/cyclist.png');
export function CycleStage({ ride, twin, time }: { ride: ReturnType<typeof cycleRide>; twin: number; time: number }) {
  // A front wheel is the measuring point for both riders in both lanes.
  const x = (distance: number) => 76 + 245*distance/ride.length;
  const shots = (y:number, distance:number, opacity:number) => <Image href={rider} x={x(distance)-64} y={y-47} width={70} height={48} opacity={opacity}/>;
  const sw=x(ride.change), end=x(ride.length);
  const clock = rounded(time,1).toFixed(1);
  return <Svg width="100%" height="100%" viewBox="0 0 350 248" accessibilityLabel={`At ${clock} seconds the cyclist is at ${rounded(ride.at(time),1)} metres and the twin is at ${rounded(Math.min(ride.length,twin*time),1)} metres.`}>
    <Rect width={350} height={248} rx={19} fill="#EAF3FF"/>
    <Path d="M0 113 Q75 74 125 86 T247 77 T350 65 V190 H0Z" fill="#D6E8FB"/>
    <Path d="M0 120 Q68 97 117 108 T245 101 T350 96 V188 H0Z" fill="#C5DDF0"/>
    <Rect y={124} width={350} height={72} fill="#D0DBE9"/>
    <Line x1={0} x2={350} y1={154} y2={154} stroke="#F7FAFF" strokeDasharray="9 7" strokeWidth={2}/>
    {[x(0),sw,end].map((p,i)=><Line key={i} x1={p} x2={p} y1={113} y2={195} stroke={i===2?ink:'#5A728B'} strokeDasharray={i===2?'3 3':'4 5'} strokeWidth={i===2?3:1.5}/>)}
    <Label x={16} y={27} color={blue} bold>Track test</Label><Label x={332} y={29} anchor="end" bold size={21}>{clock} s</Label>
    <Label x={19} y={55} color="#394F69" size={13}>Rider · {ride.slow} → {ride.fast} m/s</Label>
    <Label x={19} y={74} color="#394F69" size={13}>Twin · steady {twin} m/s</Label>
    {shots(178,Math.min(ride.length,twin*time),.48)}{shots(136,ride.at(time),1)}
    <Label x={x(0)} y={212} anchor="middle" size={12}>0</Label><Label x={sw} y={212} anchor="middle" size={12}>{ride.change} m</Label>
    <Label x={end} y={212} anchor="end" size={12}>{ride.length} m</Label>
    <Rect x={17} y={228} width={316} height={7} rx={3} fill="#C8D9EE"/>
    <Rect x={17} y={228} width={316*ride.first/ride.total} height={7} rx={3} fill="#C85D34"/>
    <Rect x={17+316*ride.first/ride.total} y={228} width={316*(1-ride.first/ride.total)} height={7} fill="#6387DB"/>
    <Circle cx={17+316*Math.min(time/ride.total,1)} cy={231.5} r={5} fill={ink} stroke="#fff" strokeWidth={1.5}/>
  </Svg>;
}
