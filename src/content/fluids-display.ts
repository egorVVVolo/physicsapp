// Practice checkpoints fingerprint every character of the authored screen. Apply this
// copy only for display, before salting Practice IDs. Never store a projected question.
import { density, RHO_WATER } from '../physics/fluids.ts';
import { fixed, sci, sig } from '../physics/format.ts';
import { G } from '../physics/kinematics.ts';
import { glycerolViscosity, RHO_GLYCEROL, RHO_STEEL, stokesFall } from '../physics/viscosity.ts';
import { ANSWERS as D, BALLOON, BLOCK, ICE } from './density-and-upthrust.ts';
import type { ExamPart, GraphPickScreen, Screen } from './types.ts';
import { keepUnits, keepUnitsIn } from './units.ts';
import { ANSWERS as V, BALLS, CASTOR, EXAM, LAB, START, TEMP } from './viscous-drag.ts';

// Must also be visible while filling boxes: the problem can be on a different phone page.
export const FLUIDS_LAB_FILL_CUE = 'Use r in m and v in m s⁻¹.';

type CheckedChoice = { status: 'retry' | 'right' } | { status: 'revealed'; label: string };

/** One line beside a checked diagram on a short phone. The original Why
 * stays intact. A retry never receives the answer label or a solved lead. */
export function shortFluidsChoice(key: string | undefined, check: CheckedChoice): string | undefined {
  if (check.status === 'retry') {
    return key === 'viscosity/flowTap' ? 'Which flow has smooth layers?' : undefined;
  }
  if (key === 'viscosity/hook-again') return 'Stokes: twice r, four times v.';
  if (key === 'viscosity/flowTap') return 'Glycerol: smooth layers here.';
  if (check.status === 'revealed') {
    if (key === 'viscosity/bubble') return `At steady speed: ${check.label}.`;
    if (key === 'density-upthrust/volume' || key === 'density-upthrust/river' || key === 'viscosity/heavier') {
      return `Answer: ${check.label}`;
    }
    return;
  }
  if (key === 'density-upthrust/volume') return 'Volume = mass ÷ density.';
  if (key === 'viscosity/bubble') return 'Rising bubble: drag acts down.';
}

type Labels = Record<string, { label?: string; hint?: string }>;
type Steps = Record<string, { text: string }>;
type PartCopy = { text?: string; why: string; steps?: Steps };
type Copy =
  | { kind: 'examCard'; parts: Record<string, PartCopy> }
  | ({ prompt?: string; why?: string } & (
    | { kind: 'choice' | 'tapFig'; options?: Labels }
    | { kind: 'build'; chips?: Record<string, { hint: string }> }
    | { kind: 'graphPick'; graphs: Record<string, { hint: string }> }
    | { kind: 'order'; hint: string; steps: Steps }
    | { kind: 'sort'; items?: Labels }
  ));

const cm3 = (volume: number) => `${sig(volume * 1e6)} cm³`;
const pod = { grams: 150, outerCm3: 250 };
const podDensity = density(pod.grams / 1000, pod.outerCm3 / 1e6);
// 4τ is a convenient reference between plotted samples, not the time of a plateau.
const nearLimitMs = Number(sig(4 * V.start.tau * 1000, 2));
const earlyMs = 0.05; // the start of the flat segment of graph C
function percentAt(ms: number) {
  const { v, vt } = stokesFall(ms / 1000, BALLS.small, RHO_STEEL, RHO_GLYCEROL, glycerolViscosity(TEMP));
  return Math.round(100 * v / vt);
}

