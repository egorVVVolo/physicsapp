import { StyleSheet, Text, View } from 'react-native';
import Svg, { G, Line, Path, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { G as gravity } from '@/physics/kinematics';
import { inspectionClock, workoutCarts, workoutCartSamples, workoutDrop } from '@/physics/motion-workout';
import { useTheme } from '@/theme/ThemeContext';
import { font, motionTrace, radius } from '@/theme/tokens';

const width = 340;
const height = 216;
const left = 44;
const right = 304;
const top = 33;
const bottom = 168;
const ceiling = 8;
const x = (t: number) => left + t / workoutCarts.duration * (right - left);
const y = (v: number) => bottom - v / ceiling * (bottom - top);
const velocityTicks = [0, 1, 2, 3, 4, 5, 6, 7, 8];

export function WorkoutVelocityGraph() {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const first = workoutCartSamples[0];
  const last = workoutCartSamples[workoutCartSamples.length - 1];
  const speed = (value: number) => `${value} ${value === 1 ? 'metre' : 'metres'} per second`;
  const describeLine = (id: 'A' | 'B', pattern: string, startVelocity: number, endVelocity: number) =>
    `The ${pattern} line for cart ${id} is straight from ${speed(startVelocity)} at ${first.time} seconds to ${speed(endVelocity)} at ${last.time} seconds.`;
  const alt = 'Velocity in metres per second against time in seconds. ' +
    describeLine('A', 'solid', first.a.velocity, last.a.velocity) + ' ' +
    describeLine('B', 'dashed', first.b.velocity, last.b.velocity);

  return <View style={[styles.graph, { backgroundColor: p.paper }]} accessible accessibilityRole="image" accessibilityLabel={alt}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} aria-hidden>
      {velocityTicks.map(velocity => {
        const labelled = velocity % 2 === 0;
        return <G key={velocity}>
          <Line x1={left} x2={right} y1={y(velocity)} y2={y(velocity)} stroke={p.paperLine}
            strokeWidth={labelled ? 1 : 0.6} opacity={labelled ? 1 : 0.75} />
          {labelled && <SvgText x={left - 10} y={y(velocity) + 5} fill={p.ink} textAnchor="end"
            fontFamily={font.bodySemi} fontSize={17}>{velocity}</SvgText>}
        </G>;
      })}
      {workoutCartSamples.map(({ time }) => <G key={time}>
        <Line x1={x(time)} x2={x(time)} y1={top} y2={bottom} stroke={p.paperLine} strokeWidth={0.75} />
        <SvgText x={x(time)} y={bottom + 23} fill={p.ink} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17}>{time}</SvgText>
      </G>)}
      <Path d={`M${left} ${top}V${bottom}H${right}`} fill="none" stroke={p.ink} strokeWidth={1.5} />
      <SvgText x={left} y={25} fill={p.ink} fontFamily={font.bodyBold} fontSize={23}>Velocity (m/s)</SvgText>
      <SvgText x={right} y={210} fill={p.ink} textAnchor="end" fontFamily={font.bodyBold} fontSize={22}>Time (s)</SvgText>
      <Polyline points={workoutCartSamples.map(row => `${x(row.time)},${y(row.a.velocity)}`).join(' ')}
        fill="none" stroke={blue.edge} strokeWidth={3.5} strokeLinecap="round" />
      <Polyline points={workoutCartSamples.map(row => `${x(row.time)},${y(row.b.velocity)}`).join(' ')}
        fill="none" stroke={teal.edge} strokeWidth={3.5} strokeLinecap="round" strokeDasharray="7 5" />
      <SvgText x={right + 10} y={y(last.a.velocity) + 6} fill={blue.edge} fontFamily={font.bodyBold} fontSize={19}>A</SvgText>
      <SvgText x={right + 10} y={y(last.b.velocity) + 6} fill={teal.edge} fontFamily={font.bodyBold} fontSize={19}>B</SvgText>
    </Svg>
  </View>;
}

