import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { useTween } from '@/figures/anim';
import { ForceArrow } from '@/figures/draw';
import type { Cart, CartBoundary, CartInput, CartSolution } from '@/physics/contact-pair';
import { fixed } from '@/physics/format';
import { useTheme } from '@/theme/ThemeContext';
import { font, motion, radius, stroke, touch } from '@/theme/tokens';
import { LessonRadio } from '@/ui/LessonRadio';

type Props = { input: CartInput } & (
  | { solution?: never; boundary?: never; onBoundary?: never }
  | { solution: CartSolution; boundary: CartBoundary; onBoundary: (body: CartBoundary) => void }
);

// Keep both contact points fixed. Only the identities and their masses trade places.
const hand = 60, joint = 166, span = joint - hand;
const magnitude = (n: number) => fixed(Math.abs(n), 2);
const direction = (n: number) => n < 0 ? 'left' : 'right';

// Unlike Text, SVG type does not follow Dynamic Type. Leave room at the bumpers
// for the largest diagram labels; controls and the readout can reflow normally.
function useLabelScale() {
  const { fontScale } = useWindowDimensions();
  return Math.min(1.2, Math.max(fontScale, 1));
}

function Trolley({ x, id, mass }: { x: number; id: Cart; mass: number }) {
  const { palette: p, material: m, soft } = useTheme();
  const textScale = useLabelScale();
  const paint = soft[id];
  return <G x={x}>
    <Rect y={86} width={span} height={19} rx={2} fill={m.rubber} stroke={soft.metal.edge} strokeWidth={stroke.thin} />
    <Rect x={6} y={70} width={span - 12} height={51} rx={8} fill={paint.fill} stroke={paint.edge} strokeWidth={stroke.body} />
    <Path d="M14 74 H92" stroke={p.page} strokeOpacity={0.55} strokeWidth={stroke.body} strokeLinecap="round" />
    <Rect x={4} y={117} width={span - 8} height={7} rx={3} fill={paint.edge} />
    {[24, span - 24].map(cx => <G key={cx}>
      <Circle cx={cx} cy={127} r={8} fill={m.rubber} stroke={soft.metal.edge} strokeWidth={stroke.thin} />
      <Circle cx={cx} cy={127} r={4.5} fill={m.metal} />
      <Circle cx={cx} cy={127} r={1.8} fill={m.rubber} />
    </G>)}
    <SvgText x={span / 2} y={93} textAnchor="middle" fontFamily={font.display} fontSize={22} fill={p.ink}>{id}</SvgText>
    <SvgText x={span / 2} y={111} textAnchor="middle" fontFamily={font.bodySemi} fontSize={17 * textScale} fill={p.ink}>{`${fixed(mass, 2)} kg`}</SvgText>
  </G>;
}

function Push() {
  const { palette: p, material: m } = useTheme();
  return <G strokeWidth={stroke.thin} stroke={p.draw} strokeLinejoin="round">
    <Path d="M8 92 L18 88 Q22 86 31 88 L55 90 Q60 90 60 95 Q60 100 55 100 H40
      Q45 105 40 109 Q42 113 37 116 Q36 121 29 121 H23 Q18 121 12 117 H8 Z" fill={m.skinA} />
    <Path d="M40 100 H33 Q26 100 32 107 L40 109 M31 107 Q26 113 37 116 M29 113 Q25 117 30 120"
      stroke={m.hairB} fill="none" strokeLinecap="round" />
    <Path d="M0 89 H10 Q13 89 13 92 V117 Q13 120 10 120 H0" fill={m.metal} />
    <Line x1={8} y1={90} x2={8} y2={119} stroke={m.metalSide} />
  </G>;
}

/** Trace the system, never the vectors: a half-drawn force would give the wrong ratio. */
function Outline({ rear, boundary }: { rear: Cart; boundary: CartBoundary }) {
  const { palette: p } = useTheme();
  const left = boundary === 'A+B' || boundary === rear ? hand : joint;
  const right = boundary === rear ? joint : joint + span;
  const length = 2 * (right - left + 73);
  const t = useTween(1, 0, motion.base);
  const box = { x: left, y: 62, width: right - left, height: 73, rx: 9, fill: 'none', stroke: p.select };
  return <G>
    {t < 1 && <Rect {...box} strokeWidth={stroke.thin} />}
    <Rect {...box} strokeWidth={stroke.force} strokeDasharray={t < 1 ? [length * t, length] : undefined} />
  </G>;
}

function Inspection({ input, solution, boundary }: { input: CartInput; solution: CartSolution; boundary: CartBoundary }) {
  const { palette: p } = useTheme();
  const textScale = useLabelScale();
  // The hand is the same reference for every selection and both orders.
  const scale = 52 / input.handN;
  const label = { fontFamily: font.bodyMedium, fontSize: 16 * textScale, textAnchor: 'middle' as const };
  return <>
    <Outline key={boundary} rear={input.rear} boundary={boundary} />
    {solution.external.map(({ by, on, n }) => {
      const applied = by === 'hand';
      const x = applied ? hand : joint;
      const centre = applied ? 67 : n < 0 ? 168 : 192;
      return <G key={by}>
        <SvgText {...label} x={centre} y={20} fill={p.ink}>{`${applied ? 'Hand' : by} on ${on}`}</SvgText>
        <SvgText {...label} x={centre} y={41} fill={p.forceText} fontFamily={font.bodySemi} fontSize={18 * textScale}>{`${magnitude(n)} N`}</SvgText>
        <Line x1={x} y1={52} x2={x} y2={95} stroke={p.force} strokeWidth={stroke.thin} strokeDasharray="3 3" />
        <ForceArrow x1={x} y1={52} x2={x + n * scale} y2={52} color={p.force} />
        <Circle cx={x} cy={52} r={3} fill={p.force} />
        <Circle cx={x} cy={95} r={3.5} fill={p.force} stroke={p.page} strokeWidth={stroke.thin} />
      </G>;
    })}
    {boundary === input.front && <G fill={p.muted}>
      <SvgText {...label} x={68} y={22}>Hand touches</SvgText>
      <SvgText {...label} x={68} y={42}>{`only ${input.rear}`}</SvgText>
    </G>}
    {boundary === 'A+B' && <G fill={p.muted}>
      <SvgText {...label} x={201} y={22}>Contact between</SvgText>
      <SvgText {...label} x={201} y={42}>A and B is internal</SvgText>
    </G>}
  </>;
}

