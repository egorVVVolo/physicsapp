// Practice fingerprints the entire authored screen, including punctuation. Amend only the
// wording that is shown, never the objects used to restore a queue, grade or record a pick.
import type { ExamPart, GraphPickScreen, Screen } from './types.ts';
import { keepUnits, keepUnitsIn } from './units.ts';

type Hints = Record<string, { hint: string }>;
type Steps = Record<string, { text: string }>;
type PartCopy = { text?: string; why: string; chips?: Hints; steps?: Steps };
type Copy =
  | { kind: 'examCard'; context?: string; parts: Record<string, PartCopy> }
  | ({ prompt?: string; why?: string } & (
    | { kind: 'choice'; options?: Hints }
    | { kind: 'build'; choose?: string; chips?: Hints }
    | { kind: 'graphPick'; graphs?: Hints }
    | { kind: 'order'; hint: string; steps: Steps }
    | { kind: 'sort'; items: Record<string, { label?: string; hint?: string }> }
    | { kind: 'spotError'; lines: Record<string, { text: string; hint?: string; fix?: string }> }
  ));

const copy: Record<string, Copy> = keepUnitsIn({
  'work/mover': {
    kind: 'choice',
    prompt: 'For a constant push along the motion, work = force × distance. The push balances 150 N of friction over 6.0 m. Find its work.',
    options: {
      zero: { hint: 'The net work is zero. What does the push alone do as the box moves forwards?' },
      divided: { hint: 'The push acts through every metre. Multiply by the distance rather than dividing by it.' },
    },
    why: 'The push does 150 × 6.0 = 900 J of work. Friction does −900 J. The net work is zero, so the speed stays constant.',
  },
  'work/which': {
    kind: 'sort',
    prompt: 'Which forces do work, positive or negative?',
    items: {
      tray: { label: 'Upward support on a tray carried at fixed height' },
      cable: { label: 'An upward cable pull on a rising load' },
      floor: { label: 'Upward support on a box sliding horizontally' },
    },
    why: 'The cable does positive work, friction does negative work. A force does none if its point of application is stationary or moves at right angles to it.',
  },
  'work/hook-again': {
    kind: 'build',
    prompt: 'Omar pulls a case 30 m along the level floor with a steady 40 N at 60° above horizontal. Find his work.',
    why: 'The forward component is 40 × cos 60° = 20 N. Over 30 m it does 600 J of work. A purely upward support would do none.',
  },
  'work/mower': {
    kind: 'build',
    prompt: 'Pia pushes a mower 25 m across level grass with a steady 60 N at 40° below horizontal. Find the work done by her push.',
    why: 'Only the horizontal component contributes. Its work is 60 × 25 × cos 40° ≈ 1150 J.',
  },
  'work/work-sort': {
    kind: 'sort',
    items: {
      brake: { label: 'A brake pad rubbing a turning wheel rim', hint: 'The pad opposes the motion of the rim at the contact point. Its work on the rim is negative.' },
      ice: { label: 'Upward support on a skater gliding on level ice' },
      rope: { label: 'A rope pulling a moving sledge forwards' },
    },
    why: 'Gravity and the rope help the motion. The brake pad opposes it. All three do work, unlike the support on the skater or the stationary bar.',
  },
  'work/stairs': {
    kind: 'examCard',
    parts: {
      a: {
        why: 'The weight is 55 × 9.81 = 539.55 N. Raising it by 3.6 m takes 539.55 × 3.6 ≈ 1940 J of work against gravity.',
        chips: { weightKg: { hint: '540 is the rounded value of her weight in newtons, not her mass in kilograms.' } },
      },
      b: {
        steps: {
          down: { text: 'Choose down as positive: weight acts that way.' },
          along: { text: 'The rise contributes −3.6 m along that axis.' },
          across: { text: 'The 4.8 m across adds zero to that component.' },
          same: { text: 'Work: −mg × 3.6 m by gravity, +mg × 3.6 m against it.' },
        },
        why: 'Weight points down. Only the vertical rise opposes it, so any route up 3.6 m takes the same work against gravity.',
      },
    },
  },

  'ke-gpe/ke10': {
    kind: 'choice',
    options: { momentum: { hint: 'Multiplying m by v gives momentum in kg m s⁻¹, not energy. Kinetic energy depends on v².' } },
  },
  'ke-gpe/why-square': {
    kind: 'order',
    prompt: 'A constant net force F accelerates a mass m from rest. Why does the work to reach speed v grow with v²?',
    steps: {
      work: { text: 'Along the push the net work is W = FΔs.' },
      newton: { text: 'Putting F = ma into this gives W = maΔs.' },
      suvat: { text: 'From rest, aΔs in this expression equals v² ÷ 2.' },
      sub: { text: 'Replacing that product leaves W = ½mv².' },
    },
    hint: 'Which product in the work expression can you replace using v² = 2aΔs?',
    why: 'A constant net force gives constant acceleration. From rest, v² = 2aΔs. Replace aΔs in W = maΔs to get ½mv².',
  },
  'ke-gpe/ek-graph': {
    kind: 'graphPick',
    prompt: 'Which graph shows kinetic energy against speed for a 1200 kg car?',
    why: 'The curve steepens: doubling speed quadruples Ek = ½mv². At 10 m s⁻¹ the car has 60 kJ; at 20 m s⁻¹ it has 240 kJ.',
  },
  'ke-gpe/car-park': {
    kind: 'build',
    prompt: 'A 1200 kg car follows 120 m of ramps to a floor 9.0 m higher. How much gravitational potential energy does it gain?',
    why: 'Gravity acts vertically. Use the rise, not the ramp length: ΔEp = 1200 × 9.81 × 9.0 = 105948 J ≈ 106 kJ.',
  },
  'ke-gpe/van': {
    kind: 'choice',
    prompt: 'A 1200 kg car and a 2400 kg van each travel at 20 m s⁻¹. What rise would give the van a GPE gain equal to its kinetic energy?',
    why: 'Twice the mass doubles both the kinetic energy and the weight. From mgh = ½mv², the mass cancels: h = 20² ÷ (2 × 9.81) ≈ 20.4 m for either vehicle.',
  },
  'ke-gpe/hook-again': {
    kind: 'build',
    prompt: 'On level ground a 1200 kg car goes from 10 to 20 m s⁻¹. Ignore resistance and wheel rotation. Find the motor’s work.',
    choose: 'Which equation accounts for the energy the car already has?',
    chips: { mean: { hint: 'That is halfway between the two speeds. Use the speeds at the start and end, not their mean.' } },
    why: 'The motor adds ½ × 1200 × (20² − 10²) = 180000 J = 180 kJ. Squaring the speed gain instead gives only the 60 kJ needed to reach 10 m s⁻¹ from rest.',
  },
  'ke-gpe/cricket': {
    kind: 'build',
    prompt: 'Arjun bowls a 0.16 kg cricket ball at 35.0 m s⁻¹. Ignore spin. Find its kinetic energy.',
    chips: {
      g: { hint: 'A change in height would need g. For motion alone, use the mass and speed.' },
      squared: { hint: 'That number comes from squaring the speed. The equation already squares the speed, and v² is not measured in m s⁻¹.' },
    },
  },
  'ke-gpe/braking': {
    kind: 'order',
    prompt: 'On level ground a car brakes with constant force F. How does doubling the initial speed affect braking distance d?',
    steps: {
      work: { text: 'The force opposes motion, so its work is −Fd.' },
      ek: { text: 'Equate this to the kinetic energy change: −Fd = 0 − ½mv².' },
      four: { text: 'Replacing v by 2v quadruples the size of that change.' },
      dist: { text: 'At the same F, d must then quadruple too.' },
    },
    hint: 'What does the negative work tell you about the change in kinetic energy?',
    why: 'Braking removes kinetic energy: Fd = ½mv². At the same stopping force, four times the energy takes four times the distance.',
  },
  'ke-gpe/serve': {
    kind: 'examCard',
    context: 'A racket sends a 0.058 kg ball straight up with 70 J of kinetic energy. Ignore spin and air drag. Take g = 9.81 N kg⁻¹.',
    parts: {
      a: { why: 'The energy depends on speed squared. Rearrange Ek = ½mv² to get v = √(2 × 70 ÷ 0.058) ≈ 49.1 m s⁻¹.' },
      b: {
        text: 'the maximum rise above the release point.',
        why: 'At the top the ball is momentarily at rest. The entire 70 J becomes a gain in GPE, so the rise is 70 ÷ (0.058 × 9.81) ≈ 123 m.',
      },
    },
  },

  'conservation/drop': {
    kind: 'choice',
    prompt: 'A stone falls 20 m from rest to the sea. Ignore air resistance. What speed does it reach just before impact?',
    options: {
      noHalf: { hint: 'With a vertical drop H, the stone loses mgH. Equate that to ½mv², keeping the ½.' },
      noRoot: { hint: 'Twice g times the drop gives speed squared, in m² s⁻². What operation gives the speed?' },
      gh: { hint: 'Multiplying g by the drop gives energy per kilogram, not speed. Set mgH = ½mv².' },
    },
    why: 'Use H = 20 m for the drop. The lost GPE becomes kinetic energy: mgH = ½mv². Cancel m to get v = √(2 × 9.81 × 20) ≈ 19.8 m s⁻¹.',
  },
  'conservation/stores': {
    kind: 'sort',
    prompt: 'Ella speeds up on a rough slide. Which energy store matches each clue?',
    items: {
      speed: { label: 'The energy Ella gains through motion', hint: 'For a fixed mass, higher speed means more kinetic energy: ½mv².' },
      fs: { label: 'Energy transferred by friction, FΔs', hint: 'Friction transfers energy into the thermal stores of Ella and the slide. It is not a store itself.' },
    },
    why: 'Ella loses gravitational potential energy. Some becomes kinetic energy as she speeds up. Friction transfers the rest to thermal stores.',
  },
  'conservation/slide': {
    kind: 'build',
    prompt: 'On another slide Ella (25 kg) drops 2.5 m from rest and reaches 4.0 m s⁻¹. Only friction resists her. How much energy goes into heating?',
    why: 'GPE lost = 25 × 9.81 × 2.5 = 613.125 J. Ek = ½ × 25 × 4² = 200 J. The rest heats Ella and the slide: 413.125 J ≈ 413 J. Over 5.0 m that means about 82.6 N of friction.',
  },
  'conservation/hook-again': {
    kind: 'build',
    prompt: 'Each stone leaves a 20 m cliff at 12 m s⁻¹. Ignore air resistance. Find the speed just before it hits the sea.',
    choose: 'Take sea level as zero GPE. Here h is the positive drop H. Which equation gives the speed?',
    chips: {
      angle: { hint: 'The launch angle changes the flight time. Does it change the initial kinetic energy or the drop?' },
    },
    why: 'For drop H, ½mv² = ½mu² + mgH. Use the full launch speed, not its vertical component. All three reach v = √(12² + 2 × 9.81 × 20) ≈ 23.2 m s⁻¹.',
  },
  'conservation/forgot': {
    kind: 'spotError',
    prompt: 'Stone A (0.40 kg) leaves a 20 m cliff at 12 m s⁻¹. Ignore air resistance. Find Chen’s first mistake.',
    lines: {
      gpe: { text: 'GPE lost = 0.40 × 9.81 × 20 = 78.48 J' },
      all: { text: 'Final kinetic energy = GPE lost = 78.48 J', fix: 'Final kinetic energy = 28.8 + 78.48 = 107.28 J' },
      v: { text: 'v = √(2 × 78.48 ÷ 0.40) ≈ 19.8 m s⁻¹' },
      same: { text: 'So A is no faster than a stone dropped from rest.' },
    },
    why: 'The GPE lost gives the gain in kinetic energy, not the total. A already has ½ × 0.40 × 12² = 28.8 J. It finishes with 107.28 J at about 23.2 m s⁻¹.',
  },
  'conservation/coaster': {
    kind: 'build',
    prompt: 'The car starts from rest at A. Ignore resistance and wheel rotation. Find the speed at B.',
    why: 'At B the car is 32 − 14 = 18 m below A. Its kinetic energy comes from that net drop, so v = √(2 × 9.81 × 18) ≈ 18.8 m s⁻¹.',
  },
  'conservation/skater': {
    kind: 'spotError',
    prompt: 'A skater coasts uphill from 6.0 m s⁻¹ until she stops. Ignore resistance and wheel rotation. Find Marco’s first mistake.',
    lines: {
      cancel: { text: 'Equating the energies gives mgh = mv², so gh = v².', fix: 'mgh = ½mv², so gh = ½v².' },
      h: { text: 'h = v² ÷ g = 6.0² ÷ 9.81 ≈ 3.67 m' },
      check: { text: 'Check: 9.81 × 3.67 ≈ 36.0' },
    },
    why: 'Only the mass cancels. At the top the skater has gained ½mv² in GPE, so h = 6.0² ÷ (2 × 9.81) ≈ 1.83 m. Checking the arithmetic cannot catch the missing ½.',
  },
  'conservation/ramps': {
    kind: 'choice',
    prompt: 'Blocks start together from rest on two straight ramps, one steeper. Same vertical drop, no resistance. Compare arrival times and speeds.',
    why: 'The same drop H gives the same final speed, √(2gH). The steeper ramp gives greater acceleration over a shorter path, so that block gets there sooner.',
  },
  'conservation/freewheel': {
    kind: 'examCard',
    context: 'Petra and her bike (80 kg) coast 300 m without pedalling, dropping 12 m. Speed rises from 4.0 to 13.0 m s⁻¹. Ignore wheel rotation. g = 9.81 N kg⁻¹.',
    parts: {
      a: {
        text: 'the work done against resistance.',
        why: 'GPE lost = 80 × 9.81 × 12 = 9417.6 J. Kinetic energy gained = ½ × 80 × (13² − 4²) = 6120 J. Resistance accounts for the difference: 3297.6 J ≈ 3.30 kJ.',
      },
      b: {
        text: 'the average resistive force over the 300 m distance.',
        why: 'Average over distance, not time. Resistance acts along the road, not just over the drop: 3297.6 J ÷ 300 m = 10.992 N ≈ 11.0 N.',
      },
    },
  },

  'power/per-second': {
    kind: 'choice',
    prompt: 'Kira rides steadily at 6.0 m s⁻¹ against 9.0 N of drag. How much work does she do against drag in one second?',
    options: {
      force: { hint: '9.0 is the force in newtons. What distance does Kira cover in a second?' },
      zero: { hint: 'Steady speed means zero net work. Kira must still transfer energy to overcome drag.' },
    },
    why: 'Kira covers 6.0 m each second. The work against drag is 9.0 × 6.0 = 54.0 J in one second, so the power is 54.0 W.',
  },
  'power/winch': {
    kind: 'build',
    why: 'The bricks gain 120 × 9.81 × 8.0 = 9417.6 J in 12 s. Useful power = 9417.6 ÷ 12 = 784.8 W ≈ 785 W.',
  },
  'power/efficient': {
    kind: 'build',
    prompt: 'A winch draws 1200 W and delivers about 785 W to the bricks. Find its efficiency.',
    why: 'Use the unrounded useful power: 784.8 ÷ 1200 = 0.654 = 65.4%. In this model the rest heats the motor: 415.2 W ≈ 415 W.',
  },
  'power/p-graph': {
    kind: 'graphPick',
    prompt: 'At each steady speed v, only air drag D = kv² resists Kira. Which graph shows the power she needs against drag?',
    graphs: {
      C: { hint: 'This curve follows the drag force. For power, how does the distance travelled each second change too?' },
    },
    why: 'Power against drag is P = Dv = kv³. Half the speed needs one eighth of the power: 686 W at 14 m s⁻¹ becomes 85.75 W at 7 m s⁻¹.',
  },
  'power/hook-again': {
    kind: 'build',
    prompt: 'Kira rides steadily at 12 m s⁻¹ against 36.0 N of drag. How much mechanical power must she supply to overcome it?',
    choose: 'The driving force F balances drag. Which equation gives the required power?',
    why: 'Power against drag is 36.0 × 12 = 432 W. Compared with 6.0 m s⁻¹, the drag is four times as large and the distance each second doubles.',
  },
  'power/max-eff': {
    kind: 'order',
    prompt: 'A full cycle has positive energy input I and no change in stored energy. Why can’t efficiency exceed 100%?',
    steps: {
      cons: { text: 'By conservation of energy, total output equals I.' },
      sum: { text: 'Split that output: useful U + other transfers O = I.' },
      waste: { text: 'Here O ≥ 0, so U = I − O ≤ I.' },
      less: { text: 'Divide this bound by I: efficiency U ÷ I ≤ 1.' },
    },
    hint: 'Could the total energy left for non-useful transfers be negative?',
    why: 'The useful share can reach 100% only when all other transfers are zero. Even sound leaving the machine counts if it is not useful.',
  },
  'power/lift-power': {
    kind: 'choice',
    prompt: 'A lift raises a load vertically at steady speed. Which expression gives the useful power?',
    why: 'In one second the load rises v metres. It gains mgv joules each second, so useful power is weight × speed. Weight × height is work, not power.',
  },
  'power/crane': {
    kind: 'examCard',
    parts: {
      a: { why: 'The load gains 400 × 9.81 × 6.0 = 23544 J. Divide by 8.0 s for useful power: 2943 W ≈ 2.94 kW.' },
      b: { why: 'Keep the unrounded power: 2943 W ÷ 5000 W = 0.5886 ≈ 58.9%. Using the rounded 2.94 kW gives 58.8% instead.' },
    },
  },
});