// Keep the evidence and its task together. The original prompts remain the
// standalone wording for contexts that don't render the diagram or table.
export function workoutResponseBrief(screenId: string, settled = false) {
  if (screenId === 'inspection') return {
    task: settled ? `${inspectionClock.distance} m in ${inspectionClock.elapsed} s` : 'Find the mean speed for the full cable inspection.',
    answer: 'Mean speed (m/s)',
  };
  // Practice salts the screen ID with the review day.
  switch (screenId.split('|', 1)[0]) {
    case 'runway-clearance': return {
      task: 'Find the gap above the wall top as the ball passes.',
      conditions: `Use g = ${gravity} m/s². Ignore air resistance.`,
      answer: 'Gap above the wall top (m)',
    };
    case 'cp1-raw-g': return {
      task: 'Estimate g on graph paper.',
      conditions: 'Released from rest. Plot all four heights against time squared. Draw a best-fit line. Use two points far apart on it.',
      answer: 'Your estimate of g (m/s²) · Only the estimate is marked',
    };
    default: return undefined;
  }
}

export function WorkoutInspectionClock() {
  const { dark, palette: p } = useTheme();
  const { blue, teal } = dark ? motionTrace.dark : motionTrace.light;
  const { legs, elapsed } = inspectionClock;
  const pad = 12;
  const tick = (time: number) => pad + time / elapsed * (width - 2 * pad);
  const h = 101;
  const sequence = legs.map(({ start, end, metres }) => metres
    ? `travels ${metres} metres in ${end - start} seconds` : `waits ${end - start} seconds`);
  const description = 'A cable inspector ' + sequence.join(', then ') + '.';
  return <View style={[styles.graph, { aspectRatio: width / h, backgroundColor: p.paper }]}
    accessible accessibilityRole="image" accessibilityLabel={description}>
    <Svg width="100%" height="100%" viewBox={`0 0 ${width} ${h}`} aria-hidden>
      {legs.map(({ start, end, metres }) => {
        const centre = tick((start + end) / 2);
        const fill = metres ? blue.edge : teal.edge;
        return <G key={start}>
          <SvgText x={centre} y={30} fill={p.ink} textAnchor="middle" fontFamily={font.bodySemi} fontSize={19}>
            {metres ? metres + ' m' : 'Wait'}
          </SvgText>
          <Rect x={tick(start)} y={40} width={tick(end) - tick(start)} height={22} fill={fill} />
          {!metres && <Path d={`M${centre-4} 44v14M${centre+4} 44v14`} stroke={p.paper} strokeWidth={4} />}
          <SvgText x={centre} y={87} fill={p.ink} textAnchor="middle" fontFamily={font.bodyBold} fontSize={20}>
            {end - start + ' s'}
          </SvgText>
        </G>;
      })}
    </Svg>
  </View>;
}

export function WorkoutDropTable() {
  const { palette: p } = useTheme();
  return <View role="table" accessibilityLabel="Measured drop readings" style={[styles.table, { borderColor: p.lineStrong }]}>
    <View role="row" style={[styles.row, { backgroundColor: p.paper }]}>
      <Text role="columnheader" style={[styles.cell, styles.header, { color: p.ink }]}>Time (s)</Text>
      <Text role="columnheader" style={[styles.cell, styles.header, { color: p.ink }]}>Drop height (m)</Text>
    </View>
    {workoutDrop.readings.map(reading => <View role="row" key={reading.time}
      style={[styles.row, styles.divider, { borderColor: p.paperLine }]}>
      <Text role="cell" accessibilityLabel={reading.time.toFixed(2) + ' seconds'} style={[styles.cell, { color: p.ink }]}>
        {reading.time.toFixed(2)}
      </Text>
      <Text role="cell" accessibilityLabel={reading.height.toFixed(2) + ' metres'} style={[styles.cell, { color: p.ink }]}>
        {reading.height.toFixed(2)}
      </Text>
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  graph: { width: '100%', aspectRatio: width / height, overflow: 'hidden', borderRadius: radius.m },
  table: { width: '100%', overflow: 'hidden', borderWidth: 1, borderRadius: radius.m },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, paddingVertical: 5 },
  divider: { borderTopWidth: 1 },
  cell: { flex: 1, fontFamily: font.body, fontVariant: ['tabular-nums'], fontSize: 17, lineHeight: 23, textAlign: 'center' },
  header: { fontFamily: font.bodySemi },
});
