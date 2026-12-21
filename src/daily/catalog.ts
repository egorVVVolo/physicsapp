export type DailyLabPick = 0 | 1 | 2;

type ChoiceText = readonly [string, string, string];
type Lane = Readonly<{
  label: string;
  /** Given condition, safe to show before checking. */
  condition: string;
  /** Non-negative observation for drawing two readings on one scale. */
  amount: number;
  /** Observation with unit, only shown after checking. */
  reading: string;
}>;

export type DailyLab = Readonly<{
  id: string;
  topic: string;
  title: string;
  /** Original problem. Include all the givens in text as well as in the visual. */
  setup: string;
  prompt: string;
  options: ChoiceText;
  correct: DailyLabPick;
  /** Short, choice-specific feedback for the result, not a pre-check hint. */
  cues: ChoiceText;
  /** What changed, stayed the same or was measured. */
  evidence: string;
  /** Explain the result's underlying rule, not just its numbers. */
  why: string;
  visual: Readonly<{ kind: 'comparison'; quantity: string; lanes: readonly [Lane, Lane] }>;
}>;

/** An eight-experiment pilot, with original ungraded comparisons across Unit 1. */
export const DAILY_LABS: readonly DailyLab[] = [
  {
    id: 'sticky-or-springy',
    topic: 'Momentum',
    title: 'Stick or bounce?',
    setup: 'Two 0.20 kg balls hit a wall at 3 m/s. Ball A sticks. Ball B rebounds at 3 m/s.',
    prompt: 'Whose momentum changes by more?',
    options: ['A: the one that sticks', 'B: the one that rebounds', 'Same for both'],
    correct: 1,
    cues: [
      'Stopping brings the momentum to zero. B goes past zero in the opposite direction.',
      'B reverses direction, so the change is larger.',
      'Their starting momentum matches. Their final momentum does not.',
    ],
    evidence: 'A goes from +3 to 0 m/s. B goes from +3 to −3 m/s. B’s velocity changes by 6 m/s in magnitude, twice A’s.',
    why: 'Momentum has direction. Subtract the starting momentum from the final momentum before comparing magnitudes.',
    visual: { kind: 'comparison', quantity: 'Size of momentum change', lanes: [
      { label: 'Ball A', condition: 'Sticks', amount: 0.6, reading: '0.60 kg·m/s' },
      { label: 'Ball B', condition: 'Rebounds', amount: 1.2, reading: '1.20 kg·m/s' },
    ] },
  },
  {
    id: 'deeper-dive',
    topic: 'Fluids',
    title: 'Deeper dive',
    setup: 'A 10 cm cube is held fully underwater. Its top is 3 cm below the surface in trial A and 8 cm below in B.',
    prompt: 'When is the upward push from the water (upthrust) greater?',
    options: ['A: closer to the surface', 'B: deeper in the tank', 'Same in both'],
    correct: 2,
    cues: [
      'The cube stays fully underwater, so bringing it up does not expose more of it.',
      'Pressure rises at both the top and the bottom. Their pressure difference stays the same.',
      'Moving the submerged cube does not change how much water it displaces.',
    ],
    evidence: 'Each time the cube displaces 1 L of water. Its upthrust is about 10 N in either position.',
    why: 'Upthrust equals the weight of the displaced fluid. Only the depth changed, not the volume submerged or the fluid.',
    visual: { kind: 'comparison', quantity: 'Upthrust (approx.)', lanes: [
      { label: 'Trial A', condition: 'Top 3 cm below', amount: 10, reading: '10 N' },
      { label: 'Trial B', condition: 'Top 8 cm below', amount: 10, reading: '10 N' },
    ] },
  },
  {
    id: 'longer-lever',
    topic: 'Moments',
    title: 'A longer lever',
    setup: 'Pull A is 6 N at right angles to a lever 20 cm from the pivot. Pull B is 6 N at 30° to the lever 40 cm from the pivot.',
    prompt: 'Which pull turns the lever harder?',
    options: ['A: right-angle pull', 'B: farther-out pull', 'Same turning strength'],
    correct: 2,
    cues: [
      'A uses the full force to turn, but B applies its turning component twice as far out.',
      'B has a longer lever, but part of its force acts along the lever and cannot turn it.',
      'B gains distance but loses the same factor in the force at right angles to the lever.',
    ],
    evidence: 'A uses 6 N × 0.20 m. B’s force across the lever is 6 sin 30° = 3 N, giving 3 N × 0.40 m. Both make 1.2 N·m.',
    why: 'Only the part of the force perpendicular to the lever contributes. A longer lever can be offset by pulling at a shallower angle.',
    visual: { kind: 'comparison', quantity: 'Size of turning effect', lanes: [
      { label: 'Pull A', condition: '20 cm · 90°', amount: 1.2, reading: '1.2 N·m' },
      { label: 'Pull B', condition: '40 cm · 30°', amount: 1.2, reading: '1.2 N·m' },
    ] },
  },
  {
    id: 'crate-will-not-budge',
    topic: 'Forces',
    title: 'The crate won’t budge',
    setup: 'A crate stays still when pulled horizontally. The pull is 10 N in trial A and 20 N in B. Static friction can reach 30 N.',
    prompt: 'How much friction acts in each trial?',
    options: ['A: 10 N; B: 20 N', '30 N in both', '0 N in both'],
    correct: 0,
    cues: [
      'Friction matches each pull, staying below its limit in both trials.',
      '30 N is the most the floor can supply, not the force it always supplies.',
      'The crate does not slide, but static friction still acts against the pull.',
    ],
    evidence: 'The pull and friction balance in each trial: 10 N against 10 N in A, and 20 N against 20 N in B.',
    why: 'At rest the crate’s resultant force is zero. Static friction matches the horizontal pull up to its limit.',
    visual: { kind: 'comparison', quantity: 'Friction opposing the pull', lanes: [
      { label: 'Trial A', condition: '10 N pull', amount: 10, reading: '10 N' },
      { label: 'Trial B', condition: '20 N pull', amount: 20, reading: '20 N' },
    ] },
  },
  {
    id: 'angled-tow',
    topic: 'Energy',
    title: 'Two ways to tow',
    setup: 'A box slides 2 m horizontally. Rope A pulls straight ahead with 6 N. Rope B pulls 60° above the path with 6 N.',
    prompt: 'Which rope does more work on the box?',
    options: ['A: pull straight ahead', 'B: pull at an angle', 'Same for both ropes'],
    correct: 0,
    cues: [
      'A’s entire pull is along the box’s displacement.',
      'B also pulls upward, but the box does not move upward.',
      'Equal force and distance are not enough. Compare the part of each force along the path.',
    ],
    evidence: 'A’s forward pull is 6 N; B’s is 6 cos 60° = 3 N. Over 2 m they do 12 J and 6 J of work.',
    why: 'Work depends on displacement along the line of force. Equivalently, multiply the distance by the force component along the path.',
    visual: { kind: 'comparison', quantity: 'Work done by the rope', lanes: [
      { label: 'Rope A', condition: '6 N · level', amount: 12, reading: '12 J' },
      { label: 'Rope B', condition: '6 N · 60° up', amount: 6, reading: '6 J' },
    ] },
  },
  {
    id: 'double-stretch',
    topic: 'Materials',
    title: 'Double the stretch',
    setup: 'Stretch a spring 10 cm in trial A and 20 cm in trial B. Both extensions are within its Hooke’s law range.',
    prompt: 'How much energy does B store compared with A?',
    options: ['2 times as much', '4 times as much', '8 times as much'],
    correct: 1,
    cues: [
      'The extension doubles, but the final force doubles too.',
      'Doubling both the width and height of a triangle makes its area four times as big.',
      'The force–extension diagram is a triangle, so the area gets two factors of two, not three.',
    ],
    evidence: 'For a 100 N/m spring, the force–extension area is 0.50 J at 10 cm and 2.00 J at 20 cm.',
    why: 'Stored energy is the area under the force–extension graph. Both the base (extension) and height (force) double.',
    visual: { kind: 'comparison', quantity: 'Example stored energy', lanes: [
      { label: 'Trial A', condition: '10 cm extension', amount: 0.5, reading: '0.50 J' },
      { label: 'Trial B', condition: '20 cm extension', amount: 2, reading: '2.00 J' },
    ] },
  },
  {
    id: 'ledge-launch',
    topic: 'Motion',
    title: 'Off the same ledge',
    setup: 'Two balls launch horizontally from the same 5 m ledge. A leaves at 2 m/s and B at 6 m/s. Ignore air resistance.',
    prompt: 'Which ball hits the level ground first?',
    options: ['Both land together', 'A: the slower ball', 'B: the faster ball'],
    correct: 0,
    cues: [
      'Both start with zero vertical speed and fall the same height.',
      'Less horizontal distance does not shorten the fall; the ground is level.',
      'B travels farther sideways. It does not get a head start downward.',
    ],
    evidence: 'Both fall for about 1 s. In that time A moves about 2 m sideways and B about 6 m sideways.',
    why: 'Gravity changes the vertical velocity only. Starting with the same vertical velocity at the same height gives the same fall time.',
    visual: { kind: 'comparison', quantity: 'Time to reach the ground (approx.)', lanes: [
      { label: 'Ball A', condition: '2 m/s sideways', amount: 1, reading: '1 s' },
      { label: 'Ball B', condition: '6 m/s sideways', amount: 1, reading: '1 s' },
    ] },
  },
  {
    id: 'thick-liquid',
    topic: 'Drag',
    title: 'Same bead, thicker liquid',
    setup: 'A bead settles at 4 mm/s in liquid A. B has the same density and twice the viscosity. Stokes’ law applies.',
    prompt: 'How fast does the bead settle in B compared with A?',
    options: ['At the same speed', 'Half as fast', 'Twice as fast'],
    correct: 1,
    cues: [
      'The force needed for balance stays the same, not the speed needed to produce that drag.',
      'In the thicker liquid, half the speed makes the same drag as before.',
      'At the old speed the thicker liquid would already produce too much drag.',
    ],
    evidence: 'The terminal speed is 4 mm/s in A and 2 mm/s in B. At these speeds the drag is the same in both.',
    why: 'Weight and upthrust are unchanged, so the drag that balances them is unchanged. For the same bead, drag is proportional to viscosity × speed.',
    visual: { kind: 'comparison', quantity: 'Terminal speed', lanes: [
      { label: 'Liquid A', condition: 'Original viscosity', amount: 4, reading: '4 mm/s' },
      { label: 'Liquid B', condition: 'Twice the viscosity', amount: 2, reading: '2 mm/s' },
    ] },
  },
];
