// Retrieval during a reading step. This is deliberately separate from the
// practice bank: a prediction never changes a previous answer, grade or streak.
import { floatingDisplacement } from '../../physics/fluids.ts';
import { stokesDrag } from '../../physics/viscosity.ts';

const choice = (value: string, label: string, hint = '') => ({ value, label, hint });
export const samples = {
  density: {
    prompt: 'What is the density of this sealed block in kg m⁻³?',
    observation: 'Mass 32 g. The sides measure 5 cm, 4 cm and 2 cm.',
    guide: 'Use ρ = m ÷ V. One gram per cm³ is 1000 kg m⁻³.',
    unit: 'kg m⁻³', field: 'Density in kilograms per cubic metre',
    result: '800 kg m⁻³',
    working: 'V = 5 × 4 × 2 = 40 cm³. Average mass per cm³: 32 ÷ 40 = 0.8 g.',
  },
  upthrust: {
    prompt: 'How much water will spill out?',
    observation: 'The can starts full to the spout. A 6 cm tall block has a 5 cm × 4 cm base. Its bottom is 2 cm under water.',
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
    observation: 'Add 60 g to a sealed 120 g box. Its straight sides enclose 240 cm³. Water: 1 g/cm³.',
    choices: [
      choice('cargo', '¼ under', 'The load alone needs this much. Include the mass of its box.'),
      choice('empty', '½ under', 'That supports the empty box. What else has to stay afloat?'),
      choice('loaded', '¾ under'),
    ],
    result: 'Three quarters under',
    working: '120 + 60 = 180 g. The box displaces 180 cm³ of water. Its sides are straight, so 180 ÷ 240 gives the fraction of height under water.',
  },
  viscosity: {
    prompt: 'Which way does drag act on the bead?',
    observation: 'The bead and water both move down. The arrows compare their velocities at this instant.',
    guide: 'Switch views. Which way does the bead move relative to the water?',
    choices: [
      choice('up', 'Up', 'Try the water view. Which way does drag oppose that motion?'),
      choice('down', 'Down'),
      choice('none', 'No drag', 'The directions match. Do the speeds match?'),
    ],
    result: 'Drag points down',
    working: 'In the water view the bead is moving up at 1 cm/s. Drag opposes that motion, not its motion past the bench.',
  },
  flow: {
    prompt: 'Which sketch is impossible?',
    observation: 'Both sketches show streamlines in one plane at one instant. The fluid is moving at every marked point.',
    guide: 'A streamline points along the local velocity.',
    choices: [
      choice('A', 'A', 'A smooth turn is allowed. Look for a point with two different flow directions.'),
      choice('B', 'B'),
      choice('both', 'Both', 'A single direction can change from place to place. Can it split in two at the same spot?'),
    ],
    result: 'B gives two directions',
    working: 'The lines cross. One parcel of moving liquid cannot have two velocities at the same instant. In A the flow curves without crossing.',
  },
  stokes: {
    prompt: 'Find the drag in μN to one decimal place.',
    observation: 'A 1.6 mm diameter sphere moves at 5.0 mm/s through still oil. η = 0.90 Pa s. Assume creeping flow.',
    guide: 'F = 6πηrv. Use SI units, then convert: 1 N = 10⁶ μN.',
    unit: 'μN', field: 'Drag in micronewtons',
    result: '67.9 μN',
    working: 'Halve the diameter: r = 0.0008 m. Then 6π × 0.90 × 0.0008 × 0.005 = 0.00006786 N, or 67.9 μN.',
  },
};
export type Experiment = keyof typeof samples;

export function fluidExperiment(lesson: string, id: string): id is Experiment {
  return (lesson === 'density-upthrust' && (id === 'density' || id === 'upthrust' || id === 'floating'))
    || (lesson === 'viscosity' && (id === 'viscosity' || id === 'flow' || id === 'stokes'));
}

export type Extension = 'floating' | 'viscosity';
export type RaftTrial = 'empty' | 'cargo' | 'limit';
export type ReferenceFrame = 'bench' | 'water';

const hullGrams = 120;
const maxVolume = 240; // cm³
const waterDensity = 1000; // kg m⁻³
const cargoLimit = maxVolume * waterDensity / 1000 - hullGrams;

export function raftTrial(trial: string) {
  const grams = trial === 'limit' ? cargoLimit : trial === 'cargo' ? 60 : 0;
  const volume = floatingDisplacement((hullGrams + grams) / 1000, waterDensity) * 1e6;
  return { grams, volume, fraction: volume / maxVolume };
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

export const transfers = {
  floating: {
    link: 'Find the load limit',
    prompt: 'What cargo just brings the top to the waterline?',
    observation: 'Start with the same empty 120 g box. It can displace at most 240 cm³.',
    field: 'Total cargo in grams', unit: 'g',
    result: '120 g of cargo',
    working: 'At the limit, 240 cm³ of water supports 240 g in total. Subtract the 120 g box. There’s room for 120 g of cargo, counting from empty.',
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
};

type Check = { status: 'invalid' | 'retry' | 'right'; message: string };
const retry = (message: string): Check => ({ status: 'retry', message });
const drag = stokesDrag(0.9, 0.0008, 0.005) * 1e6;

function readPositive(raw: string): number | undefined {
  const clean = raw.trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) return;
  const value = Number(clean);
  if (Number.isFinite(value)) return value;
}

const invalidNumber: Check = { status: 'invalid', message: 'Enter the number only. You can use a decimal point or comma.' };

export function checkTransfer(name: Extension, raw: string): Check {
  const sample = transfers[name];
  const right: Check = { status: 'right', message: sample.result };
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
  if (Math.abs(n - 2 * drag) < 0.2) return retry('Did you use the diameter? The radius is half that length.');
  if (Math.abs(n * 1e6 - drag) < 0.1) return retry('Your value is in newtons. Multiply by a million to get μN.');
  if (Math.abs(n / 1000 - drag) < 0.1) return retry('One length still uses millimetres. Convert both r and v to SI.');
  if (n > 1e4) return retry('Convert the radius and speed from millimetres before multiplying.');
  return retry('Use half the diameter. Keep π on the calculator and round only after converting to μN.');
}
