import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import type { ChallengeScreen } from '@/content/types';
import { carriers, endTime, isEndpoint, isMeeting, type Carrier, type GraphPoint } from '@/physics/position-meeting';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';
import { feedback as touchFeedback } from '@/ui/feedback';
import { MainButton } from '@/ui/parts';
import { Frame } from '../Frame';
import { Body, Title } from '../text';
import { CrossingMark, CrossingPass, carrierColours, signed } from './PositionCrossing';
import { ToolButton } from './Controls';

type Props = { screen: ChallengeScreen; onNext: () => void };
type Step = Carrier | 'meeting' | 'result';
type Endpoints = Partial<Record<Carrier, number>>;

const carrierNames = ['A', 'B'] as const;
const positions = [-6, -4, -2, 0, 2, 4, 6];
const times = [0, 2, 4, endTime];
const graphHeight = 344;
const touch = 44;
function stepValue(value: number | undefined, change: number, min: number, max: number) {
  return Math.max(min, Math.min(max, (value ?? 0) + change));
}

export function PositionMeeting({ screen, onNext }: Props) {
  const { palette: p } = useTheme();
  const [step, setStep] = useState<Step>('A');
  const [endpoints, setEndpoints] = useState<Endpoints>({});
  const [point, setPoint] = useState<GraphPoint>();
  const [inspecting, setInspecting] = useState(false);
  const [hint, setHint] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [endpointMisses, setEndpointMisses] = useState(0);
  const placing = step === 'A' || step === 'B';
  const selection = placing ? endpoints[step] : point?.position;

  function choose(candidate: GraphPoint) {
    setFeedback('');
    if (placing) setEndpoints({ ...endpoints, [step]: candidate.position });
    else setPoint(candidate);
  }

  function next() {
    setHint(false);
    if (step === 'A' || step === 'B') {
      if (!isEndpoint(step, endpoints[step] ?? NaN)) {
        touchFeedback.wrong();
        setEndpointMisses(n => n + 1);
        setFeedback(step + ' ends at a different position. Apply its velocity for 6 s from the starting dot.');
      } else {
        setFeedback('');
        setStep(step === 'A' ? 'B' : 'meeting');
      }
    } else if (point && isMeeting(point)) {
      touchFeedback.right();
      setStep('result');
    } else {
      touchFeedback.wrong();
      setInspecting(true);
    }
  }

  if (step === 'result') return <CrossingPass onNext={onNext} />;
  if (inspecting && point) return <CrossingMark point={point} onRetry={() => setInspecting(false)} />;

  return (
    <Frame key={step} scrollToTop={endpointMisses} footer={
      <MainButton label={step === 'A' ? 'Place A' : step === 'B' ? 'Plot both lines' : 'Check answer'}
        disabled={selection === undefined} onPress={next} />
    }>
      <View style={styles.heading}>
        <Title>Challenge</Title>
        <Body>{screen.prompt}</Body>
        <View style={styles.rates}>
          {carrierNames.map(carrier => (
            <Text key={carrier} style={[styles.rate, { color: p.ink }]}>
              {`${carrier}  ${signed(carriers[carrier].u)} m/s`}
            </Text>
          ))}
        </View>
        <Text style={[styles.instruction, { color: p.ink }]} accessibilityLiveRegion="polite">
          {feedback || (placing ? 'Tap where ' + step + ' will be at 6 s.' : 'Tap where the two lines cross.')}
        </Text>
      </View>
      <MeetingGraph step={step} endpoints={endpoints} point={point} onChoose={choose} />
      <View style={styles.controls}>
        <Body>{placing ? 'Set the position at 6 s' : 'Set the time and position of the crossing'}</Body>
          {step === 'meeting' && (
            <View style={styles.adjust}>
              <ToolButton label="Earlier" disabled={point?.time === 0}
                onPress={() => choose({ position: point?.position ?? 0, time: stepValue(point?.time, -2, 0, endTime) })} />
              <Text style={[styles.reading, { color: p.ink }]} accessibilityLiveRegion="polite">
                {point === undefined ? 'Time' : point.time + ' s'}
              </Text>
              <ToolButton label="Later" disabled={point?.time === endTime}
                onPress={() => choose({ position: point?.position ?? 0, time: stepValue(point?.time, 2, 0, endTime) })} />
            </View>
          )}
          <View style={styles.adjust}>
            <ToolButton label="Lower" disabled={selection === positions[0]}
              onPress={() => choose({ time: placing ? endTime : point?.time ?? 0, position: stepValue(selection, -2, -6, 6) })} />
            <Text style={[styles.reading, { color: p.ink }]} accessibilityLiveRegion="polite">
              {selection === undefined ? 'Position' : signed(selection) + ' m'}
            </Text>
            <ToolButton label="Higher" disabled={selection === positions.at(-1)}
              onPress={() => choose({ time: placing ? endTime : point?.time ?? 0, position: stepValue(selection, 2, -6, 6) })} />
          </View>
      </View>
      {hint && <Body>{placing ? screen.hint : 'Read the one point both lines share. Its horizontal coordinate is the time.'}</Body>}
      <View style={styles.actions}>
        {!hint && <ToolButton label="One hint" onPress={() => setHint(true)} />}
        <ToolButton label="Skip challenge" onPress={onNext} />
      </View>
    </Frame>
  );
}