const copy: Record<string, Copy> = keepUnitsIn({
  'density-upthrust/volume': {
    kind: 'choice',
    options: {
      times: { hint: 'Mass × density: what units?' },
      upside: { hint: 'Density ÷ mass: what units?' },
      gcm3: { hint: 'Are kg and g mixed here?' },
    },
    why: `Divide mass by density to get volume. V = ${BLOCK.m} ÷ ${BLOCK.rho} = ${sci(D.volume.right)} m³ = ${cm3(D.volume.right)}. Only when fully submerged does the block displace its whole volume of water.`,
  },
  'density-upthrust/weigh': {
    kind: 'build',
    prompt: `A ${sig(D.weigh.weight)} N block hangs still, fully submerged in water and clear of the floor. Find upthrust U. Ignore air buoyancy.`,
    why: `The ${cm3(D.volume.right)} of displaced water has mass ${sig(D.weigh.mass)} kg, so U = ${sig(D.weigh.right)} N. The meter reads tension, not weight: T = W − U ≈ ${sig(D.weigh.reading)} N. The block still weighs ${sig(D.weigh.weight)} N.`,
  },
  'density-upthrust/float-sink': {
    kind: 'sort',
    prompt: `Which solid blocks float in water of density ${RHO_WATER} kg m⁻³?`,
    why: `Compare the block’s mean density with water’s. Less dense blocks rise; denser ones sink. At equal density a submerged block can stay suspended. A sealed ${pod.grams} g pod of outer volume ${pod.outerCm3} cm³ averages ${sig(podDensity / 1000, 2)} g cm⁻³ = ${sig(podDensity)} kg m⁻³, so it floats.`,
  },
  'density-upthrust/pushed': {
    kind: 'order',
    prompt: `A floating boat takes on a ${BLOCK.m} kg steel block. Why does it displace extra water once it settles?`,
    steps: {
      floats: { text: 'Before loading, upthrust balances the empty boat’s weight.' },
      adds: { text: `The load adds ${sig(D.pushed.more)} N, so the final upthrust must increase by that much.` },
      water: { text: `That extra upthrust is the weight of ${BLOCK.m} kg of water.` },
      volume: { text: `This water occupies ${cm3(D.pushed.right)}, more than the block’s own ${cm3(D.volume.right)}.` },
    },
    hint: 'Start with the empty boat. Which extra force must the water supply?',
    why: `The boat’s own weight cancels in the comparison. The extra water must weigh as much as the load. Extra volume = ${BLOCK.m} ÷ ${RHO_WATER} = ${sci(D.pushed.right)} m³ = ${cm3(D.pushed.right)}.`,
  },
  'density-upthrust/balloon': {
    kind: 'build',
    why: `The balloon displaces air, not helium. U = ${fixed(BALLOON.air, 2)} × ${BALLOON.V} × ${G} ≈ ${sig(D.balloon.right)} N. That is not the net lift: the balloon and helium also have weight.`,
  },
  'density-upthrust/forces': {
    kind: 'sort',
    prompt: 'In still water or air, compare upthrust U with weight W.',
    items: {
      cork: { label: 'A released cork speeding upwards in water', hint: 'The cork accelerates upwards despite the downward drag.' },
      boat: { label: 'A boat floating freely at rest', hint: 'There is no drag or support from the bed. What balances the weight?' },
      stone: { label: 'A free stone sinking faster and faster', hint: 'It accelerates downwards against both upthrust and drag.' },
      sub: { label: 'A submarine hovering with no vertical thrust', hint: 'It is at rest. What balances its weight without engine thrust?' },
      balloon: { label: 'A free helium balloon speeding upwards', hint: 'Both the balloon’s weight and air resistance act downwards.' },
      coin: { label: 'A coin resting on a submerged grid', hint: 'Water reaches both faces. The grid also pushes up on the coin.' },
    },
    why: 'Count all the vertical forces. The grid supports the coin: U + support = W. Drag opposes motion in still fluid. The rising cork needs U > W + drag to speed up. Even a steady fall needs W = U + drag.',
  },
  'density-upthrust/river': {
    kind: 'choice',
    prompt: 'A ship enters a river from the sea. The water is less dense. With the same light load, how does it sit once settled?',
    options: {
      same: { label: 'At the same depth' },
      right: { label: 'Lower in the water' },
      higher: { label: 'Higher in the water' },
      sinks: { label: 'It sinks completely' },
    },
    why: 'The floating ship still needs U = W. In U = ρVg, a lower density needs a larger submerged volume. The hull sits lower, but the upthrust is unchanged.',
  },
  'density-upthrust/ice': {
    kind: 'examCard',
    parts: {
      a: {
        text: 'the submerged volume of ice (shown in cm³).',
        why: `Floating ice displaces ${ICE.m} kg of sea water. Dividing kg by kg m⁻³ gives m³: ${ICE.m} ÷ ${ICE.sea} ≈ ${sci(D.ice.below)} m³. Multiply by 10⁶ to get ${cm3(D.ice.below)}.`,
      },
      b: {
        text: 'the percentage of the ice’s volume below the surface.',
        why: `Divide submerged volume by total volume. Both use the same mass, so it cancels. Convert the fraction to a percentage: (${ICE.rho} ÷ ${ICE.sea}) × 100% ≈ ${sig(D.ice.fraction * 100)}%.`,
      },
    },
  },

  'viscosity/heavier': {
    kind: 'choice',
    prompt: 'One solid steel ball has twice the diameter of another. How many times as heavy is it?',
    why: 'Double the radius and the volume grows by 2³ = 8. Both balls have the same density, so weight grows eightfold. Fully submerged in the same liquid, U also grows eightfold, and so does W − U.',
  },
  'viscosity/terminal': {
    kind: 'order',
    prompt: 'A steel ball starts from rest, fully submerged in still glycerol. How does it approach a steady speed?',
    steps: {
      grows: { text: 'As the ball speeds up, the upward drag grows.' },
      shrinks: { text: 'The resultant W − U − F shrinks. Acceleration falls, but speed still rises.' },
      steady: { text: 'At balance, W = U + F. The ball falls at terminal speed.' },
    },
    hint: 'Which forces act at release?',
    why: `As drag grows, acceleration drops. At terminal speed the ball has zero resultant force, not zero speed. Upthrust helps support it, so F = W − U ≈ ${sci(V.balance.F)} N.`,
  },
  'viscosity/vt-graph': {
    kind: 'graphPick',
    prompt: 'A small steel ball starts from rest in still glycerol. Which graph shows its speed just after release?',
    graphs: {
      B: { hint: 'A straight line means constant acceleration. What changes as drag grows?' },
      C: { hint: `Already flat after ${earlyMs}\u00a0ms? Compare that steep initial slope with the acceleration in free fall.` },
    },
    why: `As drag grows, the slope decreases. At ${nearLimitMs}\u00a0ms the ball is at about ${percentAt(nearLimitMs)}% of terminal speed. At ${START.tMax}\u00a0ms it’s at about ${percentAt(START.tMax)}%, still speeding up. C is too steep: even free fall gives only ${sig(G * earlyMs / 1000 * 100, 2)} cm s⁻¹ in ${earlyMs}\u00a0ms.`,
  },
  'viscosity/flow-sort': {
    kind: 'sort',
    prompt: 'Is the flow described here laminar or turbulent?',
    items: {
      waterfall: { label: 'Water churning at the foot of a waterfall', hint: 'The water mixes as the eddies change.' },
      smoke: { label: 'A smooth thread of smoke just above incense', hint: 'Look close to the stick, before the smoke starts to mix.' },
      boat: { label: 'The churning wake behind a fast boat', hint: 'The wake mixes water in shifting eddies.' },
      oil: { label: 'A slow, smooth ribbon of oil from a bottle' },
      lorry: { hint: 'The lorry leaves an irregular, changing wake.' },
    },
    why: 'Classify the motion, not the fluid. Smooth layers indicate laminar flow. Changing eddies mix the fluid in turbulent flow. The same smoke can show both at different heights.',
  },
  'viscosity/flowTap': {
    kind: 'tapFig',
    prompt: 'The same steel ball falls in glycerol and in water. Which sketch shows laminar flow?',
    options: { water: { hint: 'Look for smooth layers rather than a disturbed wake.' } },
    why: 'Here the glycerol flows smoothly round the ball. The water sketch shows a disturbed wake. Water can also flow in smooth layers under other conditions.',
  },
  'viscosity/lab': {
    kind: 'build',
    prompt: `A ball (radius ${fixed(BALLS.small * 1000, 1)} mm) sinks at steady speed in still glycerol: ${fixed(LAB.gap * 100, 1)} cm between bands in ${fixed(LAB.time, 2)} s. Find η. ${FLUIDS_LAB_FILL_CUE}`,
    chips: {
      diameter: { hint: 'That distance goes all the way across. Which length is r?' },
      weight: { hint: 'Weight is balanced by two upward forces. What acts alongside drag?' },
      cm: { hint: 'Same speed, different unit. The v box takes m s⁻¹.' },
      cmAsM: { hint: 'That relabels centimetres as metres. Convert the distance first.' },
    },
    why: `Use the ball’s centre at both bands. In SI, r = ${fixed(BALLS.small, 4)} m and v = ${fixed(LAB.gap, 3)} ÷ ${fixed(LAB.time, 2)} ≈ ${sig(V.lab.vLab)} m s⁻¹. That’s ${sig(V.lab.vLab * 100)} cm s⁻¹; ${sig(V.lab.vLab * 100)} m s⁻¹ is 100 times too fast. At balance F = W − U ≈ ${sci(V.lab.F)} N. So η = F ÷ (6πrv) ≈ ${sig(V.lab.right)} Pa s.`,
  },
  'viscosity/hook-again': {
    kind: 'choice',
    options: {
      same: { hint: 'How does W − U scale with r?' },
      twice: { hint: 'Twice r and v: how much drag?' },
      eight: { hint: 'In 6πηrv, does only v change?' },
    },
  },
  'viscosity/castor': {
    kind: 'build',
    prompt: `A steel ball of diameter ${fixed(CASTOR.r * 2000, 1)} mm falls steadily at ${fixed(CASTOR.v * 100, 1)} cm s⁻¹ in castor oil. Steel: ${RHO_STEEL} kg m⁻³. Oil: ${CASTOR.rho} kg m⁻³. Use Stokes’ law to find η.`,
    why: `r = d ÷ 2 = ${fixed(CASTOR.r, 4)} m and v = ${sig(CASTOR.v, 2)} m s⁻¹. Subtract the oil density to account for upthrust: Δρ = ${RHO_STEEL} − ${CASTOR.rho} = ${RHO_STEEL - CASTOR.rho} kg m⁻³. Then η = 2r²Δρg ÷ (9v) ≈ ${sig(V.castor.right)} Pa s.`,
  },
  'viscosity/stokes-sort': {
    kind: 'sort',
    prompt: 'When can you use Stokes’ law? Take the spheres to be smooth and rigid, far from walls.',
    items: {
      bead: { label: 'A 1 mm spherical bead creeping in treacle', hint: 'The viscous liquid moves slowly around a small sphere.' },
      cricket: { label: 'A cricket ball flying fast through air', hint: 'Air moving this rapidly around a large ball is not creeping flow.' },
      dust: { label: 'A tiny spherical dust grain settling slowly in oil', hint: 'The grain is spherical and tiny, and the oil flows very slowly around it.' },
      water: { label: 'A 2 cm steel ball sinking fast in water', hint: 'The speed and size are too great for creeping flow in water.' },
      oil: { label: 'A 2 mm ball creeping through glycerol', hint: 'Small and slow in a viscous liquid: creeping flow is a good approximation.' },
      diver: { label: 'A skydiver falling fast through air', hint: 'Neither a rigid sphere nor a case of creeping flow.' },
    },
    why: 'Stokes’ law needs a smooth, rigid sphere in creeping flow, away from walls. Smooth-looking flow alone is not enough. If the model fails, that need not mean turbulence.',
  },
  'viscosity/bubble': {
    kind: 'choice',
    prompt: 'A bubble rises steadily through still glycerol. Which balance links weight W, upthrust U and drag F?',
    why: 'The bubble rises, so drag acts downwards with its weight. At steady speed U = W + F. This balance does not assume the drag law for a rigid sphere.',
  },
  'viscosity/fall-method': {
    kind: 'examCard',
    parts: {
      a: {
        steps: {
          rest: { text: 'The ball starts from rest at the surface.' },
          speeds: { text: 'It speeds up, so drag increases.' },
          steady: { text: 'When upthrust and drag balance weight, the speed stays constant.' },
          marks: { text: 'Time this steady part lower down, clear of the bottom.' },
        },
        why: 'Near the surface the ball is still speeding up. One timing gives only an average. Time its centre over equal gaps, clear of the bottom. Similar times support steady speed but do not prove Stokes’ law applies.',
      },
      b: {
        text: 'the viscosity, assuming steady fall and Stokes’ law.',
        why: `v = ${fixed(EXAM.gap, 3)} ÷ ${fixed(EXAM.time, 2)} ≈ ${sig(V.exam.v)} m s⁻¹. Drag F = W − U = (ρ(steel) − ρ(glycerol)) × (4πr³ ÷ 3) × g ≈ ${sci(V.exam.F)} N. So η = F ÷ (6πrv) ≈ ${sig(V.exam.right)} Pa s.`,
      },
    },
  },
});

