// Retrieval during a reading step. This is deliberately separate from the
// practice bank: a prediction never changes a previous answer, grade or streak.
import { density, floatingDisplacement, RHO_WATER, submergedVolume } from '../../physics/fluids.ts';
import { stokesDrag } from '../../physics/viscosity.ts';

export const spillTarget = 70; // cm³
export function displacedCm3(depthCm: number) {
  return Math.round(1e6 * submergedVolume(0.05 * 0.04, 0.06, depthCm / 100));
}

const oil = 0.9; // Pa s
const referenceBead = { radius: 0.8, speed: 5 }; // mm and mm/s
const drag = stokesDrag(oil, referenceBead.radius / 1000, referenceBead.speed / 1000) * 1e6;
export const towReference = { ...referenceBead, force: drag };

const choice = (value: string, label: string, hint = '') => ({ value, label, hint });
export const samples = {
  density: {
    prompt: 'How dense is the block?',
    instrument: 'The balance reads 32 grams. The sides measure 5, 4 and 2 centimetres.',
    observation: 'Read the balance and use the sealed block’s outside dimensions.',
    guide: 'ρ = m ÷ V. 1 g/cm³ = 1000 kg/m³.',
    unit: 'kg m⁻³', field: 'Density in kilograms per cubic metre',
    result: '800 kg m⁻³',
    working: '5 × 4 × 2 = 40 cm³. Each cm³ has an average mass of 32 ÷ 40 = 0.8 g.',
    takeaway: 'A cubic metre holds a million cm³. That’s 800\u00a0000 g, or 800 kg.',
  },
  upthrust: {
    prompt: 'How much water spills?',
    instrument: 'A 6 centimetre tall block. The bottom 2 centimetres are under water.',
    observation: 'The can starts full to the spout. The block’s base is 5 cm × 4 cm.',
    choices: [
      choice('120', '120 cm³', 'That fills the whole block. Which part actually sits in the water?'),
      choice('40', '40 cm³'),
      choice('80', '80 cm³', 'That is the dry part. Count the centimetres below the waterline.'),
    ],
    result: '40 cm³ of water',
    working: 'Only the bottom 2 cm enter the water. That slice takes up 5 × 4 × 2 = 40 cm³.',
  },
  floating: {
    prompt: 'Where will the waterline settle after loading?',
    observation: 'The box has straight sides and a volume of 240 cm³. Water: 1 g/cm³.',
    choices: [
      choice('cargo', '¼ under', 'The load alone needs this much. Include the mass of its box.'),
      choice('empty', '½ under', 'That supports the empty box. What else has to stay afloat?'),
      choice('loaded', '¾ under'),
    ],
    result: '60 g aboard: ¾ under',
    working: '120 + 60 = 180 g, so the box displaces 180 cm³. Its straight sides put 180 ÷ 240 = ¾ of its height under water.',
  },
  viscosity: {
    prompt: 'Which way does drag act?',
    observation: 'Drag opposes the bead’s motion through the water. Try both views.',
    choices: [
      choice('up', 'Up', 'In the water view, which way does the bead move? Drag acts the other way.'),
      choice('down', 'Down'),
      choice('none', 'No drag', 'The directions match. Do the speeds match?'),
    ],
    result: 'Drag points down',
    working: 'The water overtakes the bead by 1 cm/s. Seen from the water, the bead moves up.',
  },
  flow: {
    prompt: 'Which sketch is impossible?',
    observation: 'These streamlines show one instant in a plane. Water moves everywhere shown.',
    guide: 'Each arrow follows the local flow.',
    choices: [
      choice('A', 'Bend', 'A smooth turn is allowed. Look for a point with two different flow directions.'),
      choice('B', 'Crossing'),
      choice('both', 'Both', 'A single direction can change from place to place. Can it split in two at the same spot?'),
    ],
    result: 'The crossing is impossible',
    working: 'A **streamline** shows the local direction. A crossing would give one drop two velocities at once.',
    takeaway: '**Laminar** layers slide. **Turbulent** eddies mix. The rule holds for both.',
  },
  stokes: {
    prompt: 'Drag in μN (1 decimal place)',
    instrument: 'The calliper measures a sphere with a diameter of 1.6 millimetres.',
    observation: 'The sphere moves at 5.0 mm/s through still oil. η = 0.90 Pa s. Assume creeping flow.',
    guide: 'F = 6πηrv in SI. 1 N = 10⁶ μN.',
    unit: 'μN', field: 'Drag in micronewtons',
    result: `${drag.toFixed(1)} μN`,
    working: 'Halve the diameter: r = 0.0008 m. Then 6π × 0.90 × 0.0008 × 0.005 ≈ 0.00006786 N, or 67.9 μN.',
  },
};
export type Experiment = keyof typeof samples;