// Preserve the authored order, including the exact row IDs accepted by firstWrongRow.
function rows<T extends { id: string }>(source: T[], edits?: Record<string, Partial<T>>): T[] {
  return edits ? source.map(row => edits[row.id] ? { ...row, ...edits[row.id] } : row) : source;
}

function partCopy(part: ExamPart, edit?: PartCopy): ExamPart {
  if (!edit) return part;
  const words = { text: edit.text ?? part.text, why: edit.why };
  if (part.kind === 'order') return { ...part, ...words, steps: rows(part.steps, edit.steps) };
  if (part.kind === 'build' && edit.chips) {
    return { ...part, ...words, build: { ...part.build, chips: rows(part.build.chips, edit.chips) } };
  }
  return { ...part, ...words };
}

// For these six curves the halfway reading distinguishes line, flattening and steepening.
// Read from the plotted points, never a graph's correctness flag or the next exercise.
function describePlot(graph: GraphPickScreen['graphs'][number]) {
  const fig = graph.fig;
  if (fig.kind !== 'plot') return graph;
  const end = fig.points.at(-1);
  const mid = end && fig.points.find(p => p.x === end.x / 2);
  if (!end || !mid) return graph;
  const energy = fig.y.label === 'Ek / kJ';
  const unit = energy ? 'kJ' : 'W';
  const axes = energy ? 'Kinetic energy against speed' : 'Power against speed';
  const shape = 2 * mid.y === end.y ? 'A straight line' : 2 * mid.y > end.y ? 'A curve that flattens' : 'A curve that gets steeper';
  const value = Number.isInteger(mid.y * 100) ? mid.y : `about ${Math.round(mid.y)}`;
  const description = keepUnits(`${axes}. ${shape} from 0 ${unit} at 0 m s⁻¹ to ${end.y} ${unit} at ${end.x} m s⁻¹. At ${mid.x} m s⁻¹: ${value} ${unit}.`);
  return { ...graph, fig: { ...fig, description } };
}

