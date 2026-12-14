import type { Fig, ParticleFig } from '../../content/types.ts';
import { normalInLift, scaleKg, weight } from '../../physics/dynamics.ts';
import { skydive } from '../../physics/drag.ts';
import { fixed } from '../../physics/format.ts';
import { crateForces, trolleyRun } from './rig.ts';

const studies: Record<NonNullable<ParticleFig['study']>, string> = {
  'sign-cables': 'An 84 N sign hangs from two symmetrical cables. From the central knot each cable runs 1.00 m diagonally to a fixing 0.60 m higher.',
  'mars-lift': 'A 3 kg rock on Mars weighs 11.1 N. Alongside, a cable pulls upwards with 22.5 N on the 5 kg box and rock together.',
  'lift-log': 'The 50 kg passenger moves down at 3.0 metres per second. The upward contact force is 565.5 newtons.',
  'drag-load': 'A 2 kg parcel under a canopy with drag constant k falls at 8 metres per second. A 9 kg parcel has drag constant 2k.',
  lamp: 'A lamp hangs from a cable. A book rests on a table.',
  box: 'A box rests on the horizontal tabletop.',
  book: 'The book slides right on the desk after contact ends.',
  glide: 'The puck moves right over horizontal ice, clear of the stick.',
  tuck: 'At 15 seconds the diver draws her arms and legs close to her body.',
  shuttle: 'A 5 gram shuttlecock is moving down at 3 metres per second. Drag acts upwards with 0.020 N.',
  fan: 'A 0.50 kg fan platform in flight. Thrust of 8.0 newtons upwards. Weight downwards.',
  drop: 'A ball at the top of a tower has downward speed above terminal speed.',
};

/** Read the same givens as the drawing. A missing or dashed arrow never
 * becomes a numerical answer through the alternative representation. */
