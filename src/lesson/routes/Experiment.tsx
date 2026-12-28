import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Line, Path, Rect, Circle, Text as Label } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { font } from '@/theme/tokens';

export function Experiment({ id, open }: { id: string; open: boolean }) {
  const { palette: p } = useTheme();
  const [after, set] = useState(false);
  const on = open && after;
  const ink = p.ink,
    blue = p.forceText;
  const cart = id === 'momentum',
    clock = id === 'average-speed';
  if (!cart && !clock && id !== 'velocity-graph') return null;
  const caption = cart
    ? on
      ? 'The top cart stops. The lower cart returns at 2 m/s.'
      : 'Both carts approach the wall at 6 m/s.'
    : clock
      ? on
        ? 'After a 3 s wait, the trip clock reads 7 s. The motor clock still reads 4 s.'
        : 'After 4 s of travel, both clocks read 4 s.'
      : on
        ? 'Each second adds −2 m to displacement.'
        : 'The velocity stays at −2 m/s for 4 s.';
  return (
    <View style={{ backgroundColor: p.selectBg, borderRadius: 16, padding: 12 }}>
      <Svg width="100%" height={155} viewBox="0 0 300 150">
        {cart ? (
          <>
            {[40, 110].map((y, i) => {
              const x = on ? (i ? 194 : 244) : 65;
              return <ViewCart key={y} {...{ x, y, ink, blue }} v={on ? (i ? -2 : 0) : 6} />;
            })}
            <Rect x={270} y={8} width={7} height={138} fill={ink} />
          </>
        ) : clock ? (
          ['Trip', 'Motor'].map((name, i) => (
            <Clock key={name} name={name} y={42 + 70 * i} value={on && !i ? 7 : 4} ink={ink} blue={blue} />
          ))
        ) : (
          <>
            {on && <Rect x={48} width={200} y={48} height={60} fill={blue} opacity={0.22} />}
            <Path d="M48 10V138 M20 48H284" stroke={ink} strokeWidth={2} />
            <Path d="M48 108H248" stroke={blue} strokeWidth={4} />
            <Path d="M248 48V108" stroke={blue} strokeDasharray="4 4" />
            <Label x={58} y={20} fill={ink} fontSize={15}>
              v (m/s)
            </Label>
            <Label x={242} y={38} fill={ink} fontSize={15}>
              4
            </Label>
            <Label x={260} y={70} fill={ink} fontSize={15}>
              t (s)
            </Label>
            <Label x={14} y={113} fill={ink} fontSize={15}>
              −2
            </Label>
            <Label x={30} y={40} fill={ink} fontSize={15}>
              0
            </Label>
          </>
        )}
      </Svg>
      <Text accessibilityLiveRegion="polite" style={{ color: ink, fontFamily: font.bodyMedium, fontSize: 17 }}>
        {caption}
      </Text>
      {open && (
        <Pressable
          accessibilityRole="button"
          onPress={() => set(!after)}
          style={{ minHeight: 48, justifyContent: 'center' }}
        >
          <Text style={{ fontFamily: font.bodySemi, color: blue, fontSize: 17 }}>
            {on ? 'Show the start' : cart ? 'Compare the exits' : clock ? 'Wait 3 seconds' : 'Shade the area'}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
function ViewCart({ x, y, v, ink, blue }: { x: number; y: number; v: number; ink: string; blue: string }) {
  const start = x + Math.sign(v) * 30,
    end = start + v * 15;
  return (
    <>
      <Line x1={15} x2={270} y1={y + 20} y2={y + 20} stroke={ink} />
      <Rect x={x - 25} y={y - 10} width={50} height={22} rx={5} fill={ink} />
      {[-15, 15].map((d) => (
        <Circle key={d} cx={x + d} cy={y + 14} r={6} fill={blue} />
      ))}
      {!!v && (
        <Path
          d={`M${start} ${y}H${end}l${-8 * Math.sign(v)} -6 M${end} ${y}l${-8 * Math.sign(v)} 6`}
          stroke={blue}
          strokeWidth={3}
          fill="none"
        />
      )}
      <Label x={v > 0 ? 194 : 69} y={y + 5} fill={ink} fontSize={16}>
        {v > 0 ? '+6' : v < 0 ? '−2' : '0'} m/s
      </Label>
    </>
  );
}
function Clock({
  name,
  y,
  value,
  ink,
  blue,
}: {
  name: string;
  y: number;
  value: number;
  ink: string;
  blue: string;
}) {
  return (
    <>
      <Label x={5} y={y + 5} fill={ink} fontSize={17}>
        {name}
      </Label>
      {Array.from({ length: 8 }, (_, i) => (
        <Rect
          key={i}
          x={70 + i * 21}
          width={16}
          y={y - 14}
          height={28}
          rx={3}
          stroke={blue}
          fill={i < value ? blue : 'none'}
        />
      ))}
      <Label x={250} y={y + 6} fill={ink} fontSize={19}>
        {value} s
      </Label>
    </>
  );
}
