// FIG: an electric winch lifts a pallet of bricks (src/physics/power). The winch stands on the top platform of a
// scaffold; its cable runs up over a pulley at the end of a jib and down to the pallet, which rises at a steady speed
// by the model, v = h ÷ t, and starts again from the ground. Beside it, the motor's power flow drawn to one scale:
// the power taken from the mains splits into the useful power (mgh ÷ t, lifting the bricks) and the rest, which heats
// the motor; "?" until the question is answered.
// On the explore screen the slider sets the load and the useful power stays the same, so the pallet rises at
// v = P ÷ mg: the cable's pull T (= mg at a steady speed) grows and the speed falls. A panel works out P = Tv.
import { useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path, Rect } from 'react-native-svg';
import { weight } from '@/physics/dynamics';
import { potentialChange } from '@/physics/energy';
import { efficiency, liftSpeed, power } from '@/physics/power';
import { fixed, sig } from '@/physics/format';
import type { WinchFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/parts';
import { SheetReplay, STILL, useFrame, type DrawClock } from './anim';
import { diagramLabel, winchMap, winchVectors } from './energy-layout';
import { ForceArrow, Hatch, MonoLabel } from './draw';
import { Dim, HollowArrow, stage } from './kit';

export const WINCH_VB = { w: 340, h: 230 };

const PEN = { ground: [0, 0.25], frame: [0.15, 0.5], load: [0.4, 0.65], flow: [0.6, 0.85], labels: [0.8, 0.98] } as const;
const { ground: GROUND, perMetre: K, hookOffset: SLING, pulley: PULLEY, radius: PR } = winchMap;
const TOWER = { x1: 30, x2: 114, top: 74 }; // the scaffold and its top platform
const JIB_Y = 18;
const CABLE_X = PULLEY[0] + PR; // the pallet hangs under the pulley's right side
const HOLD = 0.9; // s the pallet rests at the top before it starts again
const FLOW = { x0: 192, split: 230, x1: 314, y: 88, k: 40 / 1200 }; // the power-flow diagram: viewBox units per watt of band
const HEAT_R = 10; // inner radius of the heating band's turn

type Pt = [number, number];

/** The numbers of the lift: the load (the slider's, on the explore screen), the useful power and the speed. */
export function winchNumbers(fig: WinchFig, live?: number) {
  const useful = power(potentialChange(fig.m, fig.h), fig.t);
  const m = live ?? fig.m;
  return { m, useful, v: liftSpeed(useful, m), T: weight(m), eff: efficiency(useful, fig.input), heat: fig.input - useful };
}

export const winchPlays = (fig: WinchFig): boolean => fig.play === true;

const watts = (P: number) => (P >= 1000 ? `${sig(P / 1000)} kW` : `${sig(P)} W`);
const speedText = (v: number) => `${fixed(v, v < 1 ? 3 : 2)} m s⁻¹`;

export function winchParams(fig: WinchFig, live?: number): string {
  if (live !== undefined) return `useful power ${watts(winchNumbers(fig, live).useful)}, steady speed`;
  return `${fig.m} kg up ${fixed(fig.h, 1)} m in ${fig.t} s`;
}

/** Height (m) of the pallet: it rises at v from the ground to h, rests, and starts again, while `running`. */
function useRise(v: number, h: number, running: boolean): number {
  const replay = useContext(SheetReplay);
  const [s, setS] = useState(0);
  const [pallet] = useState(() => ({ pos: 0, rest: 0 }));
  useEffect(() => {
    pallet.pos = 0;
    pallet.rest = 0;
    setS(0);
  }, [replay, h, pallet]);
  useFrame(running, (dt) => {
    if (pallet.pos >= h) {
      pallet.rest += dt;
      if (pallet.rest > HOLD) {
        pallet.pos = 0;
        pallet.rest = 0;
      }
    } else pallet.pos = Math.min(h, pallet.pos + v * dt);
    setS(pallet.pos);
  });
  return s;
}

type Props = { fig: WinchFig; live?: number; playing: boolean; clock?: DrawClock };

export function WinchFigure({ fig, live, playing, clock = STILL }: Props) {
  const { palette: p, soft } = useTheme();
  const reduced = useReducedMotionPref();
  const n = winchNumbers(fig, live);
  const explore = live !== undefined;
  const moves = (winchPlays(fig) || explore) && !reduced;
  const rise = useRise(n.v, fig.h, moves && playing && !clock.on);
  const s = moves ? rise : explore ? fig.h * 0.5 : fig.h * 0.62;
  const yb = GROUND - s * K; // the bottom of the pallet
  const hook = yb - SLING;
  const { tension: tLen, velocity: vLen } = winchVectors(n.T, n.v);
  const label = explore
    ? `${n.m} kg. Tension ${sig(n.T)} N up. Useful power ${watts(n.useful)}. Rising at ${speedText(n.v)}; ${fixed(fig.h, 1)} m in ${sig(fig.h / n.v)} s.`
    : [
        winchParams(fig) + '.',
        `Input ${watts(fig.input)}.`,
        fig.useful === 'shown' ? `Useful ${watts(n.useful)}. Heating ${watts(n.heat)}.` : 'Useful and heating powers unknown.',
        fig.efficiency === 'shown' && `Efficiency ${sig(n.eff * 100)}%.`,
      ].filter(Boolean).join(' ');
  const drum: Pt = [74, 60];

  return (
    <Group {...diagramLabel(Platform.OS, label)}>
      {stage(clock, PEN.ground, <Hatch x1={8} x2={188} y={GROUND} color={p.draw} clock={clock} from={PEN.ground[0]} to={PEN.ground[1]} />)}

      {stage(clock, 
        PEN.frame,
        <Group>
          {/* the scaffold: two standards, one ledger and the top platform */}
          <Path d={`M${TOWER.x1 + 4},${GROUND} V${TOWER.top} M${TOWER.x2 - 4},${GROUND} V${TOWER.top} M${TOWER.x1 + 4},140 H${TOWER.x2 - 4}`} stroke={p.draw} strokeWidth={stroke.body} fill="none" />
          <Rect x={TOWER.x1 - 2} y={TOWER.top - 4} width={TOWER.x2 - TOWER.x1 + 4} height={6} rx={2} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
          {/* the mast and the jib, the pulley under its end */}
          <Path d={`M${TOWER.x1 + 8},${TOWER.top - 4} V${JIB_Y + 3} H${PULLEY[0] + 10}`} stroke={p.draw} strokeWidth={stroke.force} fill="none" />
          <Line x1={PULLEY[0]} y1={JIB_Y + 6} x2={PULLEY[0]} y2={PULLEY[1]} stroke={p.draw} strokeWidth={stroke.body} />
          <Circle cx={PULLEY[0]} cy={PULLEY[1]} r={PR} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.body} />
          <Circle cx={PULLEY[0]} cy={PULLEY[1]} r={1.6} fill={p.draw} />
          {/* the winch: a motor box with its drum */}
          <Rect x={50} y={52} width={24} height={18} rx={4} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.body} />
          <Circle cx={drum[0] + 6} cy={drum[1]} r={7} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.body} />
          <MonoLabel x={72} y={94} text="winch" color={p.label} size={10} />
          {/* the cable: from the drum up over the pulley, down to the hook */}
          <Path d={`M${drum[0] + 6},${drum[1] - 7} L${PULLEY[0] - 1},${PULLEY[1] - PR} M${CABLE_X},${PULLEY[1]} V${hook}`} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
        </Group>,
      )}

      {stage(clock, PEN.load, <Pallet x={CABLE_X} yb={yb} />)}

      {stage(clock, PEN.flow, explore ? <Panel fig={fig} n={n} /> : <Flow fig={fig} n={n} />)}

      {stage(clock, 
        PEN.labels,
        <Group>
          {/* Put the dimension in the open scaffold bay. Leave the space beside the pallet for v. */}
          <Dim a={[72, GROUND]} b={[72, GROUND - fig.h * K]} text={`${fixed(fig.h, 1)} m`} />
          {explore && (
            <Group>
              {/* The cable pulls upwards at the sling; even the smallest arrow is clear of the bricks. */}
              <ForceArrow x1={CABLE_X} y1={hook} x2={CABLE_X} y2={hook - tLen} color={p.force} width={3} />
              <MonoLabel x={CABLE_X + 12} y={hook + 4 - tLen / 2} text="T" color={p.forceText} size={16} anchor="start" />
              <HollowArrow from={[CABLE_X - 30, yb - 2]} to={[CABLE_X - 30, yb - 2 - vLen]} color={p.draw} weight="thin" />
            </Group>
          )}
        </Group>,
      )}
    </Group>
  );
}