function MeetingGraph({ step, endpoints, point, onChoose }: {
  step: Exclude<Step, 'result'>;
  endpoints: Endpoints;
  point: GraphPoint | undefined;
  onChoose: (point: GraphPoint) => void;
}) {
  const { palette: p, dark } = useTheme();
  const [width, setWidth] = useState(320);
  const colours = carrierColours(dark);
  const placing = step === 'A' || step === 'B';
  const left = 43;
  const right = width - 28;
  const top = 27;
  const bottom = top + 6 * touch;
  const px = (t: number) => left + t / endTime * (right - left);
  const py = (value: number) => bottom - (value + 6) * touch / 2;
  const description = placing
    ? 'A starts at minus 6 metres. B starts at plus 6 metres. Plot ' + step + ' at 6 seconds.'
    : 'Two straight traces. A goes from minus 6 to plus 6 metres. B goes from plus 6 to zero metres. Both traces run from zero to 6 seconds.';

  return (
    <View onLayout={event => setWidth(event.nativeEvent.layout.width)} style={[styles.graph, { backgroundColor: p.paper }]}>
      <View accessible accessibilityRole="image" accessibilityLabel={description} style={StyleSheet.absoluteFill}>
        <Svg width="100%" height={graphHeight} viewBox={'0 0 ' + width + ' ' + graphHeight} aria-hidden>
          {placing && <Rect x={right - 15} y={top - 15} width={30} height={bottom - top + 30} fill={colours[step]} opacity={0.10} rx={15} />}
          {positions.map(value => (
            <G key={value}>
              <Line x1={left} x2={right} y1={py(value)} y2={py(value)}
                stroke={value === 0 ? p.muted : p.lineStrong} strokeWidth={value === 0 ? 1.3 : 1} />
              <SvgText x={left - 8} y={py(value) + 5} textAnchor="end" fill={p.muted} fontFamily={font.body} fontSize={14}>
                {signed(value)}
              </SvgText>
            </G>
          ))}
          {times.map(time => (
            <G key={time}>
              <Line x1={px(time)} x2={px(time)} y1={top} y2={bottom} stroke={p.lineStrong} />
              <SvgText x={px(time)} y={bottom + 20} textAnchor="middle" fill={p.muted} fontFamily={font.body} fontSize={14}>{time}</SvgText>
            </G>
          ))}
          <SvgText x={12} y={16} fill={p.muted} fontFamily={font.bodySemi} fontSize={14}>Position / m</SvgText>
          <SvgText x={(left + right) / 2} y={graphHeight - 8} textAnchor="middle" fill={p.muted} fontFamily={font.bodySemi} fontSize={14}>Time / s</SvgText>
          {!placing && carrierNames.map(carrier => (
            <Line key={carrier} x1={left} x2={right} y1={py(carriers[carrier].s0)} y2={py(endpoints[carrier]!)}
              stroke={colours[carrier]} strokeWidth={2.8} strokeLinecap="round" strokeDasharray={carrier === 'B' ? '8 6' : undefined} />
          ))}
          {placing && positions.map(value => <Circle key={value} cx={right} cy={py(value)} r={4.5} fill={p.paper} stroke={colours[step]} />)}
          {carrierNames.map(carrier => (
            <G key={carrier}>
              <CarrierDot carrier={carrier} x={left} y={py(carriers[carrier].s0)} colour={colours[carrier]} />
              <SvgText x={left + 11} y={py(carriers[carrier].s0) + (carrier === 'A' ? -9 : 18)} fill={colours[carrier]}
                fontFamily={font.bodyBold} fontSize={15}>{carrier}</SvgText>
              {endpoints[carrier] !== undefined && (
                <CarrierDot carrier={carrier} x={right} y={py(endpoints[carrier])} colour={colours[carrier]} />
              )}
            </G>
          ))}
          {!placing && point && (
            <Circle cx={px(point.time)} cy={py(point.position)} r={9} fill={p.paper} stroke={p.ink} strokeWidth={2.5} />
          )}
        </Svg>
      </View>
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
        {(placing ? [endTime] : times).flatMap(time => positions.map(value => (
          <Pressable key={time + ':' + value} tabIndex={-1}
            testID={'meeting-point-' + time + '-' + value}
            onPress={() => onChoose({ time, position: value })}
            style={[styles.target, { left: px(time) - touch / 2, top: py(value) - touch / 2 }]} />
        )))}
      </View>
    </View>
  );
}

function CarrierDot({ carrier, x, y, colour }: { carrier: Carrier; x: number; y: number; colour: string }) {
  if (carrier === 'A') return <Circle cx={x} cy={y} r={5.5} fill={colour} />;
  return <Path d={'M' + x + ' ' + (y - 7) + 'l7 7-7 7-7-7z'} fill={colour} />;
}

const styles = StyleSheet.create({
  heading: { gap: 7 },
  rates: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 4 },
  rate: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  instruction: { fontFamily: font.bodySemi, fontSize: 17, lineHeight: 24 },
  graph: { height: graphHeight, borderRadius: 16 },
  target: { position: 'absolute', width: touch, height: touch },
  controls: { gap: 8 },
  adjust: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  reading: { minWidth: 75, textAlign: 'center', fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
});