// Measure the radius first. The same bead can also be solved by hand;
// switching the input quantity never changes the reference for the tow trial.
export const dragMeter = {
  ...samples.stokes,
  prompt: 'Set the drag meter',
  observation: 'The bead creeps through oil at 5.0 mm/s. η = 0.90 Pa s.',
  guide: 'Enter the radius in metres. The meter uses F = 6πηrv.',
  field: 'Radius in metres', unit: 'm',
};

export function fluidExperiment(lesson: string, id: string): id is Experiment {
  return (lesson === 'density-upthrust' && (id === 'density' || id === 'upthrust' || id === 'floating'))
    || (lesson === 'viscosity' && (id === 'viscosity' || id === 'flow' || id === 'stokes'));
}

export type Extension = keyof typeof transfers;
export type RaftTrial = 'empty' | 'cargo' | 'limit';
export type ReferenceFrame = 'bench' | 'water';

const hullGrams = 120;
const maxVolume = 240; // cm³
const waterDensity = RHO_WATER;
const cargoLimit = maxVolume * waterDensity / 1000 - hullGrams;

export function raftTrial(trial: string) {
  const grams = trial === 'limit' ? cargoLimit : trial === 'cargo' ? 60 : 0;
  const volume = floatingDisplacement((hullGrams + grams) / 1000, waterDensity) * 1e6;
  return { grams, volume, fraction: volume / maxVolume };
}

export function raftReading(trial: RaftTrial, applied: boolean) {
  const { grams, fraction } = raftTrial(trial);
  const next = trial === 'empty' && !applied ? ' The load above it has a mass of 60 grams.' : '';
  return `Empty box: ${hullGrams} grams. ${grams ? grams + ' grams aboard' : 'No cargo aboard'}. At rest, ${Math.round(100 * fraction)} percent of the box is under water.${next}`;
}

/** Instantaneous velocities, down positive. Changing camera never changes the
 * flow or drag. Changing the pump setting changes the water's velocity. */
export function currentTrial(frame: ReferenceFrame, extension: boolean, setting = '') {
  const bead = 2;
  const water = !extension ? 3 : setting === 'up' ? -2 : setting === 'match' ? 2 : 0;
  const origin = frame === 'water' ? water : 0;
  return { bead: bead - origin, water: water - origin,
    drag: bead === water ? 'none' : bead > water ? 'up' : 'down' } as const;
}

/** Same uniform bar. Cutting changes the sample size, not the material. */
export function waxSample(cut: boolean) {
  const parts = cut ? 3 : 1;
  return { grams: 54 / parts, cm3: 60 / parts };
}
const piece = waxSample(true);
const waxDensity = Math.round(density(piece.grams / 1000, piece.cm3 / 1e6));

// Two separate tracer releases. These are stored trajectories, never two
// simultaneous streamlines. SVG y increases downward; north is toward the top.
export const tracerPaths = {
  east: { from: { x: 27, y: 78 }, to: { x: 293, y: 78 } },
  north: { from: { x: 160, y: 133 }, to: { x: 160, y: 23 } },
} as const;

