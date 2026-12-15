import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedProps, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { sampleShelf, shelfExperiment } from '@/physics/projectile-lesson';
import { cameraFrame, shelfCamera, type ShutterHeight, type ShutterTime } from '@/physics/shelf-camera';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';

const width = 340;
const height = 190;
const floor = 150;
const sphere = 7.5;
const scale = 58;
const dropX = 96;
const launchX = 160;
const gateX = launchX + scale * shelfCamera.mark;
const shelfSurface = floor - shelfExperiment.height * scale;
const startY = shelfSurface - sphere;
const onLine = cameraFrame(shelfCamera.times[1]);
const metres = (x: number) => `${x.toFixed(2)} m`;
const Ball = Animated.createAnimatedComponent(Circle);
const Guide = Animated.createAnimatedComponent(Line);

type Props = {
  clock: SharedValue<number>;
  horizon: boolean;
  running: boolean;
  exposure?: ShutterTime;
  reveal: boolean;
  landed: boolean;
  guess?: ShutterHeight;
};

export function ShelfCameraScene({ clock, horizon, running, exposure, reveal, landed, guess }: Props) {
  const { palette: p, dark } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const ink = dark ? '#CAD9E4' : '#334F67';
  const rig = dark ? '#33506B' : '#C3D8E5';
  const paper = dark ? '#1A2A3A' : '#EDF4F7';
  const panel = dark ? '#253A4C' : '#DDEAF1';
  const gold = dark ? '#FFC18D' : '#935326';
  const trackerY = horizon ? 99 : 169;

  const xTracker = useAnimatedProps<{ cx: number }>(() => ({
    cx: launchX + sampleShelf(clock.get()).launched.x * scale,
  }));
  const drop = useAnimatedProps<{ cy: number }>(() => ({
    cy: startY - sampleShelf(clock.get()).dropped.y * scale,
  }));
  const launch = useAnimatedProps<{ cx: number; cy: number }>(() => {
    const { x, y } = sampleShelf(clock.get()).launched;
    return { cx: launchX + x * scale, cy: startY - y * scale };
  });
  const shared = useAnimatedProps<{ x2: number; y1: number; y2: number }>(() => {
    const { x, y } = sampleShelf(clock.get()).launched;
    return { x2: launchX + x * scale, y1: startY - y * scale, y2: startY - y * scale };
  });
  const label = (s: string, x: number, y: number, color = ink, px = 20) => (
    <SvgText x={x} y={y} fill={color} textAnchor="middle" fontFamily={font.bodySemi} fontSize={px}>{s}</SvgText>
  );
  const photo = exposure === undefined ? undefined : cameraFrame(exposure);
  const measuredX = photo ? launchX + photo.across * scale : launchX;
  const chosenY = guess === undefined ? 0 : floor - sphere - guess * scale;
  const caption = horizon
    ? photo ? `Horizontal camera view. The ball is ${metres(photo.across)} from launch. The camera line is ${metres(shelfCamera.mark)} from launch.`
      : `Horizontal camera view. The tracking dot moves along the rail towards the camera line, ${metres(shelfCamera.mark)} from launch.`
    : landed ? `Both balls touch the floor at ${shelfExperiment.landingTime.toFixed(2)} seconds. The launched ball is ${metres(shelfExperiment.range)} from launch.`
      : reveal ? running ? 'Both balls are falling together. A line runs through their centres.'
        : `The dropped ball and the launched ball are both ${metres(onLine.height)} above the floor at the shutter line.`
      : 'Side view at the shutter line. The dropped ball is visible, but the launched ball’s height is hidden. The rail shows only its horizontal position.';

  return <View testID="shelf-camera-scene" style={[styles.scene, { backgroundColor: paper }]}
    accessible accessibilityRole="image" accessibilityLabel={caption}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden>
      {horizon ? <>
        <Rect x={13} y={42} width={103} height={108} rx={11} fill={panel} />
        <Path d="M40 63h12l5-6h26a5 5 0 0 1 5 5v24a5 5 0 0 1-5 5H40a5 5 0 0 1-5-5V68a5 5 0 0 1 5-5Z"
          fill={rig} stroke={ink} strokeWidth={1.8} />
        <Circle cx={62} cy={75} r={10} fill={paper} stroke={ink} strokeWidth={2} />
        <Circle cx={62} cy={75} r={4} fill={teal.edge} />
        {label('Top view', 64, 29)}{label(shelfExperiment.horizontalSpeed + ' m/s', 64, 116, p.ink, 23)}{label('sideways', 64, 138, ink, 17)}

        <Rect x={128} y={87} width={194} height={24} rx={12} fill={panel} />
        <Line x1={137} y1={trackerY} x2={316} y2={trackerY} stroke={ink} strokeWidth={1.2} />
        <Line x1={launchX} y1={87} x2={launchX} y2={125} stroke={ink} strokeWidth={1.4} />
        <Line x1={gateX} y1={42} x2={gateX} y2={135} stroke={gold} strokeWidth={2} strokeDasharray="5 4" />
        <Path d={`M${gateX-11} 79h-6v12m34-12h6v12m-34 29h-6v-12m34 12h6v-12`}
          fill="none" stroke={gold} strokeWidth={1.6} />
        {label('Camera line', gateX, 29, gold, 22)}
        {label('Launch', launchX, 146, ink, 18)}
        <Path d={`M${launchX} 158v7h${gateX-launchX}v-7`} fill="none" stroke={ink} strokeWidth={1.4} />
        {label(metres(shelfCamera.mark), (launchX + gateX) / 2, 183, p.ink)}
        {photo && photo.alignment !== 'on' && <Line x1={measuredX} y1={77} x2={gateX} y2={77}
          stroke={teal.edge} strokeWidth={2.4} />}
      </> : <>
        <Rect x={0} y={floor} width={width} height={height-floor} fill={panel} />
        <Line x1={0} y1={floor} x2={width} y2={floor} stroke={ink} strokeWidth={1.5} />
        <Path d={`M21 ${shelfSurface}H${dropX}v6H21ZM125 ${shelfSurface}H${launchX}v6h-35Z`}
          fill={rig} stroke={ink} strokeWidth={1.25} />
        <Path d={`M16 ${shelfSurface}V${floor}m-4 0h8M12 ${shelfSurface}h8`}
          stroke={ink} strokeWidth={1.4} fill="none" />
        {label(metres(shelfExperiment.height), 53, (shelfSurface + floor) / 2 + 6, ink, 19)}
        {label('Dropped', 69, 27, blue.edge)}
        {reveal && label('Launched', 170, 27, teal.edge)}
        {label('Camera', 273, 27, gold, 19)}
        <Line x1={gateX} x2={gateX} y1={37} y2={floor} stroke={gold} strokeWidth={1.8} strokeDasharray="5 5" />
        <Line x1={launchX} x2={launchX} y1={shelfSurface} y2={floor} stroke={ink} strokeWidth={1.2} strokeDasharray="3 5" />
        <Line x1={launchX} x2={317} y1={trackerY} y2={trackerY} stroke={ink} strokeWidth={1.5} />
        <Line x1={gateX} x2={gateX} y1={trackerY-6} y2={trackerY+6} stroke={gold} strokeWidth={1.7} />
        {running ? label('Sideways', 79, trackerY + 6, ink, 19) : <>
          {label(`${(landed ? shelfExperiment.landingTime : onLine.time).toFixed(2)} s`, 45, trackerY + 6, ink, 19)}
          {label(metres(landed ? shelfExperiment.range : shelfCamera.mark), 118, trackerY + 6, ink, 20)}
        </>}
        {guess !== undefined && <>
          <Line testID="shelf-camera-height-choice" x1={gateX - 15} x2={329}
            y1={chosenY} y2={chosenY} stroke={p.bad} strokeWidth={2.2} strokeDasharray="3 4" />
          {label('Your mark', 289, chosenY + 20, p.badText, 18)}
        </>}
        {reveal && <Guide testID="shelf-camera-guide" x1={dropX} x2={gateX} y1={startY} y2={startY}
          animatedProps={shared} stroke={gold} strokeWidth={2.3} strokeDasharray="5 4" />}
        <Ball testID="shelf-camera-dropped" cx={dropX} cy={startY} animatedProps={drop} r={sphere}
          fill={blue.fill} stroke={blue.edge} strokeWidth={2} />
        {reveal && <Ball testID="shelf-camera-launched" cx={launchX} cy={startY} animatedProps={launch} r={sphere}
          fill={teal.fill} stroke={teal.edge} strokeWidth={2} />}
      </>}
      <Ball testID="shelf-camera-x-tracker" cx={launchX} cy={trackerY} animatedProps={xTracker} r={horizon ? 8 : 5}
        fill={teal.fill} stroke={teal.edge} strokeWidth={2} />
    </Svg>
  </View>;
}

const styles = StyleSheet.create({
  scene: { width: '100%', aspectRatio: width / height, overflow: 'hidden', borderRadius: radius.m },
});
