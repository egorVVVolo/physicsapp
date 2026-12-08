// One exposure every equal interval. The stage is a fixed world; only +x flips.
import { useEffect, useId, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { position, timeToReach, velocity } from '@/physics/kinematics';
import { exitGate } from '@/physics/braking-formula';
import { font } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/motion';

const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedLine = Animated.createAnimatedComponent(Path);
const web = Platform.OS === 'web';
const ink = '#F6F1FF';
const tracer = '#D5F765';
const chamber = '#18162A';
const duration = 820;
const exposures = [0, 1 / 3, 2 / 3, 1];
const braking = { s0: 0, u: exitGate.initial, a: -exitGate.deceleration };
const transit = timeToReach(exitGate.length, braking)!;
const distance = exitGate.length;

// Distance divided by total distance for constant a, with t the fraction of travel time.
// The cart still has a nonzero velocity at the second gate — an ease-out to rest is wrong here.
function printedPosition(t: number) {
  'worklet';
  return position(t * transit, braking) / distance;
}

function Cart({ solid }: { solid: boolean }) {
  const edge = solid ? '#E3D3FF' : '#A495DF';
  return <G strokeLinejoin="round">
    <Path d="M-21 50l5-13 9-5h12l6 8 8 2 3 8-2 4h-42z"
      fill={solid ? '#956FF8' : '#483D6A'} stroke={edge} strokeWidth={1.5} />
    <Path d="M-15 38l7-4h11l4 5-15 1z" fill={solid ? '#F1E8FF' : '#6A5B95'} />
    <Path d="M-20 47l15 1 11-2 15-1 1 5-26 3-17-1z" fill={solid ? '#5C3BA1' : '#392E56'} />
    <Path d="M-13 42h5m2 0h3m12 0 7 1" stroke={edge} strokeWidth={1.2} />
    {[-12,14].map(x => <G key={x}>
      <Circle cx={x} cy={54} r={5} fill={chamber} stroke={edge} strokeWidth={1.4} />
      <Circle cx={x} cy={54} r={1.8} fill={edge} />
    </G>)}
  </G>;
}

function Action({ label, text, flip = false, onPress }: { label: string; text: string; flip?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [s.control, pressed && s.pressed]}>
    <Svg width={16} height={16} viewBox="0 0 18 18" accessible={false} aria-hidden>
      <Path d={flip ? 'M2 5h13l-3-3m4 11H3l3 3' : 'M3 8a6 6 0 1 1 1 5m-1-9v4h4'}
        fill="none" stroke={ink} strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    <Text style={s.controlText}>{text}</Text>
  </Pressable>;
}

export function MotionPrint({ variant = 'landing' }: { variant?: 'landing' | 'stuck' | 'why' }) {
  const [width, setWidth] = useState(320);
  const [left, setLeft] = useState(false);
  const [stillRead, setStillRead] = useState(false);
  const id = 'print' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduced = useReducedMotionPref();
  const t = useSharedValue(1);
  const axis = useSharedValue(1);
  const plotWidth = useSharedValue(width);
  const first = 32;
  const span = Math.max(100, width - 94);
  const last = first + span;
  const why = variant === 'why';
  const landing = variant === 'landing';
  const plotH = landing ? 115 : 88;

  const cursorProps = useAnimatedProps<{ matrix?: number[]; transform?: string }>(() => {
    const x = first + Math.max(100, plotWidth.get() - 94) * printedPosition(t.get());
    return web ? { transform: 'translate(' + x + ' 0)' } : { matrix: [1, 0, 0, 1, x, 0] };
  });
  const velocityProps = useAnimatedProps<{ d: string }>(() => {
    const tip = 1 + 39 * velocity(t.get() * transit, braking) / braking.u;
    return { d: 'M1 22H'+tip+' M'+(tip-5)+' 19L'+tip+' 22L'+(tip-5)+' 25' };
  });
  const axisProps = useAnimatedProps<{ d: string }>(() => {
    const k = axis.get();
    const w = plotWidth.get();
    const cx = w / 2;
    const axisLength = w - 47;
    const x = cx + axisLength * k / 2;
    const tail = cx - axisLength * k / 2;
    return { d: 'M'+tail+' 78H'+x+' M'+(x-6*k)+' 74L'+x+' 78L'+(x-6*k)+' 82' };
  });

  useEffect(() => {
    if (reduced) {
      cancelAnimation(t);
      t.set(1);
    }
    cancelAnimation(axis);
    axis.set(reduced ? (left ? -1 : 1) : withTiming(left ? -1 : 1, { duration: 185, easing: Easing.out(Easing.cubic) }));
  }, [axis, left, reduced, t]);
  useEffect(() => () => { cancelAnimation(t); cancelAnimation(axis); }, [axis, t]);

  function replay() {
    cancelAnimation(t);
    if (reduced) {
      t.set(1);
      setStillRead(true);
    } else {
      t.set(0);
      t.set(withTiming(1, { duration, easing: Easing.linear }));
    }
  }

  return <View style={s.surface} testID="tutor-motion-print" onLayout={({nativeEvent}) => {
    const w = Math.round(nativeEvent.layout.width - 2);
    if (w > 0) { plotWidth.set(w); setWidth(w); }
  }}>
    <View accessible accessibilityRole="image"
      accessibilityLabel={'Four exposures of the same cart at equal time intervals, moving right. The gaps get shorter.' +
        (why ? (left ? ' Positive is left: negative velocity, positive acceleration.' : ' Positive is right: positive velocity, negative acceleration.') : '')} style={[s.plot,{height:plotH}]}>
      <Svg width="100%" height={plotH} viewBox={'0 0 ' + width + ' '+plotH} accessible={false} aria-hidden>
        <Defs>
          <LinearGradient id={id} x1="0%" y1="0%" x2="95%" y2="100%">
            <Stop offset="0" stopColor="#241F3B" /><Stop offset="0.57" stopColor="#352953" /><Stop offset="1" stopColor="#19162A" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={plotH} fill={'url(#'+id+')'} />
        <G transform={landing ? 'translate(0 14)' : undefined}>
        {Array.from({ length: Math.floor(width / 24) }, (_,i) =>
          <Path key={i} d={'M'+(12+24*i)+' 0v67'} stroke="#5D507F" strokeWidth={0.65} opacity={0.8}/>)}
        <Path d={'M0 16H'+width+' M0 37H'+width} stroke="#5D507F" fill="none" strokeWidth={0.65} />
        <Path d={'M0 59H'+width+'v5H0Z'} fill="#42355B"/>
        <Path d={'M0 60H'+width} stroke="#B6A9CF" strokeWidth={1}/>
        {exposures.map((phase,i) => {
          const x = first + span * printedPosition(phase);
          return <G key={i} transform={'translate('+x+' 0)'}>
            <Path d="M0 6v3m0 4v14m0 36v5" stroke={tracer} strokeWidth={1} strokeDasharray="2 2" opacity={0.75} />
            <Path d="M-2 6h4l-2 3Z" fill={tracer}/>
            <G opacity={0.48+i*0.12}><Cart solid={false}/></G>
          </G>;
        })}
        <AnimatedG testID="tutor-print-cursor" animatedProps={cursorProps} transform={'translate('+last+' 0)'}>
          <Cart solid />
          <AnimatedLine testID="tutor-velocity-direction" animatedProps={velocityProps} fill="none" stroke={tracer} strokeWidth={1.9} strokeLinejoin="round" strokeLinecap="round" />
          {why && <SvgText x={14} y={17} fill={tracer} fontFamily={font.bodySemi} fontSize={15}>v</SvgText>}
        </AnimatedG>
        {why ? <AnimatedLine testID="tutor-coordinate-direction" animatedProps={axisProps} stroke="#F6F1FF" strokeWidth={1.45} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          : <Path d={Array.from({length:Math.floor((width-20)/8)},(_,i)=>'M'+(10+i*8)+' 69v'+(i%4===0?'7':'3')).join(' ')}
              stroke="#8F80AD" strokeWidth={1} />}
        {why && <G>
          <Rect x={7} y={2} width={110} height={22} rx={4} fill={chamber}/>
          <SvgText testID="tutor-axis-signs" x={14} y={18} fill={ink} fontFamily={font.bodySemi} fontSize={15}>
            {left ? 'v < 0    a > 0' : 'v > 0    a < 0'}
          </SvgText>
        </G>}
        </G>
      </Svg>
    </View>
    <View style={s.dock}>
      <Text accessibilityLiveRegion="polite" style={s.readout}>{why ? ('Positive: '+(left?'left':'right')) : stillRead && reduced ? 'Four still frames' : 'Equal time intervals'}</Text>
      {why && <Action label="Reverse the axis" text="Flip axis" flip onPress={() => setLeft(v => !v)} />}
      <Action label="Replay motion" text="Replay" onPress={replay} />
    </View>
  </View>;
}

const s = StyleSheet.create({
  surface: { width: '100%', backgroundColor: chamber, borderWidth: 1, borderColor: '#655582', overflow: 'hidden', borderRadius: 16 },
  plot: { width:'100%', height:88 },
  dock: { minHeight:44, paddingLeft:12, paddingRight:3, gap:1, flexDirection:'row', alignItems:'center', borderTopWidth:1, borderColor:'#5C4E78' },
  readout: { flex:1, fontFamily:font.bodyMedium, color:'#D8CDEC', fontSize:14, lineHeight:18, paddingVertical:4 },
  control: { minHeight:44, minWidth:44, alignItems:'center', justifyContent:'center', flexDirection:'row', gap:5, paddingHorizontal:7, borderRadius:10 },
  controlText: { color:ink, fontFamily:font.bodySemi, fontSize:14, lineHeight:19 },
  pressed: {backgroundColor:'#403455'},
});
