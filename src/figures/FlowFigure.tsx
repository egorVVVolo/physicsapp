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
import { levelColors, stroke } from '@/theme/tokens';
import { diagramLabel, eddyGeometry } from './fluids-layout';
import { STILL, type DrawClock } from './anim';
import { Bead, LabLabel, useFluidClip, type Clip } from './FluidMaterials';
import type { TapProps, TapTarget } from './Sheet';
import { stage, TapBoxes } from './kit';

export const FLOW_VB = { w: 340, h: 234 };

const PEN = { lines: [0, 0.6], ball: [0.3, 0.7], labels: [0.7, 0.98] } as const;
const A = 22; // the ball's radius in the drawing
const CY = 142; // the ball's centre
const TOP = 48;
const BOTTOM = 199;
const CX = { glycerol: 88, water: 252 } as const;
const OFFSETS = [0.42, 0.92, 1.67, 2.43]; // far upstream, in ball radii
const DASH = 28; // the dashes' period
const LOOP = 2.4; // s

export const flowParams = (fig: FlowFig): string => `${sig(fig.r * 2000, 2)} mm ball’s view · sketch`;

export function flowTargets(): TapTarget[] {
  // Describe the same visual evidence for each target without classifying the flow.
  const names = {
    glycerol: 'The ball in glycerol: smooth lines bend upwards around the ball',
    water: 'The ball in water: water flows upwards with curling swirls behind the ball',
  };
  return FLOW_IDS.map((id) => ({ id, x: CX[id] - 80, y: 8, w: 160, h: 226, label: names[id] }));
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
    // Bend neighbouring ribbons together: no spurious intersections in the wake.
    const w = along > 0 ? Math.sin(along * 1.7 - (2 * Math.PI * t) / LOOP + (side > 0 ? 0 : 1.6))
      * Math.min(0.4, along * 0.11) / Math.max(1, offset) : 0;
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

type Props = Clip & { fig: FlowFig; tap?: TapProps; clock?: DrawClock };

export function FlowFigure({ fig, playing, still, setEnded, tap, clock = STILL }: Props) {
  const { palette: p, level } = useTheme();
  const c = level(levelColors.fluids);
  const t = useFluidClip({ playing: playing && !clock.on, still, setEnded }, 'wake', 1.75 * LOOP);
  const g = sig(stokesTerminal(fig.r, fig.rho, RHO_GLYCEROL, glycerolViscosity(fig.T)) * 100);
  const w = sig(turbulentTerminal(fig.r, fig.rho, RHO_WATER) * 100, 2);
  const description = `The ball sinks. In its frame liquid moves up. Glycerol: ${g} cm s⁻¹, smooth curves. Water: about ${w} cm s⁻¹, curling swirls behind the ball. Motion is schematic.`;
  const shift = -(t / LOOP) * DASH * 2; // the dashes stream upwards: each line is drawn from the bottom
  // the still geometry is worked out once; each frame only moves the dashes, the wavering wake and the eddies
  const laminar = useMemo(() => OFFSETS.flatMap((o) => ([1, -1] as const).map((side) => stokesLine(CX.glycerol, o, side))), []);
  const wake = useMemo(() => OFFSETS.map((o) => turbulentShape(o)), []);
  const lines = (cx: number, turbulent: boolean) =>
    OFFSETS.flatMap((o, i) =>
      ([1, -1] as const).map((side, j) => {
        const d = turbulent ? wavering(wake[i], cx, o, side, t) : laminar[i * 2 + j];
        return (
          <Group key={`${o}${side}`}>
            <Path d={d} stroke={c.face} strokeWidth={6} fill="none" opacity={0.14} />
            <Path d={d} stroke={c.text} strokeWidth={2} fill="none" opacity={0.8} />
            <Path d={d} stroke={c.text} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeDasharray={`5 ${DASH - 5}`} strokeDashoffset={shift} />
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
          {lines(CX.water, true)}
          {/* Arrows survive Pause and reduced motion. The incoming liquid rises in both panels. */}
          {FLOW_IDS.map(id => (
            <Path key={id} d={`M${CX[id]},195 v-25 m-7,8 l7,-8 l7,8`} fill="none" stroke={p.ink} strokeWidth={4} strokeLinejoin="round" />
          ))}
          {[0, 1, 2, 3].map(i => {
            const e = eddyGeometry(i, t / LOOP);
            const y = CY - e.behind * A;
            const d = eddy(CX.water + e.across * A, y, e.radius * A, e.angle, e.side);
            const fade = Math.max(0, Math.min(1, (y - TOP - 5) / 18));
            return <Path key={i} d={d} stroke={c.text} strokeWidth={2.6} opacity={e.opacity * fade} fill="none" />;
          })}
        </Group>,
      )}

      {stage(clock,
        PEN.ball,
        <Group>
          {FLOW_IDS.map((id) => (
            <Bead key={id} x={CX[id]} y={CY} r={A} />
          ))}
          <Line x1={170} y1={18} x2={170} y2={219} stroke={p.paperLine} strokeWidth={stroke.thin} />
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
                <LabLabel x={CX[id]} y={31} strong text={id === 'glycerol' ? 'Glycerol' : 'Water'} color={p.ink} size={21} />
                <LabLabel x={CX[id]} y={224} strong text={`${id === 'glycerol' ? g : '≈' + w} cm/s`} color={c.text} size={26} />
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
