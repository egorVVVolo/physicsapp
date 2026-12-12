// FIG: the same small steel ball, seen from itself, sinking through glycerol (left) and through water (right). In the
// ball's frame the liquid streams up past it.
// Glycerol: laminar flow. The streamlines are lines of constant ψ of Stokes flow past a sphere (src/physics/viscosity),
// so they never cross, and dashes stream along them. Water: the ball drops about 60 times as fast (turbulentTerminal);
// the flow comes round the front smoothly, then breaks away and curls into eddies behind it, which spin and drift.
// That half is a sketch, not a model: no simple law gives turbulent flow. Both panels are tap targets.
import { useMemo } from 'react';
import { Platform } from 'react-native';
import { Circle, G as Group, Line, Path } from 'react-native-svg';
import { sig } from '@/physics/format';
import { RHO_WATER } from '@/physics/fluids';
import { glycerolViscosity, RHO_GLYCEROL, stokesTerminal, streamlineOffset, turbulentTerminal } from '@/physics/viscosity';
import { FLOW_IDS, type FlowFig } from '@/content/types';
import { useTheme } from '@/theme/ThemeContext';
import { stroke } from '@/theme/tokens';
import { useReducedMotionPref } from '@/ui/parts';
import { diagramLabel, eddyGeometry } from './fluids-layout';
import { STILL, useLoopTime, type DrawClock } from './anim';
import { MonoLabel } from './draw';
import type { TapProps, TapTarget } from './Sheet';
import { stage, TapBoxes } from './kit';

export const FLOW_VB = { w: 340, h: 230 };

const PEN = { lines: [0, 0.6], ball: [0.3, 0.7], labels: [0.7, 0.98] } as const;
const A = 15; // the ball's radius in the drawing
const CY = 128; // the ball's centre
const TOP = 44;
const BOTTOM = 192;
const CX = { glycerol: 88, water: 252 } as const;
const OFFSETS = [0.3, 0.75, 1.3, 2.0, 2.9, 3.6]; // far upstream, in ball radii
const DASH = 28; // the dashes' period
const LOOP = 2.4; // s

export const flowParams = (fig: FlowFig): string => `${sig(fig.r * 2000, 2)} mm ball’s view · sketch`;

export function flowTargets(): TapTarget[] {
  // Describe the same visual evidence for each target without classifying the flow.
  const names = {
    glycerol: 'The ball in glycerol: smooth lines bend upwards around the ball',
    water: 'The ball in water: water flows upwards with curling swirls behind the ball',
  };
  return FLOW_IDS.map((id) => ({ id, x: CX[id] - 80, y: 8, w: 160, h: 214, label: names[id] }));
}

/** A streamline of Stokes flow, `offset` radii from the axis far away, on one side (±1), from the bottom up. */
function stokesLine(cx: number, offset: number, side: 1 | -1): string {
  const pts: string[] = [];
  for (let y = BOTTOM; y >= TOP; y -= 4) {
    const along = (CY - y) / A; // upwards, in radii
    const x = cx + side * streamlineOffset(along, offset, 1) * A;
    pts.push(`${x.toFixed(1)},${y}`);
  }
  return `M${pts.join(' L')}`;
}

