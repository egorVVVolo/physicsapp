import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import type { LabScreen } from '@/content/types';
import { keepUnitsIn } from '@/content/units';
import { routeExample } from '@/physics/vector-lesson';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius, touch } from '@/theme/tokens';
import { feedback } from '@/ui/feedback';
import { useReducedMotionPref } from '@/ui/motion';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';

type Stage = 'predict' | 'move' | 'join' | 'length' | 'heading';
type Point = { east: number; north: number };
const options = [
  { id: 'A', point: routeExample.ghostEnd, label: 'Point A, at the tip of arrow 2 before it moves' },
  { id: 'B', point: routeExample.end, label: 'Point B, farther east and level with point A' },
  { id: 'C', point: { east: 7, north: 0 }, label: 'Point C, seven metres due east of the start' },
] as const;
type Option = typeof options[number]['id'];
const width = 340;
const height = 232;
const scale = 36;
const left = 44;
const bottom = 181;
const x = (east: number) => left + east * scale;
const y = (north: number) => bottom - north * scale;
const AnimatedGroup = Animated.createAnimatedComponent(G);
const web = Platform.OS === 'web';
const { first, second, start, join, end, ghostEnd, resultant, magnitude } = routeExample;
function requireHeading(value: number | null): number {
  if (value === null) throw new RangeError('The worked route needs a nonzero resultant.');
  return value;
}
const headingDegrees = requireHeading(routeExample.headingDegrees);
const firstLength = Math.hypot(first.east, first.north);
const secondLength = Math.hypot(second.east, second.north);
const secondHeading = Math.atan2(second.north, second.east) * 180 / Math.PI;
const formatComponent = (value: number) => value.toLocaleString('en-GB', { maximumFractionDigits: 2, useGrouping: false });

export function VectorRouteLab({ screen, onNext }: { screen: LabScreen; onNext: () => void }) {
  const { palette: p } = useTheme();
  const reduced = useReducedMotionPref();
  const [stage, setStage] = useState<Stage>('predict');
  const [picked, setPicked] = useState<Option>();
  const [missed, setMissed] = useState<Option>();
  const [moving, setMoving] = useState(false);
  const fraction = useSharedValue(0);
  const token = useRef(0);

  useEffect(() => () => {
    token.current++;
    cancelAnimation(fraction);
  }, [fraction]);

  function finishMove(id: number) {
    if (token.current === id) setMoving(false);
  }

  function pick(id: Option) {
    feedback.pick();
    setPicked(id);
    setMissed(undefined);
  }

  function advance() {
    if (stage === 'predict') {
      if (!picked || picked === missed) return;
      if (picked !== 'B') {
        feedback.wrong();
        setMissed(picked);
        return;
      }
      feedback.right();
      setStage('move');
    } else if (stage === 'move') {
      setStage('join');
      if (reduced) fraction.set(1);
      else {
        const id = ++token.current;
        setMoving(true);
        fraction.set(withTiming(1, { duration: 540, easing: Easing.out(Easing.cubic) },
          done => { if (done) scheduleOnRN(finishMove, id); }));
      }
    } else if (stage === 'join' && !moving) setStage('length');
    else if (stage === 'length') setStage('heading');
    else if (stage === 'heading') onNext();
  }

  const title = stage === 'predict' ? screen.title : stage === 'move' ? 'Slide arrow 2'
    : stage === 'join' ? 'Now follow both arrows' : stage === 'length' ? 'Measure the shortcut' : 'Give a length and a direction';
  const action = stage === 'predict' ? 'Check point' : stage === 'move' ? 'Move arrow 2 to the tip'
    : stage === 'join' ? 'Draw the resultant' : stage === 'length' ? 'Read the angle' : screen.action;
  const explanation = stage === 'predict'
    ? missed === 'A' ? 'That would work if you skipped arrow 1. Start the second leg where the first leg ends.'
      : missed === 'C' ? 'Both legs have an eastward part, but arrow 2 also takes you north. Keep its direction.'
      : 'Tap where the second leg should end.'
    : stage === 'move' ? 'Put the tail of arrow 2 at the tip of arrow 1. Its length stays 3 m, and it still points at 60° to east.'
    : stage === 'join' ? moving ? 'Arrow 2 slides without turning.' : 'The dashed arrow shows where arrow 2 began. The solid one now starts exactly where arrow 1 ends.'
    : stage === 'length' ? 'The resultant joins the original start to the final tip. The grid gives its east and north components.'
    : 'At the original tail, measure anticlockwise from east to the resultant.';

  return <Frame footer={<MainButton label={action} disabled={moving || (stage === 'predict' && (!picked || picked === missed))} onPress={advance} />}>
    <View style={styles.stack}>
      <Title>{title}</Title>
      {stage === 'predict' && <Body style={styles.reading}>{keepUnitsIn(screen.body)}</Body>}
      {stage === 'predict' && <Body style={[styles.reading, styles.prompt]}>Arrow 2 shows the next move but is parked at the start. Tap where that move ends.</Body>}
      <RoutePlot stage={stage} fraction={fraction} moving={moving} picked={picked} missed={missed} onPick={pick} />
      {!(stage === 'predict' && !missed) && <Body style={[styles.reading, { color: missed && stage === 'predict' ? p.badText : p.ink }]}
        accessibilityLiveRegion="polite">{keepUnitsIn(explanation)}</Body>}
      {stage === 'length' && <View style={styles.maths}>
        <Text style={[styles.formula, { color: p.ink }]}>{keepUnitsIn(`√(${formatComponent(resultant.east)}² + ${formatComponent(resultant.north)}²) ≈ ${magnitude.toFixed(2)} m`)}</Text>
        <Body style={[styles.note, { color: p.muted }]}>On paper, use the same scale on both axes and measure the straight arrow with a ruler.</Body>
      </View>}
      {stage === 'heading' && <View style={styles.maths}>
        <Text style={[styles.formula, { color: p.ink }]}>{keepUnitsIn(`${magnitude.toFixed(2)} m at ${headingDegrees.toFixed(1)}° north of east`)}</Text>
        <Body style={[styles.note, { color: p.muted }]}>{`A protractor reads the marked angle. The component check is tan θ ≈ ${formatComponent(resultant.north)} ÷ ${formatComponent(resultant.east)}.`}</Body>
        <Body style={[styles.note, { color: p.muted }]}>Northwest lies between north (90°) and west (180°).</Body>
      </View>}
    </View>
  </Frame>;
}

