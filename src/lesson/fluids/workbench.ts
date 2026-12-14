// Retrieval during a reading step. This is deliberately separate from the
// practice bank: a prediction never changes a previous answer, grade or streak.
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
    observation: 'A 120 g box floats half under. Its straight sides enclose 240 cm³. Add 60 g. Water density: 1 g/cm³.',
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
    observation: 'The bead moves down at 2 cm/s. The liquid flows down at 3 cm/s. Both speeds are measured from the bench.',
    guide: 'Imagine riding with the liquid for one second.',
    choices: [
      choice('up', 'Up', 'A camera on the bench sees the bead fall. Would a camera in the faster current see it fall too?'),
      choice('down', 'Down'),
      choice('none', 'No drag', 'The directions match. Do the speeds match?'),
    ],
    result: 'Drag points down',
    working: 'The liquid overtakes the bead by 1 cm each second. In the liquid’s frame the bead rises, so drag pushes it down.',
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
    guide: 'F = 6πηrv. Use metres for the radius r and m/s for v. 1 N = 10⁶ μN.',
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

export function draftFraction(value: string) {
  const support = value === 'loaded' ? 120 + 60 : value === 'cargo' ? 60 : 120;
  return support / 240;
}

type Check = { status: 'invalid' | 'retry' | 'right'; message: string };
const retry = (message: string): Check => ({ status: 'retry', message });
const drag = stokesDrag(0.9, 0.0008, 0.005) * 1e6;

export function checkExperiment(name: Experiment, raw: string): Check {
  const sample = samples[name];
  const right: Check = { status: 'right', message: sample.result };
  if ('choices' in sample) {
    const picked = sample.choices.find(c => c.value === raw);
    if (!picked) return { status: 'invalid', message: 'Choose a prediction first.' };
    return picked.hint ? retry(picked.hint) : right;
  }
  const clean = raw.trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(clean)) {
    return { status: 'invalid', message: 'Enter the number only. You can use a decimal point or comma.' };
  }
  const n = Number(clean);
  if (name === 'density') {
    if (n === 800) return right;
    if (n === 0.8) return retry('That is in g cm⁻³. How many times larger is the number in kg m⁻³?');
    if (n === 40) return retry('You found the volume. Now divide mass by volume and convert to SI units.');
    return retry('Multiply all three lengths in cm. How many grams share each cubic centimetre?');
  }
  if (n.toFixed(1) === drag.toFixed(1)) return right;
  if (Math.abs(n - 2 * drag) < 0.2) return retry('Did you use the diameter? The radius is half that length.');
  if (Math.abs(n * 1e6 - drag) < 0.1) return retry('Your value is in newtons. Multiply by a million to get μN.');
  if (n > 1e4) return retry('Both the radius and speed use millimetres. Convert each to SI before multiplying.');
  return retry('Use half the diameter. Keep π on the calculator and round only after converting to μN.');
}