export const transfers = {
  density: {
    link: 'Cut a wax bar',
    prompt: 'Density of the small piece (kg/m³)?',
    observation: 'Cut one third off a uniform wax bar. Predict before weighing it.',
    choices: [300, 900, 2700].map(value => ({
      kind: 'density' as const, label: String(value), value: String(value), matches: value === waxDensity,
    })),
    result: 'Still 900 kg/m³',
    working: 'Both mass and volume shrink to one third. The ratio stays the same: 18 ÷ 20 = 0.9 g/cm³.',
  },
  flow: {
    link: 'Try a dye trail',
    prompt: 'Can the dye tracks cross?',
    observation: 'A camera traced a drop going right. Now the current flows up. Try a fresh drop.',
    choices: [
      { kind: 'flow' as const, label: 'Never', value: 'never', matches: false },
      { kind: 'flow' as const, label: 'Eddies only', value: 'eddies', matches: false },
      { kind: 'flow' as const, label: 'Yes, later', value: 'later', matches: true },
    ],
    result: 'Same spot, different times',
    working: 'The dashed line is a recording. The current at the ring pointed right first, then up. The drops never met.',
  },
  upthrust: {
    link: 'Aim for the mark',
    prompt: `Catch exactly ${spillTarget} cm³`,
    observation: 'How deep should the 5 cm × 4 cm base go? Start full each time.',
    choices: [2.5, 4.5, 3.5].map(depth => {
      const volume = displacedCm3(depth);
      return { kind: 'upthrust' as const, label: `${depth} cm`, value: String(depth), depth, volume,
        matches: volume === spillTarget };
    }),
    result: '3.5 cm below the surface',
    working: 'Each centimetre of depth spills 20 cm³. The dashed mark is 70 cm³, so the depth is 70 ÷ 20 = 3.5 cm.',
  },
  floating: {
    link: 'Find the load limit',
    prompt: 'What cargo just brings the top to the waterline?',
    observation: 'Empty box: 120 g. Full volume: 240 cm³. Water: 1 g/cm³.',
    field: 'Total cargo in grams', unit: 'g',
    result: '120 g of cargo',
    working: '240 cm³ supports 240 g. Subtract the empty box: 240 − 120 = 120 g of cargo.',
  },
  viscosity: {
    link: 'Try a different current',
    prompt: 'Set the pump so drag vanishes',
    observation: 'The bead is moving down at 2 cm/s. Adjust the current at this instant.',
    choices: [
      choice('up', 'Up at 2 cm/s', 'Opposite directions increase the relative speed. Compare the arrows in the water view.'),
      choice('still', 'Still water', 'The water is still, but the bead moves through it. Can both arrows match?'),
      choice('match', 'Down at 2 cm/s'),
    ],
    result: 'No motion through the water',
    working: 'Both move down at 2 cm/s. The bead is at rest in the water view, so there is no drag at this instant.',
  },
  stokes: {
    link: 'Match the drag',
    prompt: 'Match the drag',
    observation: 'Tow a bead half as wide through the same still oil. Pick its steady speed.',
    choices: [2.5, 10, 5].map(speed => {
      const radius = referenceBead.radius / 2;
      const force = stokesDrag(oil, radius / 1000, speed / 1000) * 1e6;
      return { kind: 'stokes' as const, label: `${speed} mm/s`, value: String(speed), radius, speed, force,
        matches: Math.abs(force - drag) < 1e-10 };
    }),
    result: 'Same drag at twice the speed',
    working: 'In 0.5 s the smaller bead travels twice as far. Half the radius and twice the speed keep r × v unchanged.',
  },
};

// Do not expose a reading on selection or carry over a previous measurement
// after an edit. A worked answer runs the matching setup, never a wrong guess.
export function submittedTrial(name: 'upthrust' | 'stokes' | 'flow' | 'density', raw: string, checked?: string, reveal = false) {
  const choices = transfers[name].choices;
  const trial = choices.find(c => c.value === checked);
  if (!trial) return;
  if (reveal) return choices.find(c => c.matches);
  if (raw === checked) return trial;
}

type Check = { status: 'invalid' | 'retry' | 'right'; message: string };
const retry = (message: string): Check => ({ status: 'retry', message });

function readPositive(raw: string): number | undefined {
  const clean = raw.trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return;
  const value = Number(clean);
  if (Number.isFinite(value)) return value;
}

const invalidNumber: Check = { status: 'invalid', message: 'Enter the number only. You can use a decimal point or comma.' };

