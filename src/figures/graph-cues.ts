import { levelIdOf } from '../content/course.ts';
import type { Fig, GraphFig, GraphPickScreen } from '../content/types.ts';
import { connectedAcceleration } from '../physics/dynamics.ts';
import { fallVtCurve } from '../physics/drag.ts';
import { tripDuration, tripVelocity } from '../physics/kinematics.ts';

export type GraphCue = { x: number; y: number }[][];

/**
 * A small recognition cue on the selector, not another set of axes to read.
 * Preserve the scale of the full plot, including unused space and retraced
 * paths. The selected candidate is still shown at full size with units.
 */
export function cueFor(key: string | undefined, fig: Fig): GraphCue | undefined {
  if (!key || levelIdOf(key.split('/')[0]) === 'motion') return;
  if (fig.kind === 'plot') {
    return [fig.points.map(({ x, y }) => ({ x: x / fig.x.max, y: y / fig.y.max }))];
  }
  if (fig.kind === 'fallVt') {
    const max = Math.ceil(Math.max(fig.vt, fig.chute.vt) * 1.15 / 10) * 10;
    return [fallVtCurve(fig.curve, fig.vt, fig.chute, fig.tEnd).map(({ t, v }) => ({ x: t / fig.tEnd, y: v / max }))];
  }
  if (fig.kind === 'graph' && fig.y === 'v') {
    const min = fig.yMin ?? 0;
    const point = (t: number, v: number) => ({ x: t / fig.tMax, y: (v - min) / (fig.yMax - min) });
    return fig.lines.map(({ trip, until }) => {
      const end = Math.min(until ?? fig.tMax, tripDuration(trip));
      const points = [point(0, tripVelocity(0, trip))];
      let t = 0;
      for (const phase of trip.phases) {
        if (t >= end) break;
        // A reset velocity at a phase boundary makes a vertical segment.
        if (phase.v !== undefined && t > 0) points.push(point(t, phase.v));
        t = Math.min(t + phase.dt, end);
        points.push(point(t, tripVelocity(t, trip)));
      }
      return points;
    });
  }
}

/** Mark the same event on every trace, including the distractors. Never amend the saved question. */
export function readingGraph(key: string | undefined, screen: GraphPickScreen, { id, fig }: GraphPickScreen['graphs'][number]): Fig {
  if (fig.kind !== 'graph') return fig;
  const chart: GraphFig = { ...fig, timeTitleAtOrigin: true };
  if (key === 'collisions/stick-graph') {
    const [before, contact] = fig.lines[0].trip.phases;
    const from = before.dt, to = from + contact.dt;
    return { ...chart, header: `Graph ${id} · contact ${from}–${+to.toFixed(3)} s`, timeGuide: { from, to } };
  }
  if (key === 'f-ma/lab-graph' && screen.scene?.kind === 'pulley') {
    const { trolley, hanging, drop } = screen.scene;
    const from = Math.sqrt(2 * drop / connectedAcceleration(trolley, hanging));
    return { ...chart, header: `Graph ${id} · mass lands at ${from.toFixed(2)} s`, timeGuide: { from } };
  }
  if (key === 'f-ma/book-graph') return { ...chart, header: `Graph ${id} · book on a rough table` };
  return fig;
}