export function describeForces(fig: Fig): string | undefined {
  switch (fig.kind) {
    case 'particle': {
      if (fig.study) return studies[fig.study];
      const directions: Record<number, string> = { 0: 'right', 90: 'up', 180: 'left', 270: 'down' };
      return `${fig.header}. ${fig.forces.map(f => `${f.text} ${directions[f.angle] ?? f.angle + ' degrees'}`).join(', ')}.`;
    }
    case 'crate': {
      const by = fig.by === 'none' ? 'Rope released; the crate slides right and slows.'
        : fig.by === 'pole' ? `${fig.force} N pole push ${fig.angle} degrees below horizontal.`
          : `${fig.force} N rope pull ${fig.angle} degrees above horizontal.`;
      const model = crateForces(fig);
      const directions = { W: 'down', N: 'up', F: 'left', T: fig.by === 'pole' ? 'along the pole' : 'along the rope' };
      const arrows = fig.fbdAfterCheck ? [] : fig.forces.map(k => {
        const value = fig.ask?.some(q => q.force === k) ? ' unknown' : fig.values ? ` ${fixed(model[k], 0)} N` : '';
        return `${k}${value} ${directions[k]}`;
      });
      return [`${fig.m} kg crate on a level floor.`, by, arrows.join(', '),
        fig.split && 'Horizontal part T cos theta, vertical part T sin theta.',
        fig.accel === 'shown' && `Acceleration ${fixed(model.a, 2)} metres per second squared.`].filter(Boolean).join(' ');
    }
    case 'ladder': return [
      `A ${fig.angle} degree ladder leans right on a smooth wall. Rough ground under its foot.`,
      fig.forces.includes('W') && `Weight ${fig.values ? fixed(weight(fig.m), 2) + ' N ' : ''}down at the midpoint.`,
      fig.forces.includes('S') && 'The wall pushes left at the top.',
      fig.forces.includes('N') && 'Normal up at the foot.',
      fig.forces.includes('F') && (fig.askF ? 'Friction unknown.' : 'Friction to the right.'),
    ].filter(Boolean).join(' ');
    case 'pulley': {
      const run = trolleyRun(fig);
      return [
        `A ${fig.trolley} kg trolley on a smooth bench is connected by a light string over a pulley to a ${fig.hanging} kg hanger, ${fig.drop} m above the floor.`,
        fig.forces && 'Tension right on the trolley, up on the hanger. Weight down on the hanger.',
        fig.accel === 'shown' && `Acceleration ${fixed(run.a, 2)} metres per second squared.`,
        fig.play === true && 'Marks every tenth of a second spread farther apart as the hanger falls.',
        fig.at === 'landed' && 'After landing the marks are equally spaced.',
      ].filter(Boolean).join(' ');
    }
    case 'scales': return `As the platform compresses the springs, the support force rises to ${fixed(weight(fig.m), 1)} N. The display settles at ${fig.m} kg.`;
    case 'pairs': return 'Left: N upwards on Bo, P downwards on the scales. Right: W downwards on Bo, E upwards on Earth.';
    case 'liftPair': return `At rest the scales show ${fig.m} kg. Starting upwards, the longer support arrow corresponds to ${fixed(scaleKg(normalInLift(fig.m, fig.a)), 1)} kg.`;
    case 'lift': {
      const N = normalInLift(fig.m, fig.a);
      if (fig.comparisonSpeed !== undefined) {
        return `Two ${fig.m} kilogram riders. One lift is moving up and the other down at ${fig.comparisonSpeed} metres per second. Both have the same acceleration; both displays show ${fixed(scaleKg(N), 1)} kilograms.`;
      }
      return [
        `${fig.m} kg rider on scales in a lift${fig.motion ? ', ' + fig.motion.text : ''}.`,
        fig.forces.includes('W') && `Weight ${fig.values ? fixed(weight(fig.m), 1) + ' N ' : ''}down.`,
        fig.forces.includes('N') && (fig.unknownN ? 'Unknown normal force up.' : `Normal force ${fig.values ? fixed(N, 1) + ' N ' : ''}up.`),
        fig.reading === 'shown' && `Display ${fixed(scaleKg(N), 1)} kg.`,
      ].filter(Boolean).join(' ');
    }
    case 'fall': {
      const at = fig.at === 'end' ? fig.tEnd : fig.at ?? 0;
      if ('cases' in fig.body) {
        const pair = fig.body.cases.length > 1;
        if (pair) return `One case falls at ${fig.vt} m/s. Four nested together have the same shape. ${fig.speeds === 'shown' ? `Their speed settles at ${fig.vt * Math.sqrt(fig.body.cases[1])} m/s.` : 'Their speed is unknown.'}`;
        return at === 0 ? 'One paper case at rest. Only weight points down.' : 'A paper case falls in still air. The upward drag arrow grows to match the downward weight arrow.';
      }
      const { chute, m } = fig.body.skydiver;
      const point = skydive(at, { vt1: fig.vt, vt2: chute?.vt ?? fig.vt, open: chute?.open ?? Infinity, inflate: chute?.inflate ?? 1 });
      return [
        `${m} kg diver at ${fixed(at, 1)} seconds.`,
        chute && at >= chute.open && (at < chute.open + chute.inflate ? 'Canopy partially open.' : 'Canopy open.'),
        fig.forces && 'Weight acts downwards.',
        fig.forces && !fig.askD && (at === 0 ? 'No drag arrow.' : `Upward drag is about ${fixed(point.dOverW, 2)} times the weight.`),
        fig.speeds === 'shown' && `Speed ${fixed(point.v, 1)} metres per second.`,
        fig.graph && at > 0 && (chute && at > chute.open ? 'Downward velocity rises, drops steeply then levels off above zero.' : 'Downward velocity rises with decreasing slope.'),
      ].filter(Boolean).join(' ');
    }
    case 'fallVt': {
      const first = fig.curve === 'straight' ? 'Straight rise, then abruptly flat' : 'The curve rises and flattens';
      const last = fig.curve === 'stop' ? 'a straight fall to zero' : fig.curve === 'flat' ? 'a horizontal line'
        : fig.chute.vt < fig.vt ? 'a steep drop that levels out above zero' : 'a further rise that levels out higher';
      return `Velocity against time. ${first}. After ${fig.chute.open} seconds, ${last}.`;
    }
  }
}