/** Ideal flow round the front of a sphere: ψ = ½ρ²(1 − a³/R³); the distance from the axis of the line that starts `offset` out. */
function frontOffset(along: number, offset: number): number {
  const psi = (d: number) => 0.5 * d * d * (1 - 1 / Math.max(1, Math.hypot(along, d)) ** 3);
  let lo = Math.abs(along) >= 1 ? 0 : Math.sqrt(1 - along * along);
  let hi = offset + 3;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (psi(mid) < 0.5 * offset * offset) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

const WAKE = 1.0; // lines that start closer to the axis than this (in radii) break away into the wake

type WakePoint = { y: number; along: number; d: number };

/**
 * A sketch of turbulent flow: smooth round the front of the ball (ideal flow), then the line breaks away beside it. Lines
 * near the axis end at the ball's side; the outer ones are pushed out by the widening wake. This is the still shape, worked
 * out once (the ideal-flow solve is the costly part); `wavering` adds the motion each frame.
 */
function turbulentShape(offset: number): WakePoint[] {
  const pts: WakePoint[] = [];
  const atSide = frontOffset(0, offset);
  for (let y = BOTTOM; y >= TOP; y -= 4) {
    const along = (CY - y) / A;
    if (along > 0 && offset < WAKE) break;
    let d = along <= 0 ? frontOffset(along, offset) : atSide;
    if (along > 0) d = Math.max(d - 0.2 * Math.min(1, along / 2), 1.05 + 0.13 * along + (offset - WAKE) * 0.9);
    pts.push({ y, along, d });
  }
  return pts;
}

/** The turbulent line at time t: behind the ball it wavers, more and more further back. */
function wavering(shape: WakePoint[], cx: number, offset: number, side: 1 | -1, t: number): string {
  const pts = shape.map(({ y, along, d }) => {
    const w = along > 0 ? (Math.sin(along * 1.7 - (2 * Math.PI * t) / LOOP + offset * 2 + (side > 0 ? 0 : 1.6)) * Math.min(0.4, along * 0.11) * 1.4) / Math.max(1, offset) : 0;
    return `${(cx + side * (d + w) * A).toFixed(1)},${y}`;
  });
  return `M${pts.join(' L')}`;
}

/** An eddy: a spiral of 1.6 turns, turned by `angle`, spinning one way or the other. */
function eddy(x: number, y: number, r: number, angle: number, sense: 1 | -1): string {
  const pts: string[] = [];
  for (let k = 0; k <= 40; k++) {
    const f = k / 40;
    const a = angle + sense * f * 1.6 * 2 * Math.PI;
    const rr = r * (0.15 + 0.85 * f);
    pts.push(`${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`);
  }
  return `M${pts.join(' L')}`;
}

type Props = { fig: FlowFig; playing: boolean; tap?: TapProps; clock?: DrawClock };

export function FlowFigure({ fig, playing, tap, clock = STILL }: Props) {
  const { palette: p, soft } = useTheme();
  const reduced = useReducedMotionPref();
  const loop = useLoopTime(playing && !clock.on && !reduced, LOOP, 'flow', 0);
  const t = reduced ? 0 : loop;
  const g = sig(stokesTerminal(fig.r, fig.rho, RHO_GLYCEROL, glycerolViscosity(fig.T)) * 100);
  const w = sig(turbulentTerminal(fig.r, fig.rho, RHO_WATER) * 100, 2);
  const description = `The ball sinks. In its frame liquid moves up. Glycerol: ${g} cm s⁻¹, smooth curves. Water: about ${w} cm s⁻¹, curling swirls behind the ball. Motion is schematic.`;
  const shift = -(t / LOOP) * DASH; // the dashes stream upwards: each line is drawn from the bottom
  // the still geometry is worked out once; each frame only moves the dashes, the wavering wake and the eddies
  const laminar = useMemo(() => OFFSETS.flatMap((o) => ([1, -1] as const).map((side) => stokesLine(CX.glycerol, o, side))), []);
  const wake = useMemo(() => OFFSETS.map((o) => turbulentShape(o)), []);
  const lines = (cx: number, turbulent: boolean) =>
    OFFSETS.flatMap((o, i) =>
      ([1, -1] as const).map((side, j) => {
        const d = turbulent ? wavering(wake[i], cx, o, side, t) : laminar[i * 2 + j];
        return (
          <Group key={`${o}${side}`}>
            <Path d={d} stroke={p.label} strokeWidth={stroke.thin} fill="none" opacity={0.85} />
            {!turbulent && <Path d={d} stroke={p.ink} strokeWidth={stroke.body} fill="none" strokeLinecap="round" strokeDasharray={`3 ${DASH - 3}`} strokeDashoffset={shift} />}
          </Group>
        );
      }),
    );
  return (
    <Group {...diagramLabel(Platform.OS, description)}>
      {/* the panels as tap targets, under the drawing: a picked panel gets its soft fill behind the lines */}
      {tap && <TapBoxes targets={flowTargets()} tap={tap} />}
      {stage(clock,
        PEN.lines,
        <Group>
          {lines(CX.glycerol, false)}
          {/* the axis: up to the ball's front, on from its back */}
          <Path d={`M${CX.glycerol},${BOTTOM} V${CY + A} M${CX.glycerol},${CY - A} V${TOP}`} stroke={p.label} strokeWidth={stroke.thin} opacity={0.85} />
          {lines(CX.water, true)}
          <Path d={`M${CX.water},${BOTTOM} V${CY + A}`} stroke={p.label} strokeWidth={stroke.thin} opacity={0.85} />
          {/* Arrows survive Pause and reduced motion. The incoming liquid rises in both panels. */}
          {FLOW_IDS.map(id => (
            <Path key={id} d={`M${CX[id] - 3},174 l3,-5 l3,5`} fill="none" stroke={p.ink} strokeWidth={2} strokeLinejoin="round" />
          ))}
          {[0, 1, 2, 3].map(i => {
            const e = eddyGeometry(i, t / LOOP);
            const d = eddy(CX.water + e.across * A, CY - e.behind * A, e.radius * A, e.angle, e.side);
            return <Path key={i} d={d} stroke={p.draw} strokeWidth={stroke.thin} opacity={e.opacity} fill="none" />;
          })}
        </Group>,
      )}

      {stage(clock,
        PEN.ball,
        <Group>
          {FLOW_IDS.map((id) => (
            <Circle key={id} cx={CX[id]} cy={CY} r={A} fill={soft.A.fill} stroke={soft.A.edge} strokeWidth={2} />
          ))}
          <Line x1={170} y1={20} x2={170} y2={214} stroke={p.paperLine} strokeWidth={stroke.thin} />
        </Group>,
      )}

      {stage(clock,
        PEN.labels,
        <Group>
          {FLOW_IDS.map(id => {
            const mark = tap?.marks?.[id];
            const x = CX[id] - 61;
            return (
              <Group key={id}>
                <MonoLabel x={CX[id]} y={31} text={id === 'glycerol' ? 'Glycerol' : 'Water'} color={p.ink} size={16} />
                <MonoLabel x={CX[id]} y={211} text={`${id === 'glycerol' ? g : '≈' + w} cm s⁻¹`} color={p.ink} size={16} />
                {mark === 'right'
                  ? <Path d={`M${x - 6},25 l4,4 l8,-9`} fill="none" stroke={p.ok} strokeWidth={2.5} />
                  : mark === 'wrong'
                    ? <Path d={`M${x - 5},20 l10,10 m-10,0 l10,-10`} stroke={p.bad} strokeWidth={2.5} />
                    : tap?.selected === id && <Circle cx={x} cy={25} r={5} fill={p.select} />}
              </Group>
            );
          })}
        </Group>,
      )}

    </Group>
  );
}