/** A wooden pallet with three courses of bricks, slung from a hook. `yb`: the pallet's bottom. */
function Pallet({ x, yb }: { x: number; yb: number }) {
  const { palette: p, soft } = useTheme();
  const w = 36;
  const joints: string[] = [];
  for (let r = 0; r < 3; r++) {
    const y = yb - 4 - (r + 1) * 5;
    joints.push(`M${x - w / 2 + 1},${y} H${x + w / 2 - 1}`);
    for (let c = r % 2 ? 6 : 0; c < w; c += 12) if (c > 0) joints.push(`M${x - w / 2 + c},${y} V${y + 5}`);
  }
  return (
    <Group>
      <Path d={`M${x - w / 2 + 2},${yb - 19} L${x},${yb - SLING} L${x + w / 2 - 2},${yb - 19}`} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
      <Circle cx={x} cy={yb - SLING} r={2.4} fill="none" stroke={p.draw} strokeWidth={stroke.thin} />
      <Rect x={x - w / 2 + 1} y={yb - 19} width={w - 2} height={15} rx={2} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={1.6} />
      <Path d={joints.join(' ')} stroke={soft.A.edge} strokeWidth={stroke.hair} />
      <Rect x={x - w / 2 - 2} y={yb - 4} width={w + 4} height={4} fill={soft.metal.fill} stroke={p.draw} strokeWidth={stroke.thin} />
    </Group>
  );
}