function describe({ input, solution, boundary }: Props) {
  const { rear, front, mass, handN } = input;
  const scene = `Smooth level track. The hand pushes ${rear} right with ${fixed(handN, 2)} newtons. ` +
    `${rear}, ${fixed(mass[rear], 2)} kilograms, touches ${front}, ${fixed(mass[front], 2)} kilograms, in front.`;
  if (!solution) return scene;
  const forces = solution.external.map(({ by, on, n }) => `${by} on ${on}: ${magnitude(n)} newtons ${direction(n)}.`);
  const target = boundary === 'A+B' ? 'both carts' : boundary;
  const internal = boundary === 'A+B' ? ' The two pushes between the carts are internal.' : '';
  return `${scene} Horizontal forces on ${target}: ${forces.join(' ')}${internal} ` +
    `Net: ${magnitude(solution.netN)} newtons ${direction(solution.netN)}. Both accelerate ${direction(solution.a)} at ${magnitude(solution.a)} metres per second squared.`;
}

/** The prediction has no solution, force overlay or controls in either the visual or the spoken scene. */
export function ContactCartsFigure(props: Props) {
  const { input, solution, boundary, onBoundary } = props;
  const { palette: p } = useTheme();
  const textScale = useLabelScale();
  const summary = describe(props);
  return <View style={s.lab}>
    <View accessible accessibilityRole="image" accessibilityLabel={summary} aria-label={summary}
      accessibilityLiveRegion="polite" style={[s.paper, { backgroundColor: p.paper, borderColor: p.paperLine }]}>
      <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={s.track}>
          <Svg width="100%" height="100%" viewBox="0 0 288 152">
            <Rect x={12} y={135} width={265} height={7} rx={3} fill={p.drawFillDark} />
            <Line x1={12} y1={135} x2={277} y2={135} stroke={p.draw} strokeWidth={stroke.body} />
            <Push />
            <Trolley x={hand} id={input.rear} mass={input.mass[input.rear]} />
            <Trolley x={joint} id={input.front} mass={input.mass[input.front]} />
            {solution ? <Inspection input={input} solution={solution} boundary={boundary} /> : <>
              <SvgText x={144} y={26} textAnchor="middle" fontFamily={font.bodySemi} fontSize={18 * textScale} fill={p.ink}>
                {`Hand pushes right: ${fixed(input.handN, 2)} N`}
              </SvgText>
              <SvgText x={144} y={49} textAnchor="middle" fontFamily={font.bodyMedium} fontSize={16 * textScale} fill={p.muted}>Smooth, level track</SvgText>
            </>}
          </Svg>
        </View>
        {solution && <View style={s.result}>
          <Text style={[s.value, { color: p.ink }]}>Net: {magnitude(solution.netN)} N {direction(solution.netN)}</Text>
          <Text style={[s.value, { color: p.ink }]}>a = {magnitude(solution.a)} m/s²</Text>
        </View>}
      </View>
    </View>
    {solution && <View style={s.controls} accessibilityRole="radiogroup" accessibilityLabel="Horizontal forces on">
      <Text style={[s.caption, { color: p.ink }]}>Horizontal forces</Text>
      <View style={s.choices}>
        {(['A', 'B', 'A+B'] as const).map(body => {
          const checked = boundary === body;
          return <LessonRadio key={body} accessibilityState={{ checked }} accessibilityLabel={body === 'A+B' ? 'A and B together' : body}
            onPress={() => { if (!checked) onBoundary(body); }}
            style={({ pressed }) => [s.choice, { borderColor: checked ? p.select : p.lineStrong,
              backgroundColor: pressed || checked ? p.selectBg : p.page, borderWidth: checked ? 2 : 1 }]}>
            <Text style={[s.value, { color: checked ? p.forceText : p.ink }]}>{body}</Text>
            {checked && <View style={[s.mark, { backgroundColor: p.select }]} />}
          </LessonRadio>;
        })}
      </View>
    </View>}
  </View>;
}

const s = StyleSheet.create({
  lab: { gap: 8, width: '100%', maxWidth: 430, alignSelf: 'center' },
  paper: { borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  track: { width: '100%', aspectRatio: 288 / 152 },
  result: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-evenly', columnGap: 8, paddingHorizontal: 6, paddingBottom: 8 },
  value: { fontFamily: font.bodySemi, fontSize: 16, lineHeight: 22 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  caption: { flexBasis: 94, flexGrow: 1, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 20 },
  choices: { flexGrow: 2, flexBasis: 166, flexDirection: 'row', gap: 6 },
  choice: { flex: 1, minWidth: touch, minHeight: touch, alignItems: 'center', justifyContent: 'center', borderRadius: radius.s },
  mark: { position: 'absolute', bottom: 4, width: 18, height: 3, borderRadius: 2 },
});
