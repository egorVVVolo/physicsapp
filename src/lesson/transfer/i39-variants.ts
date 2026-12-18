import type { QuickCheck } from '../../me/quickChecks.ts';

// A follow-up checks the same idea in a changed situation, not the same
// answer in another position. Only the bound Second look flow can select one;
// the public example catalogue, ordinary Quick checks and lesson marks do not.
const variants: Readonly<Record<string, Omit<QuickCheck, 'sources'>>> = {
  camera: {
    id: 'camera-recheck',
    action: 'Switch to the ferry’s view',
    prompt: 'A ferry moves west at 4 m/s. A drone flies east at 3 m/s. How does the drone move relative to the ferry?',
    options: ['7 m/s east', '1 m/s east', '7 m/s west'],
    correct: 0,
    hint: 'Take east as positive. What is the ferry’s signed velocity?',
    why: 'From the ferry, subtract the ferry’s velocity. The drone moves at +3 − (−4) = +7 m/s, so it travels east relative to the ferry.',
  },
  gradient: {
    id: 'gradient-recheck',
    action: 'Read a slope across zero',
    prompt: 'Velocity rises steadily from −4 m/s at 1 s to +8 m/s at 5 s. What is the acceleration?',
    options: ['+3 m/s²', '+1 m/s²', '+2 m/s²'],
    correct: 0,
    hint: 'How much does the velocity change between the two times?',
    why: 'Velocity changes by 8 − (−4) = 12 m/s. That takes 5 − 1 = 4 s, so the slope is +3 m/s².',
  },
  'five-photos': {
    id: 'five-photos-recheck',
    action: 'Time a swimmer from video stills',
    prompt: 'Four video stills taken 1 s apart show a swimmer moving from the 6 m mark to the 18 m mark. What is their average speed?',
    options: ['3 m/s', '6 m/s', '4 m/s'],
    correct: 2,
    hint: 'Count the gaps between stills, and subtract the two position readings.',
    why: 'Four stills span three 1 s gaps. The swimmer covers 18 − 6 = 12 m in 3 s, so their average speed is 4 m/s.',
  },
  lift: {
    id: 'lift-recheck',
    action: 'Weigh a crate in a cable car',
    prompt: 'A cable car accelerates upwards at 3 m/s². Its floor supports a 20 kg crate. What is the upward force on the crate? Use g = 10 m/s².',
    options: ['260 N', '140 N', '200 N'],
    correct: 0,
    hint: 'For the crate to accelerate upwards, is the floor’s upward push larger or smaller than the weight?',
    why: 'The upward resultant is 20 × 3 = 60 N. Weight pulls down with 200 N, so the floor pushes up with 200 + 60 = 260 N.',
  },
  'left-rebound': {
    id: 'left-rebound-recheck',
    action: 'Track a vertical bounce',
    prompt: 'A 2 kg ball hits the floor at 5 m/s and rebounds at 1 m/s. Take down as positive. What is its change in momentum?',
    options: ['−12 kg m/s', '+12 kg m/s', '−8 kg m/s'],
    correct: 0,
    hint: 'The ball reverses direction. Give the two velocities opposite signs.',
    why: 'Velocity goes from +5 to −1 m/s, a change of −6 m/s. Multiply by 2 kg to get −12 kg m/s.',
  },
  work: {
    id: 'work-recheck',
    action: 'Separate the two legs of a trip',
    prompt: 'A toolbox weighs 40 N. You lift it 2 m, then carry it 3 m horizontally. How much work does gravity do over the whole trip?',
    options: ['+80 J', '0 J', '−80 J'],
    correct: 2,
    hint: 'Gravity points down throughout. Compare its direction with each part of the movement.',
    why: 'Gravity opposes the upward 2 m movement, doing −40 × 2 = −80 J. It does no work along the horizontal leg.',
  },
  float: {
    id: 'float-recheck',
    action: 'Float a raft in brine',
    prompt: 'A 6 kg raft floats at rest in brine. A litre of brine has a mass of 1.2 kg. What volume does the raft displace?',
    options: ['7.2 litres', '6 litres', '5 litres'],
    correct: 2,
    hint: 'The displaced brine must weigh the same as the raft. How many litres have a mass of 6 kg?',
    why: 'Floating at rest means the upthrust equals the raft’s weight. It displaces 6 kg of brine, or 6 ÷ 1.2 = 5 litres.',
  },
  'spring-readings': {
    id: 'spring-readings-recheck',
    action: 'Compare two compression readings',
    prompt: 'A linear spring is 14 cm long under a 3 N load and 9 cm under 7 N. What is its stiffness?',
    options: ['0.8 N/m', '140 N/m', '80 N/m'],
    correct: 2,
    hint: 'Use the change in load and the change in length. Convert centimetres to metres.',
    why: 'An extra 7 − 3 = 4 N compresses it by 14 − 9 = 5 cm, or 0.05 m. Stiffness is 4 ÷ 0.05 = 80 N/m.',
  },
};

export function secondLookVariant(check: QuickCheck): QuickCheck | undefined {
  if (!Object.hasOwn(variants, check.id)) return;
  return { ...variants[check.id], sources: [...check.sources] };
}