/** The motor's power flow to one scale: in from the mains, then useful (lifting) and heating, or "?" until shown. */
function Flow({ fig, n }: { fig: WinchFig; n: ReturnType<typeof winchNumbers> }) {
  const { palette: p, soft } = useTheme();
  const { x0, split, x1, y, k } = FLOW;
  const tIn = fig.input * k;
  const tUse = n.useful * k;
  const tHeat = tIn - tUse;
  const shown = fig.useful === 'shown';
  const head = (yTop: number, th: number) => `L${x1},${yTop - 4} L${x1 + 14},${yTop + th / 2} L${x1},${yTop + th + 4}`;
  // useful: straight on; heating: the bottom of the band turns down (clockwise about a centre below it) to an arrow
  const useful = `M${split},${y} H${x1} ${head(y, tUse)} L${x1},${y + tUse} H${split} Z`;
  const rIn = HEAT_R;
  const rOut = rIn + tHeat;
  const xL = split + rIn;
  const xR = split + rOut;
  const yDown = y + tIn + rIn; // where the turn ends and the band runs straight down
  const heat = `M${split},${y + tUse} A${rOut},${rOut} 0 0 1 ${xR},${yDown} V178 L${xR + 4},178 L${(xL + xR) / 2},192 L${xL - 4},178 L${xL},178 V${yDown} A${rIn},${rIn} 0 0 0 ${split},${y + tIn} Z`;
  const hatch: string[] = [];
  for (let yy = yDown + 2; yy + 5 < 178; yy += 6) hatch.push(`M${xL + 1.5},${yy + 5} L${xR - 1.5},${yy}`);
  return (
    <Group>
      <MonoLabel x={x0} y={23} text="Power flow" color={p.ink} size={13} anchor="start" />
      <MonoLabel x={x0} y={49} text="In" color={p.label} size={11} anchor="start" />
      <MonoLabel x={x0} y={72} text={watts(fig.input)} color={p.ink} size={12} anchor="start" />
      <MonoLabel x={x1 + 14} y={49} text="Useful" color={p.label} size={11} anchor="end" />
      <MonoLabel x={x1 + 14} y={72} text={shown ? watts(n.useful) : '?'} color={p.ink} size={12} anchor="end" />
      <Rect x={x0} y={y} width={split - x0} height={tIn} fill={soft.A.fill} />
      <Path d={`M${x0},${y} H${split} M${x0},${y + tIn} H${split} M${x0},${y} V${y + tIn}`} stroke={p.draw} strokeWidth={stroke.thin} fill="none" />
      {shown ? (
        <Group>
          <Path d={useful} fill={soft.A.fill} stroke={p.draw} strokeWidth={stroke.thin} strokeLinejoin="round" />
          <Path d={heat} fill={soft.metal.fill} stroke="none" />
          <Path d={hatch.join(' ')} stroke={p.draw} strokeWidth={stroke.hair} opacity={0.35} />
          <Path d={heat} fill="none" stroke={p.draw} strokeWidth={stroke.thin} strokeLinejoin="round" />
        </Group>
      ) : (
        // No guessed split (or full-width output implying 100%) before the useful power is known.
        <Path d={`M${split},${y + tIn / 2} H${x1 + 10} M${split + 16},${y + tIn / 2} V176`} fill="none" stroke={p.label} strokeWidth={stroke.thin} strokeDasharray="4 4" />
      )}
      <MonoLabel x={330} y={151} text="Heating" color={p.label} size={11} anchor="end" />
      <MonoLabel x={330} y={174} text={shown ? watts(n.heat) : '?'} color={p.ink} size={12} anchor="end" />
      {fig.efficiency && (
        <MonoLabel x={260} y={216} text={fig.efficiency === 'shown' ? `Efficiency ${sig(n.eff * 100)}%` : 'Efficiency ?'} color={p.ink} size={12} />
      )}
    </Group>
  );
}