export function checkMeterRadius(raw: string): Check {
  const radius = readPositive(raw);
  if (radius === undefined) return invalidNumber;
  const target = referenceBead.radius / 1000;
  if (radius === target) return { status: 'right', message: dragMeter.result };
  if (radius === referenceBead.radius) return retry('Right radius in mm. Divide by 1000 to enter metres.');
  if (radius === 2 * referenceBead.radius) return retry('That’s the diameter in mm. Halve it, then convert to metres.');
  if (radius === 2 * target) return retry(`${(2 * drag).toFixed(1)} μN uses the full diameter. Measure from the centre to one edge.`);
  if (radius === target / 2) return retry(`${(drag / 2).toFixed(1)} μN is too little. Did you halve the width twice?`);
  return retry('The jaws span two radii. Halve the reading once, then divide by 1000.');
}

export function checkTransfer(name: Extension, raw: string): Check {
  const sample = transfers[name];
  const right: Check = { status: 'right', message: sample.result };
  if (name === 'upthrust' || name === 'stokes' || name === 'flow' || name === 'density') {
    const trial = submittedTrial(name, raw, raw);
    if (!trial) return { status: 'invalid', message: 'Choose a setting first.' };
    if (trial.matches) return right;
    if (trial.kind === 'density') {
      return retry(trial.value === '300'
        ? 'Mass fell to a third. What about volume?'
        : 'Volume fell to a third. Did the mass stay at 54 g?');
    }
    if (trial.kind === 'flow') {
      return retry(trial.value === 'never'
        ? 'The first drop passed earlier. Did the drops actually meet?'
        : 'Both currents were smooth. What changed between releases?');
    }
    if (trial.kind === 'upthrust') {
      return retry(`${trial.volume} cm³. ` + (trial.volume < spillTarget
        ? 'You need 20 cm³ more. How much further should the 20 cm² base go?'
        : 'That’s 20 cm³ over. How much shallower should the 20 cm² base go?'));
    }
    return retry(`${trial.force.toFixed(1)} μN. ` + (trial.speed < towReference.speed
      ? 'Half the radius at half the speed gives one quarter of the drag.'
      : 'At the same speed, half the radius gives half the drag.'));
  }
  if (name === 'viscosity') {
    const picked = transfers.viscosity.choices.find(c => c.value === raw);
    if (!picked) return { status: 'invalid', message: 'Set the current first.' };
    return currentTrial('water', true, picked.value).drag === 'none' ? right : retry(picked.hint);
  }
  const value = readPositive(raw);
  if (value === undefined) return invalidNumber;
  if (value === cargoLimit) return right;
  if (value === maxVolume) return retry('That is the mass of box plus cargo. The box weighs 120 g on its own.');
  if (value === 60) return retry('That load brought the box three quarters under. What supports the extra load up to the top?');
  return retry('At the limit, all 240 cm³ are under water. Find the supported mass, then subtract the box.');
}

export function checkExperiment(name: Experiment, raw: string): Check {
  const sample = samples[name];
  const right: Check = { status: 'right', message: sample.result };
  if ('choices' in sample) {
    const picked = sample.choices.find(c => c.value === raw);
    if (!picked) return { status: 'invalid', message: 'Choose a prediction first.' };
    return picked.hint ? retry(picked.hint) : right;
  }
  const n = readPositive(raw);
  if (n === undefined) return invalidNumber;
  if (name === 'density') {
    if (n === 800) return right;
    if (n === 0.8) return retry('That is in g cm⁻³. How many times larger is the number in kg m⁻³?');
    if (n === 40) return retry('You found the volume. Now divide mass by volume and convert to SI units.');
    return retry('Multiply all three lengths in cm. How many grams share each cubic centimetre?');
  }
  if (n.toFixed(1) === drag.toFixed(1)) return right;
  if (Math.abs(n - drag) < 0.2) return retry('Close. Keep π until the end and round to one decimal place in μN.');
  if (Math.abs(n - 2 * drag) < 0.2) return retry('Did you use the diameter? The radius is half that length.');
  if (Math.abs(n * 1e6 - drag) < 0.1) return retry('Your value is in newtons. Multiply by a million to get μN.');
  if (Math.abs(n / 1000 - drag) < 0.1) return retry('One length still uses millimetres. Convert both r and v to SI.');
  if (n > 1e4) return retry('Convert the radius and speed from millimetres before multiplying.');
  return retry('Use half the diameter. Keep π on the calculator and round only after converting to μN.');
}
