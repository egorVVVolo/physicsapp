// Practice fingerprints the entire authored screen, including punctuation. Amend only the
// wording that is shown, never the objects used to restore a queue, grade or record a pick.
import type { ExamPart, GraphPickScreen, Screen } from './types.ts';
import { keepUnits, keepUnitsIn } from './units.ts';
import type { EnergyEvidence } from './energy-task-spec.ts';
import { MOWER } from './work-done.ts';
import { CAR, CRICKET, PARK, SERVE, VAN } from './kinetic-and-potential-energy.ts';
import { CYCLIST, SKATER } from './where-the-energy-goes.ts';
import { CAR as ROAD } from './power-and-efficiency.ts';

// Additional observations belong to the presentation, never the serialized Practice bank.
const observations: Record<string, EnergyEvidence> = {
  'work/transfer': { kind: 'energyTask', scene: 'orbit' },
  'work/mower': { kind: 'energyTask', scene: 'mower', angle: MOWER.angle, force: MOWER.F, distance: MOWER.s },
  'ke-gpe/car-park': { kind: 'energyTask', scene: 'parking', rise: PARK.up, route: PARK.along },
  'ke-gpe/van': { kind: 'energyTask', scene: 'vehicles', massRatio: VAN.m / CAR.m, speedRatio: 1 },
  'ke-gpe/cricket': { kind: 'energyTask', scene: 'bowl', mass: CRICKET.m, speed: CRICKET.v },
  'ke-gpe/half-speed': { kind: 'energyTask', scene: 'vehicles', massRatio: VAN.m / CAR.m, speedRatio: 0.5 },
  'ke-gpe/serve': { kind: 'energyTask', scene: 'serve', mass: SERVE.m, kinetic: SERVE.E },
  'conservation/skater': { kind: 'energyTask', scene: 'skater', speed: SKATER.v },
  'conservation/ramps': { kind: 'energyTask', scene: 'ramps' },
  'conservation/freewheel': {
    kind: 'energyTask', scene: 'coasting', mass: CYCLIST.m, path: CYCLIST.road, drop: CYCLIST.drop, start: CYCLIST.u, end: CYCLIST.v,
  },
  'power/car': { kind: 'energyTask', scene: 'engine', input: ROAD.input, output: ROAD.P, speed: ROAD.v },
  'power/lift-power': { kind: 'energyTask', scene: 'lift' },
};

type Hints = Record<string, { hint: string }>;
type Steps = Record<string, { text: string }>;
type PartCopy = { text?: string; why: string; chips?: Hints; steps?: Steps };
type Copy =
  | { kind: 'examCard'; context?: string; parts: Record<string, PartCopy> }
  | { kind: 'explore'; prompt: string; options: Record<string, { label?: string; hint?: string }>; instruction?: string; focus?: 'along-floor' }
  | ({ prompt?: string; why?: string } & (
    | { kind: 'response' }
    | { kind: 'choice'; options?: Hints }
    | { kind: 'build'; choose?: string; chips?: Hints }
    | { kind: 'graphPick'; graphs?: Hints }
    | { kind: 'order'; hint: string; steps: Steps }
    | { kind: 'sort'; items: Record<string, { label?: string; hint?: string }> }
    | { kind: 'spotError'; lines: Record<string, { text: string; hint?: string; fix?: string }> }
  ));