/** For lesson, Practice (before the shuffle salt), and breakdown display only. */
export function energyDisplay<T extends Screen>(lessonId: string, screen: T): T {
  const edit = copy[lessonId + '/' + screen.id];
  if (!edit || edit.kind !== screen.kind) return screen;
  if (edit.kind === 'examCard') {
    if (screen.kind !== 'examCard') return screen;
    return {
      ...screen,
      context: edit.context ?? screen.context,
      parts: screen.parts.map(part => partCopy(part, edit.parts[part.id])),
    };
  }
  const visible = { ...screen };
  if (edit.prompt && 'prompt' in visible) visible.prompt = edit.prompt;
  if (edit.why && 'why' in visible) visible.why = edit.why;
  if (edit.kind === 'choice' && visible.kind === 'choice') visible.options = rows(visible.options, edit.options);
  if (edit.kind === 'build' && visible.kind === 'build') {
    if (edit.choose && visible.choose) visible.choose = { ...visible.choose, prompt: edit.choose };
    visible.chips = rows(visible.chips, edit.chips);
  }
  if (edit.kind === 'order' && visible.kind === 'order') {
    visible.steps = rows(visible.steps, edit.steps);
    visible.hint = edit.hint;
  }
  if (edit.kind === 'graphPick' && visible.kind === 'graphPick') visible.graphs = rows(visible.graphs, edit.graphs).map(describePlot);
  if (edit.kind === 'sort' && visible.kind === 'sort') visible.items = rows(visible.items, edit.items);
  if (edit.kind === 'spotError' && visible.kind === 'spotError') visible.lines = rows(visible.lines, edit.lines);
  return visible;
}