function rows<T extends { id: string }>(source: T[], edits?: Record<string, Partial<T>>): T[] {
  return edits ? source.map(row => edits[row.id] ? { ...row, ...edits[row.id] } : row) : source;
}

function examCopy(part: ExamPart, edit?: PartCopy): ExamPart {
  if (!edit) return part;
  const words = { text: edit.text ?? part.text, why: edit.why };
  return part.kind === 'order' ? { ...part, ...words, steps: rows(part.steps, edit.steps) } : { ...part, ...words };
}

// Describe measured axes and geometry only. There is no indication of which option scores.
function describePlot(graph: GraphPickScreen['graphs'][number]) {
  const fig = graph.fig;
  if (fig.kind !== 'plot') return graph;
  const end = fig.points.at(-1);
  const mid = fig.points.at(Math.floor(fig.points.length / 2));
  if (!mid || !end) return graph;
  const shape = mid.y === end.y
    ? `From zero it rises to ${sig(mid.y)} in ${mid.x}\u00a0ms, then stays flat to ${end.x}\u00a0ms.`
    : `From zero it rises ${mid.y * 2 === end.y ? 'in a straight line' : 'along a curve that gets less steep'}. At ${mid.x}\u00a0ms: ${sig(mid.y)}. At ${end.x}\u00a0ms: ${sig(end.y)}.`;
  const description = keepUnits(`Speed in cm s⁻¹ against time in ms. ${shape}`);
  return { ...graph, fig: { ...fig, description } };
}

