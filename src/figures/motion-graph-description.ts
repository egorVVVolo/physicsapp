import type { GraphFig } from '../content/types.ts';
import { position, tripDuration } from '../physics/kinematics.ts';

const quantity = { s: 'Displacement', v: 'Velocity', a: 'Acceleration' } as const;
const unit = { s: 'metres', v: 'metres per second', a: 'metres per second squared' } as const;

function spoken(value: number) {
  const magnitude = Number(Math.abs(value).toFixed(6));
  return value < 0 && magnitude > 0 ? 'minus ' + magnitude : String(magnitude);
}

/** The visible graph only: axes and phase endpoints, not calculated areas or assessment outcomes. */
export function describeMotionGraph(fig: GraphFig): string {
  const units = unit[fig.y];
  const description = [`${quantity[fig.y]} in ${units} against time in seconds.`];
  if (fig.y !== 's') description.push('Each segment is straight.');
  for (const [index, line] of fig.lines.entries()) {
    if (line.id || fig.lines.length > 1) description.push(`Line ${line.id || index + 1}.`);
    const limit = Math.min(line.until ?? fig.tMax, tripDuration(line.trip));
    let time = 0;
    let distance = 0;
    let velocity = line.trip.u;
    for (const phase of line.trip.phases) {
      if (time >= limit) break;
      velocity = phase.v ?? velocity;
      const elapsed = Math.min(phase.dt, limit - time);
      const nextDistance = position(elapsed, { s0: distance, u: velocity, a: phase.a });
      const nextVelocity = velocity + phase.a * elapsed;
      if (elapsed > 1e-9) {
        const first = fig.y === 's' ? distance : fig.y === 'v' ? velocity : phase.a;
        const last = fig.y === 's' ? nextDistance : fig.y === 'v' ? nextVelocity : phase.a;
        const shape = fig.y === 's' ? (phase.a === 0 ? ' Straight segment.' : ' Curved segment.') : '';
        description.push(`From ${spoken(time)} to ${spoken(time + elapsed)} seconds: ${spoken(first)} to ${spoken(last)} ${units}.${shape}`);
      }
      distance = nextDistance;
      velocity = nextVelocity;
      time += elapsed;
    }
  }
  return description.join(' ');
}