const copy: Record<string, Copy> = keepUnitsIn({
  'work/turn-pull': {
    kind: 'explore',
    instruction: 'Set 60°, then 120°. Watch the floor arrow.',
    prompt: 'The case moves 4 m right. Compare the work at 60° and 120°.',
    focus: 'along-floor',
    options: {
      zero: { hint: 'Follow the blue arrow along the floor at 60°. Is it zero?' },
      positive: { hint: 'At 120° the floor arrow points left. The case moves right.' },
    },
  },
  'work/handle': {
    kind: 'explore',
    instruction: 'Turn the handle to 60°. Read the force along the floor.',
    prompt: 'A 40 N pull at 60° acts over 30 m. How far must the same pull act flat to do equal work?',
    focus: 'along-floor',
    options: {},
  },
  'power/faster': {
    kind: 'explore',
    instruction: 'Set 12 m/s. Compare drag with the 6 m/s ride.',
    prompt: 'Same 24 m route, but at 12 m/s instead of 6 m/s. How does the work against drag change?',
    options: {},
  },
  'work/return-tug': {
    kind: 'response',
    prompt: 'The sled slides 6 m right. Only the rope and friction do work. Find the signed net work in J.\nsin 60° ≈ 0.866  cos 60° = 0.5',
  },
  'work/ramp': {
    kind: 'explore', prompt: 'Can 140 N push 40 kg up 1.2 m on a ramp that fits 3 m of floor?',
    options: {
      less: { hint: 'Try 3.6 m. Where does the foot of the ramp land?' },
      more: { hint: 'The lift still costs 471 J. Try a shorter ramp.' },
    },
  },
  'conservation/longer': {
    kind: 'explore', prompt: 'With 70 N of friction, can Ella exit a 7 m slide at 3 m/s or less?',
    options: {
      faster: { label: 'Yes, 490 J is enough', hint: 'That leaves 123 J. At 3 m/s she’d have 112.5 J.' },
      same: { label: 'Yes, only the drop matters', hint: 'Same drop, less heat. Where does the extra energy go?' },
      right: { label: 'No, she’s still too fast' },
    },
  },
  'power/heavier': {
    kind: 'explore', prompt: '180 kg just makes 8 m in 18 s. Halve the useful power. Max load?',
    options: {
      same: { hint: 'This load rises only 4 m. How can you double the rise?' },
      quarter: { hint: 'It arrives in 9 s. What load would use all 18 s?' },
    },
  },
  'work/transfer': {
    kind: 'choice',
    prompt: 'A satellite travels a quarter of a circular orbit. Gravity changes its velocity. What work does gravity do?',
    options: {
      lots: { hint: 'A change in direction is an acceleration. Does it have a component along the path?' },
      speed: { hint: 'Compare gravity with the direction at that instant, not with the original velocity.' },
    },
    why: 'Gravity points towards the centre. Each tiny step is tangent to the circle, so gravity does zero work on every step. The speed stays constant even though the velocity turns.',
  },
  'work/joule': {
    kind: 'choice',
    prompt: 'A sensor reports work in joules. Which SI base units belong on the display?',
    options: {
      newton: { hint: 'That reading could label a force meter. How would a metre of travel change its units?' },
      momentum: { hint: 'This is mass times speed. Energy contains an extra factor of speed.' },
      other: { hint: 'Expand a newton using F = ma. How many powers of seconds appear in acceleration?' },
    },
    why: 'A 1 N push through 1 m transfers 1 J. Expand the newton as kg m s⁻², then multiply by that extra metre to obtain kg m² s⁻².',
  },
  'ke-gpe/half-speed': {
    kind: 'choice',
    prompt: 'The van has twice the mass but half the speed of the car. How does its kinetic energy compare?',
    options: {
      same: { hint: 'That would work for momentum, mv. Does the energy equation use speed just once?' },
      quarter: { hint: 'The square has a quarter of the area, but compare the mass assigned to each cell.' },
      double: { hint: 'That would be true at equal speeds. How much does halving the speed change v²?' },
    },
    why: 'Halving the speed leaves a quarter of the area. Double the mass and each cell counts for twice as much energy. The van has 2 × ¼ = ½ of the car’s kinetic energy.',
  },
  'work/mover': {
    kind: 'choice',
    prompt: 'She pushes along the floor against 150 N of friction. At steady speed, what work does her push do over 6.0 m?',
    options: {
      zero: { hint: 'The net work is zero. What does the push alone do as the box moves forwards?' },
      divided: { hint: 'If she pushed twice as far, should the work halve or double?' },
      weight: { hint: 'The 40 kg box has weight, but gravity points down. Which arrow follows the displacement?' },
    },
    why: 'The push alone does 150 × 6.0 = 900 J. Friction does −900 J. Together they do zero net work, so the speed stays constant while the surfaces warm up.',
  },
  'work/which': {
    kind: 'sort',
    prompt: 'Sort the forces. Count both positive and negative work.',
    items: {
      wall: { label: 'Pushing a wall that stays still', hint: 'Follow the contact point. Does it move at all?' },
      friction: { label: 'Friction slowing a sliding crate', hint: 'A backwards force makes a negative transfer, not zero.' },
      tray: { label: 'Upward support on a tray carried at fixed height' },
      cable: { label: 'An upward cable pull on a rising load' },
      floor: { label: 'Upward support on a box sliding horizontally' },
    },
    why: 'The cable does positive work, friction does negative work. A force does none if its point of application is stationary or moves at right angles to it.',
  },
  'work/ramp-error': {
    kind: 'spotError',
    prompt: 'Jonas pushes 40 kg along a frictionless ramp at steady speed. Which line first confuses the two routes?',
    lines: {
      lift: { text: 'Energy needed: mgh = 470.88 J', hint: 'This uses the rise to find the energy. The box reaches the same height by either route.' },
      rule: { text: 'Push along ramp: F = W ÷ s', hint: 'Rearranging W = Fs works here because the push follows the ramp.' },
      ds: { text: 'Distance along the push: s = 1.2 m', fix: 'The hand travels 3.0 m along the ramp.' },
      f: { text: 'F = 470.88 ÷ 1.2 ≈ 392 N', hint: 'The division is accurate. Trace the distance back to the line that supplied it.' },
    },
    why: 'The 1.2 m rise gives the change in height. The hand moves 3.0 m, so F = 470.88 ÷ 3.0 = 156.96 N ≈ 157 N. Multiplying 392 N by 3.0 m would give more energy than the load gains.',
  },
  'work/hook-again': {
    kind: 'build',
    prompt: 'Omar pulls at 60° above a level floor. How much work does his 40 N pull do over 30 m?',
    choose: 'Which expression uses only the part of the pull along the floor?',
    chips: {
      weight: { hint: 'That force points vertically. Is Omar lifting the case or pulling the handle?' },
      sCos: { hint: 'This distance already includes the cosine. Applying the factor a second time would count the angle twice.' },
      comp: { hint: 'Read the angle from the floor, along the displacement.' },
    },
    why: 'Resolve the force first: 40 cos 60° = 20 N forwards. It transfers 20 × 30 = 600 J. Equivalently, the case moves 15 m along the 40 N pull.',
  },
  'work/mower': {
    kind: 'build',
    prompt: 'Pia keeps a 60 N push along the handle. The mower travels 25 m horizontally. Find the work done by her push.',
    chips: {
      comp: { hint: '50° is measured from the vertical. Trace the angle between the handle and the horizontal.' },
      fCos: { hint: 'This is already the horizontal component. Which value belongs before the cosine?' },
      metre: { hint: 'One metre would give the work per metre. Read the full distance under the mower.' },
    },
    why: 'Pushing down on the handle still gives a forward component of 60 cos 40° ≈ 46 N. The mower stays level, so the downward part does no work. Across the lawn the push does about 1150 J.',
  },
  'work/work-sort': {
    kind: 'sort',
    prompt: 'Which forces transfer energy to or from the named object?',
    items: {
      brake: { label: 'A brake pad rubbing a turning wheel rim', hint: 'The pad opposes the motion of the rim at the contact point. Its work on the rim is negative.' },
      ice: { label: 'Upward support on a skater gliding on level ice' },
      rope: { label: 'A rope pulling a moving sledge forwards' },
    },
    why: 'For the brake, follow a point on the moving rim. The pad pulls against that motion, so its work is negative. The falling ball and the moving sledge gain energy. Neither upward support moves upwards.',
  },
  'work/stairs': {
    kind: 'examCard',
    context: 'A student takes the stairs between two landings. Use g = 9.81 N kg⁻¹.',
    parts: {
      a: {
        why: 'Each metre climbed costs 55 × 9.81 = 539.55 J of work against gravity. The vertical steps add to 3.6 m, giving 539.55 × 3.6 ≈ 1940 J.',
        chips: { weightKg: { hint: '540 is the rounded value of her weight in newtons, not her mass in kilograms.' } },
      },
      b: {
        steps: {
          down: { text: 'Choose down as positive: weight acts that way.' },
          along: { text: 'The rise contributes −3.6 m along that axis.' },
          across: { text: 'The 4.8 m across adds zero to that component.' },
          same: { text: 'Work: −mg × 3.6 m by gravity, +mg × 3.6 m against it.' },
        },
        why: 'Imagine inserting a longer landing. The student takes more steps at the same height, but gravity acts at right angles to those extra steps. The work against gravity stays the same.',
      },
    },
  },

  'ke-gpe/ke10': {
    kind: 'choice',
    prompt: 'Back to the 1200 kg car. At 10 m s⁻¹, how much kinetic energy does it carry in kJ?',
    why: 'On the 400 kg track, 10 m s⁻¹ gave 20 kJ. This car has three times the mass at the same speed. Check with ½ × 1200 × 10² = 60000 J = 60 kJ.',
    options: { momentum: { hint: 'Multiplying m by v gives momentum in kg m s⁻¹, not energy. Kinetic energy depends on v².' } },
  },
  'ke-gpe/why-square': {
    kind: 'order',
    prompt: 'A cart starts from rest under a constant net force F. Rebuild the link between the distance pushed and its final kinetic energy.',
    steps: {
      work: { text: 'Along the push the net work is W = FΔs.' },
      newton: { text: 'Putting F = ma into this gives W = maΔs.' },
      suvat: { text: 'From rest, aΔs in this expression equals v² ÷ 2.' },
      sub: { text: 'Replacing that product leaves W = ½mv².' },
    },
    hint: 'Which product in the work expression can you replace using v² = 2aΔs?',
    why: 'At fixed force the transfer grows with distance. From rest, reaching twice the speed takes four times the distance because v² = 2aΔs. This is where the square in ½mv² comes from.',
  },
  'ke-gpe/ek-graph': {
    kind: 'graphPick',
    prompt: 'All three traces end at 240 kJ. Which fits the 1200 kg car at intermediate speeds too?',
    graphs: {
      A: { hint: 'At half speed this line shows half the final energy. How many small squares filled the large one?' },
      B: { hint: 'This trace flattens out. Think about adding a strip to the edge of a larger square.' },
    },
    why: 'Check the middle of the trace at 10 m s⁻¹. A straight line would read 120 kJ. Halving both sides of the energy square leaves only a quarter of 240 kJ, so look for 60 kJ.',
  },
  'ke-gpe/car-park': {
    kind: 'build',
    prompt: 'A 1200 kg car drives from the lower bay to the upper one. Find its gain in GPE.',
    chips: {
      ramps: { hint: 'Imagine the car taking a shorter route between the same two bays. Would the energy at the upper bay change?' },
      weight: { hint: 'Weight already includes g. Check whether the expression needs mass or force.' },
      weightKg: { hint: 'Multiplying 1200 by 9.81 gives newtons, not kilograms.' },
    },
    why: 'Both a vertical lift and this 120 m ramp end at the same bay. Only the 9.0 m rise enters ΔEp = 1200 × 9.81 × 9.0 = 105948 J ≈ 106 kJ.',
  },
  'ke-gpe/van': {
    kind: 'choice',
    prompt: 'A van has twice the car’s mass. Both travel at 20 m s⁻¹. What rise gives the van as much GPE as its kinetic energy?',
    options: {
      heavier: { hint: 'A metre of lift costs twice as much. What happened to the kinetic energy being matched?' },
      double: { hint: 'The van has twice as much energy, but how much does one metre of lift now cost?' },
      vOverG: { hint: 'Speed divided by acceleration gives seconds. Which power of speed would give metres?' },
    },
    why: 'The van has 480 kJ rather than 240 kJ, but each metre of lift costs twice as much too. Cancel m from mgh = ½mv². Both vehicles need h = 20² ÷ (2 × 9.81) ≈ 20.4 m.',
  },
  'ke-gpe/hook-again': {
    kind: 'build',
    prompt: 'Find the motor’s work on a 1200 kg car from 10 to 20 m s⁻¹. The road is level. Ignore resistance and wheel rotation.',
    choose: 'Which equation accounts for the energy the car already has?',
    chips: { mean: { hint: 'That is halfway between the two speeds. Use the speeds at the start and end, not their mean.' } },
    why: 'The larger square contains four copies of the smaller one. One was already there, so the motor adds three: 240 − 60 = 180 kJ. Squaring just the speed change would give 60 kJ.',
  },
  'ke-gpe/cricket': {
    kind: 'build',
    prompt: 'Arjun bowls the ball past a speed sensor. Find its kinetic energy as it crosses the beam. Ignore spin.',
    why: 'The sensor reads 35 m s⁻¹. Squaring it gives 1225 m² s⁻². Using the mass in kilograms gives ½ × 0.16 × 1225 = 98 J.',
    chips: {
      g: { hint: 'A change in height would need g. For motion alone, use the mass and speed.' },
      squared: { hint: 'That number comes from squaring the speed. The equation already squares the speed, and v² is not measured in m s⁻¹.' },
    },
  },
  'ke-gpe/braking': {
    kind: 'order',
    prompt: 'The same car makes two stops on level ground with constant braking force F. Explain how the second stopping distance changes.',
    steps: {
      work: { text: 'The force opposes motion, so its work is −Fd.' },
      ek: { text: 'Equate this to the kinetic energy change: −Fd = 0 − ½mv².' },
      four: { text: 'Replacing v by 2v quadruples the size of that change.' },
      dist: { text: 'At the same F, d must then quadruple too.' },
    },
    hint: 'What does the negative work tell you about the change in kinetic energy?',
    why: 'Each metre removes the same energy. Double the speed and the brakes must remove four times as much. A 6 m braking distance becomes 24 m. Reaction distance is separate.',
  },
  'ke-gpe/serve': {
    kind: 'examCard',
    context: 'A serve sends the ball straight up. Use the readings at release. Ignore spin and drag. Take g = 9.81 N kg⁻¹.',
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
    prompt: 'A stone drops from rest through 20 m. With no drag, how fast does it reach the water?',
    options: {
      noHalf: { hint: 'With a vertical drop H, the stone loses mgH. Equate that to ½mv², keeping the ½.' },
      noRoot: { hint: 'Twice g times the drop gives speed squared, in m² s⁻². What operation gives the speed?' },
      gh: { hint: 'Multiplying g by the drop gives energy per kilogram, not speed. Set mgH = ½mv².' },
    },
    why: 'Release from rest means the initial kinetic energy is zero. Set mgH = ½mv² and cancel m. The 20 m drop gives v² = 392.4 m² s⁻². Its square root is 19.8 m s⁻¹.',
  },
  'conservation/stores': {
    kind: 'sort',
    prompt: 'Ella accelerates down a rough slide. Match each observation or calculation to an energy store.',
    items: {
      fall: { label: 'The store reduced by the drop' },
      warm: { label: 'The store increased as the chute warms' },
      speed: { label: 'The energy Ella gains through motion', hint: 'For a fixed mass, higher speed means more kinetic energy: ½mv².' },
      mgh: { label: 'Change measured by mgΔh', hint: 'The sign can be positive or negative. Which store changes when the height changes?' },
      fs: { label: 'Energy transferred by friction, FΔs', hint: 'Friction transfers energy into the thermal stores of Ella and the slide. It is not a store itself.' },
    },
    why: 'Ella loses GPE on the way down. Increasing speed tells us she gains kinetic energy. Friction sends the rest to the thermal stores of Ella and the slide.',
  },
  'conservation/slide': {
    kind: 'build',
    prompt: 'On a different slide, Ella starts from rest and leaves at 4.0 m s⁻¹. Only friction resists her. Find the energy transferred by heating.',
    chips: {
      length: { hint: 'This is the path length. Which measurement determines the decrease in GPE?' },
      still: { hint: 'That would be the exit speed without friction. The actual speed was measured.' },
      weightKg: { hint: '245 is roughly the weight in newtons. Use a mass in kilograms for both energy terms.' },
    },
    why: 'Start with 25 × 9.81 × 2.5 = 613.125 J. At exit Ella has ½ × 25 × 4² = 200 J of kinetic energy. Heating takes the difference: 413.125 J ≈ 413 J. The length only matters if you want the friction force.',
  },
  'conservation/hook-again': {
    kind: 'build',
    prompt: 'The three stones leave a 20 m cliff at 12 m s⁻¹. Ignore air resistance. Build a calculation of the impact speed.',
    choose: 'Take sea level as zero GPE. Here h is the positive drop H. Which equation gives the speed?',
    chips: {
      angle: { hint: 'The angle changes the flight time. Does it change the initial kinetic energy or the drop?' },
      dropped: { hint: 'This is the speed for release from rest. Check how fast the stones are already moving at the edge.' },
      mass: { hint: 'The same mass multiplies each energy term. Which quantities remain when you cancel it?' },
    },
    why: 'C arrives first, but each stone gains the same mgH. Add this to the initial ½mu², using the full launch speed. All three arrive at √(12² + 2 × 9.81 × 20) ≈ 23.2 m s⁻¹.',
  },
  'conservation/forgot': {
    kind: 'spotError',
    prompt: 'Chen models stone A (0.40 kg) with a 12 m s⁻¹ launch and a 20 m drop. No drag. Find his first mistake.',
    lines: {
      gpe: { text: 'GPE lost = 0.40 × 9.81 × 20 = 78.48 J' },
      all: { text: 'Final kinetic energy = GPE lost = 78.48 J', fix: 'Final kinetic energy = 28.8 + 78.48 = 107.28 J' },
      v: { text: 'v = √(2 × 78.48 ÷ 0.40) ≈ 19.8 m s⁻¹' },
      same: { text: 'So A is no faster than a stone dropped from rest.' },
    },
    why: 'Test Chen’s rule on a zero drop. He would predict zero speed even for a moving stone. Add the initial 28.8 J to the gain of 78.48 J: A has 107.28 J at impact, or about 23.2 m s⁻¹.',
  },
  'conservation/coaster': {
    kind: 'build',
    prompt: 'Released from rest at A, the car dips and climbs to B. What is its speed there? Ignore resistance and wheel rotation.',
    chips: {
      whole: { hint: 'This would be the full drop to the reference line. Is B that low?' },
      hill: { hint: 'This is the height still stored at B. Compare both heights to the same reference line.' },
    },
    why: 'The climb to B returns some energy to the gravitational store. Only the net 32 − 14 = 18 m drop is available for motion. From rest, v = √(2 × 9.81 × 18) ≈ 18.8 m s⁻¹.',
  },
  'conservation/skater': {
    kind: 'spotError',
    prompt: 'A skater coasts to a stop on the ramp. Ignore drag, friction and wheel rotation. Find Marco’s first mistake.',
    lines: {
      cancel: { text: 'Equating the energies gives mgh = mv², so gh = v².', fix: 'mgh = ½mv², so gh = ½v².' },
      h: { text: 'h = v² ÷ g = 6.0² ÷ 9.81 ≈ 3.67 m' },
      check: { text: 'Check: 9.81 × 3.67 ≈ 36.0' },
    },
    why: 'Marco checks his result against the same faulty equation. Start with the energy per kilogram: ½ × 6.0² = 18 J/kg. Each metre of rise needs 9.81 J/kg, so the skater rises 1.83 m.',
  },
  'conservation/ramps': {
    kind: 'choice',
    prompt: 'Release both blocks from rest at once. The straight ramps have equal drops and no friction. Compare arrival times and speeds.',
    options: {
      steep: { hint: 'A steeper ramp gives greater acceleration. Does it also give a greater loss of GPE?' },
      gentle: { hint: 'The gentler ramp is longer. Compare the component of weight along it too.' },
      force: { hint: 'Equal exit speeds do not imply equal journey times. Compare the lengths of the ramps.' },
    },
    why: 'Both finish at √(2gH). Each starts at rest with constant acceleration, so their average speeds are equal too. A travels a shorter distance at that average speed and arrives first.',
  },
  'conservation/freewheel': {
    kind: 'examCard',
    context: 'Petra and her bike coast downhill without pedalling. Use the two speed readings. Ignore wheel rotation. Take g = 9.81 N kg⁻¹.',
    parts: {
      a: {
        text: 'the work done against resistance.',
        why: 'The vertical drop gives 80 × 9.81 × 12 = 9417.6 J. Petra entered at 4.0 m s⁻¹, so the gain in motion is ½ × 80 × (13² − 4²) = 6120 J. Resistance takes 3297.6 J ≈ 3.30 kJ.',
      },
      b: {
        text: 'the average resistive force over the 300 m distance.',
        why: 'Spread the work against resistance along the whole road. Use 3297.6 J ÷ 300 m = 10.992 N ≈ 11.0 N. The 12 m drop belonged to gravity.',
      },
    },
  },

  'power/per-second': {
    kind: 'choice',
    prompt: 'Kira rides at 6.0 m s⁻¹ against 9.0 N of drag. Find the work done against drag in one second.',
    options: {
      force: { hint: '9.0 is the force in newtons. What distance does Kira cover in a second?' },
      zero: { hint: 'Steady speed means zero net work. Kira must still transfer energy to overcome drag.' },
    },
    why: 'Each metre costs 9.0 J. The markers are 6.0 m apart: that is 54 J per interval. One interval takes one second, so 54 J each second is 54 W.',
  },
  'power/winch': {
    kind: 'build',
    prompt: 'The pallet rises at constant speed. Use the lift readings to find the useful power delivered to the bricks.',
    chips: {
      input: { hint: 'The mains also supplies the heating. Which measurements refer to the bricks alone?' },
      perSecond: { hint: '0.67 m is a one-second rise. Match the full height to the full time.' },
      perMetre: { hint: 'That is how long one metre takes. How far did the pallet rise during the run?' },
    },
    why: 'The bricks gain 120 × 9.81 × 8.0 = 9417.6 J. Spreading that gain over 12 s gives 784.8 W ≈ 785 W. The higher mains reading also includes heating.',
  },
  'power/efficient': {
    kind: 'build',
    prompt: 'The same winch takes 1200 W from the mains. Which two readings give its efficiency?',
    chips: { heat: { hint: 'Heating is the unwanted transfer. The denominator must include both transfers.' } },
    why: 'Use the unrounded useful power: 784.8 ÷ 1200 = 0.654 = 65.4%. For every 100 J supplied, the load gains 65.4 J and the motor heats by 34.6 J.',
  },
  'power/why-cube': {
    kind: 'order',
    prompt: 'Kira rides the same route at double speed. Rebuild the argument for the change in power against drag.',
    steps: {
      drag: { text: 'Substitute 2v in D = kv². The new drag is 4D.' },
      steady: { text: 'At steady speed, the drive must balance that 4D.' },
      far: { text: 'This force now acts through twice the distance each second.' },
      eight: { text: 'Work per second therefore grows by 4 × 2 = 8.' },
    },
    hint: 'How do drag and distance per second change?',
    why: 'Each metre costs four times as much energy. Kira rides twice as far each second. She needs 4 × 2 = 8 times the power: P = Dv = kv³. The same trip costs four times the energy in half the time.',
  },
  'power/p-graph': {
    kind: 'graphPick',
    prompt: 'At steady speed v, Kira faces drag D = kv². Which graph fits the power needed to keep moving?',
    graphs: {
      A: { hint: 'A straight line would fit a constant drag. What happens to D as speed increases?' },
      C: { hint: 'This curve follows the drag force. For power, how does the distance travelled each second change too?' },
    },
    why: 'At half speed, drag falls to a quarter and the distance each second halves. Check the halfway reading: 686 W ÷ 8 = 85.75 W. The relation is P = Dv = kv³.',
  },
  'power/hook-again': {
    kind: 'build',
    prompt: 'At 12 m s⁻¹, Kira faces 36.0 N of drag. Calculate the mechanical power she needs to maintain that speed.',
    choose: 'The driving force F balances drag. Which equation gives the required power?',
    chips: {
      oldF: { hint: '9 N is the drag before the speed doubles. Read the new force arrow.' },
      oldV: { hint: 'This speed belongs to the first ride. Use the speed that goes with 36 N of drag.' },
    },
    why: 'At 12 m s⁻¹ the rider works against 36 N over 12 m each second. That is 432 J per second, or 432 W. The check is 8 × 54 W = 432 W.',
  },
  'power/car': {
    kind: 'build',
    prompt: 'The car holds 25 m s⁻¹ on level ground. Use the engine readings to find the total resistive force in kN.',
    chips: {
      input: { hint: 'The engine heats up too. Which power reaches the tyres?' },
      kmh: { hint: '90 is the speed in kilometres per hour. Which reading uses seconds?' },
      field: { hint: 'There is no change in height. Consider how the wheels supply energy on level ground.' },
    },
    why: 'Every second the wheels deliver 30000 J over 25 m. That gives 30000 ÷ 25 = 1200 N, or 1.20 kN. Resistance matches the drive because the speed is steady.',
  },
  'power/max-eff': {
    kind: 'order',
    prompt: 'An advert promises 110% efficiency. A cycle has positive input I and no change in stored energy. Show the problem with this claim.',
    steps: {
      cons: { text: 'By conservation of energy, total output equals I.' },
      sum: { text: 'Split that output: useful U + other transfers O = I.' },
      waste: { text: 'Here O ≥ 0, so U = I − O ≤ I.' },
      less: { text: 'Divide this bound by I: efficiency U ÷ I ≤ 1.' },
    },
    hint: 'Could the total energy left for non-useful transfers be negative?',
    why: 'With 100 J supplied and no change in storage, 110 J of useful output would require −10 J of other output. That is impossible. A machine that draws on a battery has another input to count.',
  },
  'power/lift-power': {
    kind: 'choice',
    prompt: 'A load rises at constant speed. Which expression measures the rate at which it gains GPE?',
    options: {
      mv: { hint: 'Mass times speed measures momentum. Which force does the cable balance?' },
      wh: { hint: 'That gives joules. How do you get joules per second?' },
      wOverV: { hint: 'Would a slower lift deliver more useful energy each second?' },
    },
    why: 'The load gains mgh in time t. Since h ÷ t = v, the rate is mgv: weight × speed. Doubling the speed would double the energy gained in one second.',
  },
  'power/crane': {
    kind: 'examCard',
    context: 'The crane lifts at steady speed. Read the meter, load and timer. Take g = 9.81 N kg⁻¹.',
    parts: {
      a: { why: 'Raising the load transfers 400 × 9.81 × 6.0 = 23544 J. In 8.0 s that gives 2943 W ≈ 2.94 kW. The larger reading belongs to the supply.' },
      b: { why: 'Use 2943 W ÷ 5000 W = 0.5886 ≈ 58.9%. Rounding first to 2.94 kW gives 58.8%. Check with energies: 23544 J out of 40000 J in.' },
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
  // Four major readings fit the short landscape chart shown inside a 320 pt
  // portrait question. The underlying ranges, curve points and grades stay intact.
  const y = { ...fig.y, tick: energy ? 60 : 175 };
  return { ...graph, fig: { ...fig, y, measured: true as const, description } };
}

/** For lesson, Practice (before the shuffle salt), and breakdown display only. */
export function energyDisplay<T extends Screen>(lessonId: string, screen: T): T {
  const key = lessonId + '/' + screen.id;
  const edit = copy[key];
  const fig = observations[key];
  if (!edit || edit.kind !== screen.kind) return screen;
  if (edit.kind === 'explore') {
    if (screen.kind !== 'explore') return screen;
    const q = screen.question;
    return {
      ...screen,
      ...(edit.instruction ? { instruction: edit.instruction } : {}),
      ...(edit.focus && screen.fig.kind === 'platform' ? { fig: { ...screen.fig, focus: edit.focus } } : {}),
      question: { ...q, prompt: edit.prompt, options: rows(q.options, edit.options) },
    };
  }
  if (edit.kind === 'examCard') {
    if (screen.kind !== 'examCard') return screen;
    return {
      ...screen,
      ...(fig ? { fig } : {}),
      context: edit.context ?? screen.context,
      parts: screen.parts.map(part => partCopy(part, edit.parts[part.id])),
    };
  }
  const visible = { ...screen, ...(fig ? { fig } : {}) };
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