/** For Learn, Review and Practice display only. Preserve the original bank and answer contract. */
export function fluidsDisplay<T extends Screen>(lessonId: string, screen: T): T {
  const edit = copy[lessonId + '/' + screen.id];
  if (!edit || edit.kind !== screen.kind) return screen;
  if (edit.kind === 'examCard') {
    if (screen.kind !== 'examCard') return screen;
    return { ...screen, parts: screen.parts.map(part => examCopy(part, edit.parts[part.id])) };
  }
  const visible = { ...screen };
  if (edit.prompt && 'prompt' in visible) visible.prompt = edit.prompt;
  if ('why' in visible && edit.why !== undefined) visible.why = edit.why;
  if ('options' in edit && (visible.kind === 'choice' || visible.kind === 'tapFig')) {
    visible.options = rows(visible.options, edit.options);
  }
  if (edit.kind === 'build' && visible.kind === 'build') visible.chips = rows(visible.chips, edit.chips);
  if (edit.kind === 'order' && visible.kind === 'order') {
    visible.steps = rows(visible.steps, edit.steps);
    visible.hint = edit.hint;
  }
  if (edit.kind === 'sort' && visible.kind === 'sort') visible.items = rows(visible.items, edit.items);
  if (edit.kind === 'graphPick' && visible.kind === 'graphPick') visible.graphs = rows(visible.graphs, edit.graphs).map(describePlot);
  return visible;
}