/** The explore: the same useful power, P = Tv worked out for the slider's load. */
function Panel({ fig, n }: { fig: WinchFig; n: ReturnType<typeof winchNumbers> }) {
  const { palette: p } = useTheme();
  const x = 193;
  const rows = [
    ['Load', `${n.m} kg`],
    ['T = mg', `${sig(n.T)} N`],
    ['P', watts(n.useful)],
  ];
  return (
    <Group>
      <MonoLabel x={x} y={23} text="P = Tv" color={p.ink} size={14} anchor="start" />
      {rows.map(([k, val], i) => (
        <Group key={k}>
          <MonoLabel x={x} y={52 + i * 27} text={k} color={p.label} size={11} anchor="start" />
          <MonoLabel x={332} y={52 + i * 27} text={val} color={i === 1 ? p.forceText : p.ink} size={12} anchor="end" />
          <Line x1={x} y1={59 + i * 27} x2={332} y2={59 + i * 27} stroke={p.paperLine} strokeWidth={stroke.hair} />
        </Group>
      ))}
      <MonoLabel x={x} y={141} text="v = P ÷ T" color={p.label} size={11} anchor="start" />
      <MonoLabel x={332} y={167} text={speedText(n.v)} color={p.ink} size={15} anchor="end" />
      <MonoLabel x={x} y={205} text={`${fixed(fig.h, 1)} m in ${sig(fig.h / n.v)} s`} color={p.label} size={11} anchor="start" />
    </Group>
  );
}
