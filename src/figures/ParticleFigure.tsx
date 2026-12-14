import { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { ParticleFig } from '@/content/types';
import { BRAKING_LIFT, DELIVERIES, SAMPLE, SIGN_RIG } from '@/content/forces-studies';
import { SHUTTLE } from '@/content/falling-through-air';
import { ROCKET } from '@/content/force-and-acceleration';
import { fixed } from '@/physics/format';
import { STILL, type DrawClock } from './anim';
import { DrawnFade, MotionArrow } from './draw';
import { Cargo, Cord, Note, Vector, Rail, useRig } from './forces/Studio';
import { Canopy, Diver } from './forces/AirRig';
import { Cabin } from './forces/LiftRig';

export const PARTICLE_VB = { w: 340, h: 230 };

function Sign() {
  const { p, enamel, shade, rim, gold, light, black } = useRig();
  const rise = SIGN_RIG.rise / SIGN_RIG.length * 130;
  const run = Math.sqrt(130 ** 2 - rise ** 2);
  const mid = 170, top = 36, y = top + rise;
  return (
    <G>
      <Rail x={34} y={17} w={272} />
      <Cord d={`M${mid - run} ${top} L${mid} ${y} L${mid + run} ${top}`} />
      {[mid - run, mid + run].map(x => <Circle key={x} cx={x} cy={top} r={6} fill={p.paper} stroke={p.muted} strokeWidth={4} />)}
      <Path d={`M${mid} ${top} H${mid + run - 10} M${mid} ${top} V${y} M${mid} ${top + 9} h9 v-9`} stroke={p.muted} fill="none" strokeWidth={1.6} strokeDasharray="4 3" />
      <Note primary x={71} y={97}>{`${fixed(SIGN_RIG.length, 2)} m`}</Note>
      <Note primary x={178} y={70} anchor="start">{`${fixed(SIGN_RIG.rise, 2)} m`}</Note>
      <Path d={`M${mid} ${y} V136`} stroke={black} strokeWidth={6} />
      <Circle cx={mid} cy={y} r={6} fill={gold} stroke={black} strokeWidth={2} />
      <Rect x={86} y={133} width={168} height={73} rx={11} fill={shade} />
      <Rect x={86} y={130} width={168} height={67} rx={11} fill={enamel} />
      <Rect x={93} y={136} width={154} height={54} rx={7} fill={shade} stroke={rim} strokeWidth={2} />
      <Note primary x={170} y={174} size={28} ink={light}>{`${SIGN_RIG.load} N`}</Note>
    </G>
  );
}

function Terrain({ mars = false }: { mars?: boolean }) {
  const { m, brass, gold, p } = useRig();
  return (
    <G>
      <Path d="M5 164 L34 137 L68 148 L94 122 L138 160 L156 169 V192 H5Z" fill={mars ? gold : m.metal} opacity={0.45} />
      <Path d="M5 184 Q85 171 156 185 V197 Q85 209 5 197Z" fill={mars ? brass : m.metalSide} />
      <Ellipse cx={132} cy={189} rx={15} ry={3} fill={p.draw} opacity={0.3} />
      <Ellipse cx={42} cy={194} rx={10} ry={2.5} fill={p.draw} opacity={0.3} />
    </G>
  );
}

function Mars() {
  const { p, gold, brass } = useRig();
  return (
    <G>
      <Terrain mars />
      <Path d="M37 178 L40 150 L64 132 L98 136 L119 157 L109 182 H58Z" fill={brass} />
      <Path d="M40 150 L64 132 L98 136 L81 150 L49 160Z" fill={gold} />
      <Path d="M49 160 L81 150 L111 180 H58Z" fill={gold} opacity={0.6} />
      <Note primary x={80} y={63}>{`${SAMPLE.mass} kg rock`}</Note>
      <Note primary x={80} y={94}>{`${SAMPLE.weight} N`}</Note>
      <Cord d="M245 14 V93 L211 130 M245 93 L279 130" />
      <Cargo x={245} y={150} />
      <Vector x1={245} y1={94} x2={245} y2={27} color={p.force} />
      <Note primary x={331} y={53} ink={p.forceText} anchor="end">{`${SAMPLE.lift} N`}</Note>
      <Note primary x={245} y={220}>{`${SAMPLE.total} kg total`}</Note>
    </G>
  );
}

function Delivery() {
  const { p, violet } = useRig();
  return (
    <G>
      {[DELIVERIES.mass, DELIVERIES.second].map((mass, i) => {
        const x = i ? 252 : 87;
        return (
          <G key={mass}>
            <Canopy x={x} y={81} width={i ? 152 : 108} length={48} />
            <Cargo x={x} y={143} scale={i ? 0.79 : 0.62} />
            <Note primary x={x} y={187} ink={p.label}>{`${mass} kg · ${i ? '2k' : 'k'}`}</Note>
            <Note primary x={x} y={218} ink={violet.text}>{i ? '? m/s' : `${DELIVERIES.speed} m/s`}</Note>
          </G>
        );
      })}
    </G>
  );
}

function LiftLog() {
  const { p, violet } = useRig();
  return (
    <G>
      <G transform="translate(0 -10)"><Cabin x={91} rider mood="calm" /></G>
      <MotionArrow x={199} y={67} dir="down" length={67} color={violet.text} />
      <Note primary x={219} y={75} ink={violet.text} anchor="start">{`${fixed(-BRAKING_LIFT.u, 1)} m/s`}</Note>
      <Vector x1={199} y1={179} x2={199} y2={121} color={p.force} />
      <Note primary x={218} y={149} ink={p.forceText} anchor="start">{`${BRAKING_LIFT.reaction} N`}</Note>
      <Note primary x={246} y={218}>{`${BRAKING_LIFT.mass} kg rider`}</Note>
    </G>
  );
}

function Shuttle() {
  const { p, violet, shade, enamel, rim, gold, brass, light } = useRig();
  return (
    <G>
      {[-2, -1, 0, 1, 2].map(i => (
        <G key={i} transform={`translate(119 138) rotate(${13 * i})`}>
          <Path d="M-5 0 L-17 -86 Q-18 -108 0 -107 Q17 -107 17 -83 L4 0Z" fill={rim} stroke={shade} strokeWidth={1.8} />
          <Path d="M0 -94 V-5" stroke={enamel} strokeWidth={2.5} />
        </G>
      ))}
      <Path d="M90 95 Q119 108 148 95 M81 67 Q119 85 157 67" stroke={shade} strokeWidth={4} fill="none" />
      <Rect x={97} y={127} width={44} height={56} rx={22} fill={brass} />
      <Rect x={97} y={127} width={40} height={52} rx={20} fill={gold} />
      <Rect x={95} y={125} width={48} height={15} rx={4} fill={shade} />
      <Path d="M102 154 Q102 166 112 171" stroke={light} strokeWidth={3} fill="none" />
      <Note primary x={119} y={218}>{`${fixed(SHUTTLE.m * 1000, 1)} g`}</Note>
      <Vector x1={209} y1={105} x2={209} y2={37} color={p.force} />
      <Note primary x={226} y={64} ink={p.forceText} anchor="start">{`${fixed(SHUTTLE.drag, 3)} N`}</Note>
      <MotionArrow x={209} y={161} dir="down" length={64} color={violet.text} />
      <Note primary x={226} y={168} ink={violet.text} anchor="start">{`${fixed(SHUTTLE.v, 1)} m/s`}</Note>
    </G>
  );
}

function Slider({ object }: { object: 'glide' | 'box' | 'lamp' | 'book' }) {
  const { p, m, enamel, shade, gold, brass, rim, light, black, aqua, sea } = useRig();
  const slides = object === 'glide' || object === 'book';
  const hanging = object === 'lamp';
  const x = hanging ? 232 : 168;
  return (
    <G>
      <Path d="M51 165 V211 M288 165 V211" stroke={m.metalSide} strokeWidth={14} />
      <Rail x={20} y={153} w={300} />
      {object === 'box' && <Cargo x={166} y={115} scale={1.2} />}
      {object === 'glide' && (
        <G>
          <Path d="M31 38 L55 128 Q58 139 71 139 H104" fill="none" stroke={brass} strokeWidth={13} strokeLinecap="round" />
          <Path d="M76 134 H103" stroke={gold} strokeWidth={12} />
          <Path d="M21 162 H319" stroke={m.waterLine} strokeWidth={9} />
          <Ellipse cx={177} cy={141} rx={41} ry={12} fill={black} />
          <Rect x={136} y={121} width={82} height={20} fill={black} />
          <Ellipse cx={177} cy={121} rx={41} ry={12} fill={shade} />
          <Ellipse cx={177} cy={121} rx={25} ry={6} fill={enamel} />
        </G>
      )}
      {(hanging || object === 'book') && (
        <G transform={`translate(${x} 153)`}>
          <Rect x={-60} y={-31} width={120} height={31} rx={5} fill={shade} />
          <Rect x={-51} y={-25} width={110} height={19} rx={2} fill={light} />
          <Path d="M-47 -13 H54 M-50 -19 H51" stroke={m.metal} strokeWidth={1.4} />
          <Path d="M-61 -31 L-39 -44 H76 L60 -31Z" fill={enamel} />
          <Path d="M-25 -37 H23" stroke={rim} strokeWidth={3} />
          <Path d="M60 -31 L76 -44 V-12 L60 0Z" fill={rim} />
        </G>
      )}
      {hanging && (
        <G>
          <Path d="M78 11 V67" stroke={black} strokeWidth={5} />
          <Circle cx={78} cy={103} r={17} fill={gold} />
          <Path d="M38 104 L61 59 H95 L118 104Z" fill={aqua} />
          <Path d="M118 104 H91 L85 59 H95Z" fill={sea} />
          <Note x={94} y={36} anchor="start" ink={p.label}>Cable</Note>
          <Note x={235} y={81}>Book</Note>
        </G>
      )}
      {slides && (
        <G>
          <Path d="M138 62 H255 M239 48 L255 62 L239 76" stroke={p.draw} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <Note x={175} y={42}>Moving right</Note>
        </G>
      )}
    </G>
  );
}

function Fan() {
  const { p, enamel, shade, gold, black, aqua, light } = useRig();
  return (
    <G>
      <Path d="M70 127 V162 H51 M141 127 V162 H160 M106 119 V63" fill="none" stroke={black} strokeWidth={7} strokeLinecap="round" />
      <Ellipse cx={105} cy={64} rx={84} ry={18} fill="none" stroke={aqua} strokeWidth={6} />
      <Ellipse cx={105} cy={64} rx={72} ry={7} fill={shade} />
      <Circle cx={105} cy={64} r={10} fill={gold} />
      <Rect x={45} y={100} width={120} height={42} rx={9} fill={shade} />
      <Rect x={45} y={99} width={120} height={32} rx={9} fill={enamel} />
      <Path d="M54 103 H149" stroke={light} strokeWidth={2} opacity={0.63} />
      <Note primary x={105} y={211}>{`${fixed(ROCKET.m, 2)} kg`}</Note>
      <Vector x1={226} y1={121} x2={226} y2={42} color={p.force} />
      <Vector x1={226} y1={121} x2={226} y2={121 + 79 * ROCKET.m * 9.81 / ROCKET.thrust} color={p.force} />
      <Note primary x={242} y={56} anchor="start" ink={p.forceText}>{`${fixed(ROCKET.thrust, 1)} N`}</Note>
      <Note primary x={242} y={161} anchor="start" ink={p.forceText}>W</Note>
    </G>
  );
}

function FastDrop() {
  const { p, m, violet, gold, brass, light } = useRig();
  return (
    <G>
      <Rect x={36} y={44} width={80} height={168} rx={6} fill={m.metal} />
      <Rect x={97} y={45} width={19} height={165} fill={m.metalSide} />
      {[61, 110, 159].map(y => <Rect key={y} x={52} y={y} width={29} height={35} rx={3} fill={p.draw} />)}
      <Rail x={24} y={36} w={117} />
      <Circle cx={194} cy={53} r={22} fill={brass} />
      <Circle cx={192} cy={50} r={19} fill={gold} />
      <Circle cx={185} cy={44} r={5} fill={light} />
      <MotionArrow x={194} y={135} dir="down" length={89} color={violet.text} />
      <Note primary x={226} y={138} anchor="start">v &gt; vₜ</Note>
    </G>
  );
}

function Particle({ fig }: { fig: ParticleFig }) {
  const { p, m } = useRig();
  const moon = fig.forces.length === 2;
  const x = moon ? 207 : 241, y = 114;
  return (
    <G>
      {moon ? (
        <G>
          <Terrain />
          <Circle cx={51} cy={58} r={23} fill={m.waterLine} />
          <Path d="M32 46 Q42 32 57 42 L61 52 L45 61 L37 58Z M50 70 L56 59 L73 55 Q76 69 60 79Z" fill={m.clothB} />
        </G>
      ) : <Rail x={14} y={162} w={134} />}
      <Cargo x={82} y={moon ? 140 : 127} scale={1.1} />
      {fig.forces.map(f => {
        const angle = f.angle * Math.PI / 180;
        const upright = Math.abs(Math.cos(angle)) < 0.01;
        const dx = f.size * fig.scale * Math.cos(angle);
        const dy = -f.size * fig.scale * Math.sin(angle);
        return (
          <G key={f.angle}>
            <Vector x1={x} y1={y} x2={x + dx} y2={y + dy} color={p.force} />
            <Note primary x={upright ? x + 12 : x + dx * 0.66} y={y + dy + (upright ? dy < 0 ? 9 : 5 : -15)} anchor={upright ? 'start' : 'middle'} ink={p.forceText}>{f.text}</Note>
          </G>
        );
      })}
      <Circle cx={x} cy={y} r={5} fill={p.draw} stroke={p.paper} strokeWidth={1.6} />
    </G>
  );
}

function Apparatus({ fig }: { fig: ParticleFig }) {
  switch (fig.study) {
    case 'sign-cables': return <Sign />;
    case 'mars-lift': return <Mars />;
    case 'lift-log': return <LiftLog />;
    case 'drag-load': return <Delivery />;
    case 'glide': case 'box': case 'lamp': case 'book': return <Slider object={fig.study} />;
    case 'fan': return <Fan />;
    case 'drop': return <FastDrop />;
    case 'shuttle': return <Shuttle />;
    case 'tuck': return (
      <G>
        <Diver x={87} y={102} scale={1.42} />
        <Diver x={251} y={102} scale={1.42} tucked />
        <Note x={87} y={190} size={18}>Before</Note>
        <Note x={251} y={190} size={18}>Tucked</Note>
      </G>
    );
    default: return <Particle fig={fig} />;
  }
}

export function ParticleFigure({ fig, clock = STILL }: { fig: ParticleFig; clock?: DrawClock }) {
  return <DrawnFade clock={clock} from={0} to={0.36}><Apparatus fig={fig} /></DrawnFade>;
}