function RoutePlot({ stage, fraction, moving, picked, missed, onPick }: {
  stage: Stage; fraction: SharedValue<number>; moving: boolean; picked?: Option; missed?: Option; onPick: (id: Option) => void;
}) {
  const { palette: p, dark } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const amber = dark ? '#FFD1A3' : '#9B431A';
  const measured = stage === 'length' || stage === 'heading';
  const hasShifted = stage === 'join';
  const movingVector = useAnimatedProps<{ transform?: string; matrix?: number[] }>(() => {
    const tx = first.east * scale * fraction.get();
    const ty = -first.north * scale * fraction.get();
    return web ? { transform: `translate(${tx} ${ty})` } : { matrix: [1, 0, 0, 1, tx, ty] };
  });
  const a11y = stage === 'predict' || stage === 'move'
    ? 'One metre grid, with north up and east right. Arrow 1 is 4 metres due east. Arrow 2 is 3 metres at 60 degrees north of east. Arrow 2 is parked at the common start to show the direction and length of the next move.'
    : moving ? 'The second arrow slides to the tip of the first.' : measured
      ? 'The resultant goes from the start to the final tip. The marked right triangle has an east side of about 5.5 metres and a north side of about 2.6 metres.'
      : 'Arrow 2 now starts at the tip of arrow 1. Its direction is unchanged.';
  const plotColour = p.paper;
  return <View style={[styles.plot, { backgroundColor: plotColour }]}>
    <View accessible accessibilityRole="image" accessibilityLabel={a11y} style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden>
        {[0, 1, 2, 3].map(n => <G key={n}>
          <Line x1={x(0)} x2={x(7)} y1={y(n)} y2={y(n)} stroke={p.paperLine} strokeWidth={0.85} />
          <SvgText x={x(0) - 13} y={y(n) + 5.5} fill={p.muted} textAnchor="end" fontFamily={font.bodySemi} fontSize={17}>{n}</SvgText>
        </G>)}
        {[0, 1, 2, 3, 4, 5, 6, 7].map(n => <G key={n}>
          <Line x1={x(n)} x2={x(n)} y1={y(3)} y2={y(0)} stroke={p.paperLine} strokeWidth={0.85} />
          <SvgText x={x(n)} y={y(0) + 24} fill={p.muted} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17}>{n}</SvgText>
        </G>)}
        <Path d={`M${x(0)} ${y(3)}V${y(0)}H${x(7)}`} stroke={p.ink} fill="none" strokeWidth={1.4} />
        <SvgText x={x(0)} y={25} fill={p.ink} fontFamily={font.bodySemi} fontSize={18}>North (m)</SvgText>
        <SvgText x={x(7)} y={224} fill={p.ink} textAnchor="end" fontFamily={font.bodySemi} fontSize={18}>East (m)</SvgText>
        {hasShifted && <Arrow from={start} to={ghostEnd} color={p.faint} dashed />}
        {!measured && <>
          <Arrow from={start} to={join} color={blue.edge} />
          <SvgText x={x(3)} y={y(0) - 13} fill={blue.edge} textAnchor="middle" fontFamily={font.bodyBold} fontSize={18}>{formatComponent(firstLength)} m</SvgText>
          <AnimatedGroup transform="translate(0 0)" animatedProps={movingVector}>
            <Arrow from={start} to={ghostEnd} color={teal.edge} />
            <SvgText x={x(.85) + 18} y={y(1.3)} fill={teal.edge} fontFamily={font.bodyBold} fontSize={18}>{formatComponent(secondLength)} m</SvgText>
            <AngleMark from={start} angle={secondHeading} radiusPx={25} color={teal.edge} label="60°" />
          </AnimatedGroup>
        </>}
        {measured && <>
          <Path d={`M${x(start.east)} ${y(start.north)}H${x(end.east)}V${y(end.north)}`}
            fill="none" stroke={amber} strokeWidth={1.5} strokeDasharray="5 5" />
          <Path d={`M${x(end.east) - 10} ${y(start.north)}v-10h10`} fill="none" stroke={amber} strokeWidth={1.3} />
          <SvgText x={x(resultant.east * .78)} y={y(0) - 11} fill={amber} fontFamily={font.bodyBold} textAnchor="middle" fontSize={17}>{formatComponent(resultant.east)} m</SvgText>
          <SvgText x={x(end.east) + 8} y={y(resultant.north * .48)} fill={amber} fontFamily={font.bodyBold} fontSize={17}>{formatComponent(resultant.north)} m</SvgText>
          <Arrow from={start} to={end} color={amber} />
          {stage === 'heading' && <AngleMark from={start} angle={headingDegrees} radiusPx={55} color={amber} label={headingDegrees.toFixed(1) + '°'} />}
        </>}
        <Circle cx={x(0)} cy={y(0)} r={4.5} fill={p.ink} stroke={plotColour} strokeWidth={1.4} />
      </Svg>
    </View>
    {stage === 'predict' && options.map(option => {
      const current = picked === option.id;
      const wrong = missed === option.id;
      return <Pressable key={option.id} accessibilityRole="button"
        accessibilityLabel={option.label + (wrong ? ', incorrect' : '')} accessibilityState={{ selected: current }}
        style={[styles.target, { left: `${x(option.point.east) / width * 100}%`, top: `${y(option.point.north) / height * 100}%` }]}
        onPress={() => onPick(option.id)}>
        <View style={[styles.targetFace, { backgroundColor: wrong ? p.badBg : current ? p.selectBg : p.page,
          borderColor: wrong ? p.bad : current ? p.select : p.lineStrong }]}>
          <Text style={[styles.targetLabel, { color: wrong ? p.badText : p.ink }]}>{wrong ? '×' : option.id}</Text>
        </View>
      </Pressable>;
    })}
  </View>;
}

