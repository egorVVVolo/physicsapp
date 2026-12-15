import type { Fig } from '../../content/types.ts';

const title = (s: string) => s[0] + s.slice(1).toLowerCase();
const signed = (x: number, decimals = 0) =>
  (x < 0 ? '−' : x > 0 ? '+' : '') + Math.abs(x).toFixed(decimals);

// Physical +y points upwards. The diagram's +y points down the screen.
function aboveHorizontal(length: number, degrees: number) {
  const radians = degrees * Math.PI / 180;
  return { dx: degrees === 90 ? 0 : length * Math.cos(radians), dy: -length * Math.sin(radians) };
}

/** Inputs at prediction time, never the answer layer of the full experiment.
 * Used for the diagram, its accessible description and the large-type alternative. */
export function mechanicsSetup(fig: Fig) {
  switch (fig.kind) {
    case 'wall': {
      const m = fig.m.toFixed(2), u = fig.u.toFixed(1), back = fig.back.toFixed(1);
      return {
        lesson: 'momentum', m, u, back, incoming: fig.u, outgoing: -fig.back,
        summary: `Both trolleys have mass ${m} kg and approach the wall to the right at ${u} m/s. A rebounds left at ${back} m/s. B stops.`,
        rows: [
          { label: 'Both in', value: `${m} kg at +${u} m/s` },
          { label: 'A after', value: `−${back} m/s` },
          { label: 'B after', value: '0 m/s' },
        ],
      } as const;
    }
    case 'collide': {
      // Never forward body.v: it already contains the result after the putty sticks.
      const bodies = fig.bodies.map(({ id, m, u }) => ({ id, m: m.toFixed(2), u, speed: signed(u, 1) + ' m/s' }));
      return {
        lesson: 'collisions', bodies,
        summary: 'Right is positive. ' + bodies.map(b =>
          `${b.id}: ${b.m} kg moving ${b.u > 0 ? 'right' : 'left'} at ${Math.abs(b.u).toFixed(1)} m/s.`
        ).join(' '),
        rows: bodies.map(b => ({ label: b.id, value: `${b.m} kg · ${b.speed}` })),
      } as const;
    }
    case 'spanner': {
      const pulls = fig.pulls.map(pull => ({ ...pull, name: title(pull.who), radius: Math.round(100 * pull.r) + ' cm' }));
      return {
        lesson: 'moments', pulls, length: fig.length,
        summary: pulls.map(p => `${p.name}: ${fig.F} N at ${p.angle} degrees to the handle, ${p.radius} from the nut.`).join(' '),
        rows: pulls.map(p => ({ label: p.name, value: `${p.radius} · ${p.angle}°` })),
      } as const;
    }
    case 'broom': {
      // The two hidden numbers are moment arms to the centres of gravity, NOT piece lengths.
      const total = fig.total.toFixed(1) + ' N';
      return {
        lesson: 'balance', total,
        summary: `A level ${total} broom balances at the cut. The long handle is on the left, the short piece with the brush on the right.`,
        rows: [{ label: 'Left', value: 'Long handle' }, { label: 'Right', value: 'Short brush end' }],
      } as const;
    }
    case 'platform': {
      const lanes = fig.lanes.map(({ name, angle, F, how }) => ({
        name: title(name), angle, wheels: how === 'pull', force: F.toFixed(0) + ' N', ...aboveHorizontal(F, angle),
      }));
      return {
        lesson: 'work', lanes, travel: fig.dist + ' m',
        summary: `Both cases move ${fig.dist} m to the right. ` + lanes.map(l =>
          `${l.name}: ${l.force} at ${l.angle} degrees above the horizontal.`
        ).join(' '),
        rows: [{ label: 'Travel', value: fig.dist + ' m right' }, ...lanes.map(l => ({ label: l.name, value: `${l.force} at ${l.angle}°` }))],
      } as const;
    }
    case 'kinetic': {
      const step = fig.v / 2;
      return {
        lesson: 'ke-gpe', mass: fig.m + ' kg', speeds: [0, step, fig.v], step,
        summary: `One ${fig.m} kg car on level ground. First from rest to ${step} m/s, then to ${fig.v} m/s.`,
        rows: [{ label: 'Level road', value: `${fig.m} kg` }, { label: 'Speed', value: `0 → ${step} → ${fig.v} m/s` }],
      } as const;
    }
    case 'cliff': {
      const stones = fig.stones.map(({ id, angle }) => ({ id, direction: signed(angle) + '°', ...aboveHorizontal(fig.u, angle) }));
      const directions = stones.map(s => s.id + ' ' + s.direction);
      return {
        lesson: 'conservation', stones, height: fig.h + ' m', speed: fig.u + ' m/s',
        summary: `All stones leave the same point ${fig.h} m above the water at ${fig.u} m/s. Angles to the horizontal: ${directions.join(', ')}.`,
        rows: [
          { label: 'All', value: `${fig.h} m, ${fig.u} m/s` },
          { label: '', value: directions.map(s => s.replace(' ', '\u00a0')).join('   ') },
        ],
      } as const;
    }
    case 'ride': {
      const drag = (fig.k * fig.v ** 2).toFixed(1) + ' N';
      const speeds = [fig.v.toFixed(1) + ' m/s', 2 * fig.v + ' m/s'];
      return {
        lesson: 'power', speeds, drag,
        summary: `Level ground, still air. At a steady ${speeds[0]}, drag is ${drag} to the left. Compare with a steady ${speeds[1]}.`,
        rows: [{ label: speeds[0], value: drag + ' drag' }, { label: speeds[1], value: '? N drag' }],
      } as const;
    }
    default: return null;
  }
}
