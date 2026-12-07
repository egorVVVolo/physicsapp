import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { trayTransfer as tray } from '@/physics/projectile-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';

// A side elevation, not a ballistic trace. All four dimensions use the same
// scale and floor datum; neither a landing dot nor the result is in the image.
const width = 340, height = 211;
const x0 = 85, floor = 152, scale = 150;
const release = floor - tray.releaseHeight * scale;
const rim = floor - tray.trayHeight * scale;
const near = x0 + tray.minOffset * scale, far = x0 + tray.maxOffset * scale;
const topHeight = tray.releaseHeight.toFixed(3) + ' m';
const rimHeight = tray.trayHeight.toFixed(3) + ' m';
const nearOffset = tray.minOffset.toFixed(2) + ' m';
const farOffset = tray.maxOffset.toFixed(2) + ' m';
const speed = tray.horizontalSpeed.toFixed(2) + ' m/s';
const description = 'Side view. A ball leaves the bench horizontally at ' + speed +
  ', from ' + topHeight + ' above the floor. The tray rim is ' + rimHeight +
  ' above the same floor. Its near and far edges are ' + nearOffset + ' and ' +
  farOffset + ' horizontally from the release point.';

export function TraySideView() {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const dim = (y: number, x: number, label: string) => {
    const mid = (x0 + x) / 2;
    return <>
      <Path d={`M${x0},${y-4}v8 M${x},${y-4}v8 M${x0},${y}H${x}`} stroke={p.muted} fill="none" strokeWidth={1.3}/>
      <Rect x={mid-25} y={y-10} width={50} height={19} fill={p.paper}/>
      <SvgText x={mid} y={y+4} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>{label}</SvgText>
    </>;
  };
  const aboveFloor = (x: number, y: number, label: string) => {
    const mid = (floor+y)/2;
    return <>
      <Path d={`M${x-4},${floor}h8 M${x-4},${y}h8 M${x},${y}V${floor}`} stroke={p.muted} fill="none" strokeWidth={1.3}/>
      <Rect x={x-28} y={mid-10} width={56} height={19} fill={p.paper}/>
      <SvgText x={x} y={mid+4} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>{label}</SvgText>
    </>;
  };
  return <View style={[styles.paper,{backgroundColor:p.paper,borderColor:p.line}]} accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden>
      <Path d={`M33,${release} H${x0} M${x0},${release+7} V199 M${far},${rim} H283 M${near},${rim+4} V175 M${far},${rim+4} V198`}
        fill="none" stroke={p.lineStrong} strokeWidth={1.25} strokeDasharray="3 4"/>
      <Line x1={14} y1={floor} x2={326} y2={floor} stroke={p.ink} strokeWidth={1.8}/>
      <SvgText x={324} y={floor-6} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={12}>floor</SvgText>
      {/* A ball at the free edge; the horizontal arrow is the release velocity only. */}
      <Path d={`M51,${release+6} H${x0}v4H51Z M58,${release+10}V${floor}`}
        fill={blue.fill} stroke={blue.edge} strokeWidth={2}/>
      <Circle cx={x0} cy={release} r={5} fill={blue.edge} />
      <Path d={`M${x0+9},${release}h45 m-6,-4 6,4 -6,4`} fill="none" stroke={blue.edge} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round"/>
      <SvgText x={x0+31} y={release-8} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>{speed}</SvgText>
      {/* An open rim; the diagram does not assert that the ball lands inside it. */}
      <Path d={`M${near},${rim}l2,6h${far-near-4}l2,-6 M${(near+far)/2},${rim+6}V${floor}`}
        fill={teal.fill} stroke={teal.edge} strokeWidth={2.4} strokeLinejoin="round"/>
      <SvgText x={(near+far)/2} y={rim-9} textAnchor="middle" fill={p.ink} fontFamily={font.bodySemi} fontSize={13}>tray</SvgText>
      {aboveFloor(31,release,topHeight)}
      {aboveFloor(267,rim,rimHeight)}
      {dim(173,near,nearOffset)}
      {dim(196,far,farOffset)}
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  paper:{width:'100%',maxWidth:460,alignSelf:'center',aspectRatio:width/height,borderWidth:1,borderRadius:radius.m,overflow:'hidden'},
});