function Arrow({ from, to, color, dashed }: { from: Point; to: Point; color: string; dashed?: boolean }) {
  const startX = x(from.east);
  const startY = y(from.north);
  const endX = x(to.east);
  const endY = y(to.north);
  const direction = Math.atan2(endY - startY, endX - startX);
  const arrowX = endX - 11 * Math.cos(direction);
  const arrowY = endY - 11 * Math.sin(direction);
  const sideX = 4.7 * Math.sin(direction);
  const sideY = -4.7 * Math.cos(direction);
  const tips = `${endX},${endY} ${arrowX + sideX},${arrowY + sideY} ${arrowX - sideX},${arrowY - sideY}`;
  return <G>
    <Line x1={startX} y1={startY} x2={arrowX} y2={arrowY} stroke={color} strokeWidth={dashed ? 2 : 3.4}
      strokeLinecap="round" strokeDasharray={dashed ? '5 5' : undefined} />
    <Polygon points={tips} fill={dashed ? 'none' : color} stroke={color} strokeWidth={dashed ? 1.5 : 1} strokeLinejoin="round" />
  </G>;
}

function AngleMark({ from, angle, radiusPx, color, label }: {
  from: Point; angle: number; radiusPx: number; color: string; label: string;
}) {
  const cx = x(from.east);
  const cy = y(from.north);
  const theta = angle * Math.PI / 180;
  const tipX = cx + radiusPx * Math.cos(theta);
  const tipY = cy - radiusPx * Math.sin(theta);
  const labelRadius = radiusPx + 12;
  return <G>
    <Path d={`M${cx + radiusPx} ${cy}A${radiusPx} ${radiusPx} 0 0 0 ${tipX} ${tipY}`}
      fill="none" stroke={color} strokeWidth={1.4} />
    <SvgText x={cx + labelRadius * Math.cos(theta / 2)} y={cy - labelRadius * Math.sin(theta / 2) + 4}
      fill={color} fontFamily={font.bodySemi} fontSize={15}>{label}</SvgText>
  </G>;
}

const styles = StyleSheet.create({
  stack: { gap: 12 },
  reading: { fontSize: 17, lineHeight: 24 },
  prompt: { fontFamily: font.bodySemi },
  plot: { width: '100%', aspectRatio: width / height, borderRadius: radius.m, overflow: 'hidden' },
  target: { position: 'absolute', width: touch, height: touch, marginLeft: -touch / 2, marginTop: -touch / 2,
    justifyContent: 'center', alignItems: 'center' },
  targetFace: { width: 25, height: 25, borderWidth: 1.4, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  targetLabel: { fontFamily: font.bodyBold, fontSize: 15 },
  maths: { gap: 8 },
  formula: { fontFamily: font.displaySemi, fontSize: 26, lineHeight: 33 },
  note: { fontSize: 16, lineHeight: 23 },
});
