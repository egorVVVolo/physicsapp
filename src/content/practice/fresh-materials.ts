import { extensionFor, hookeForce, seriesStiffness, stiffness, stiffnessFromPair } from '../../physics/springs.ts';
import { circleArea } from '../../physics/young.ts';
import { rounded } from '../../physics/motion-lab.ts';
import { author, type FreshItem } from './motion/fresh-author.ts';

const spring = author('hooke');
const young = author('young');
const graph = author('material-graphs');
const energy = author('strain-energy');

const lengths = [{ label: '2 N', value: 14 }, { label: '6 N', value: 18 }] as const;
const trayK = stiffnessFromPair(2, lengths[0].value / 100, 6, lengths[1].value / 100);
const seriesK = seriesStiffness(stiffness(6, 0.02), stiffness(6, 0.03));
const unload = [[0, 0], [2, 8], [5, 12], [2, 0]] as const;
const loading = [[0, 0], [0.2, 20], [0.4, 30]] as const;
const work = loading.slice(1).reduce((sum, [x, force], i) => {
  const [start, previous] = loading[i];
  return sum + (force + previous) * (x - start) / 2;
}, 0);

export const materialsItems: readonly FreshItem[] = [
  spring('spring-duel', {
    family: 'balanced-scale', title: 'Tug of war', representation: 'reasoning',
    mistake: 'net-force-as-tension',
    prompt: 'Two friends pull opposite ends of a spring scale with 5 N each. It stays still. What does it read?',
    options: [
      ['0 N', 'The net force is zero, but is the spring slack?'],
      ['5 N'],
      ['10 N', 'Look at just one end. What pull does the spring balance there?'],
    ], right: 1,
    hint: 'Imagine replacing one friend with a hook on a wall.',
    feedback: 'A spring scale measures tension.',
    why: 'At either end the spring balances one 5 N pull. It reads 5 N even though the forces on the whole scale cancel.',
  }),
  spring('spring-parcel', {
    family: 'weigh-extra-load', title: 'Weigh the parcel', representation: 'word',
    mistake: 'include-tray-weight',
    visual: { kind: 'bars', unit: 'cm', entries: lengths, result: '7 N added' },
    prompt: 'A linear spring is 21 cm long with a 2 N tray and a parcel. What does the parcel weigh in N?',
    value: rounded(hookeForce(trayK, (21 - lengths[0].value) / 100)), unit: 'N',
    cues: [
      [9, 'That includes the empty tray. The question asks for the parcel alone.'],
      [3, 'The 6 N reading is a calibration point. The empty tray weighs 2 N.'],
      [21, 'The spring already has a length before you add the parcel.'],
    ],
    hint: 'How much longer does the spring get for each extra newton?',
    feedback: 'Use the empty tray as the starting point.',
    why: 'Adding 4 N takes the length from 14 to 18 cm: 1 N per cm. With just the tray it is 14 cm. The extra 7 cm needs 7 N.',
  }),
  spring('spring-chain', {
    family: 'series-stretch', title: 'Spring chain', representation: 'word',
    mistake: 'sharing-series-force',
    prompt: 'At 6 N, two light linear springs stretch 2 cm and 3 cm. Join them end to end. Total stretch at 12 N in cm?',
    value: rounded(extensionFor(12, seriesK) * 100), unit: 'cm',
    cues: [
      [5, 'The end-to-end springs carry the same pull. They do not split the load.'],
      [4, 'That covers the first spring. The second stretches too.'],
      [6, 'That covers the second spring. Include the first one too.'],
    ],
    hint: 'What tension passes through the join?',
    feedback: 'In series the tensions match and the extensions add.',
    why: 'Each spring carries 12 N, twice the original load. Their extensions double to 4 cm and 6 cm, giving 10 cm in all.',
  }),

  young('young-pads', {
    family: 'shortening-strain', title: 'Two rods', representation: 'reasoning',
    mistake: 'shortening-as-strain',
    visual: { kind: 'bars', unit: 'mm', entries: [{ label: 'A', value: 1 }, { label: 'B', value: 4 }], result: 'A: 0.1%, B: 0.2%' },
    prompt: 'Rods A (1 m) and B (2 m) shorten as shown at equal stress in the linear range. Compare their values of E.',
    options: [
      ['B is twice A', 'At equal stress, the rod with greater strain has the smaller modulus.'],
      ['A is four times B', 'Compare shortening per metre. The rods start at different lengths.'],
      ['A is twice B'],
    ], right: 2,
    hint: 'How many millimetres does each metre of rod lose?',
    feedback: 'At equal stress, half the strain means twice the modulus.',
    why: 'A loses 1 mm per metre and B loses 2 mm per metre. A has half the strain at the same stress, so its modulus is twice B’s.',
  }),
  young('young-fibre', {
    family: 'stress-to-length', title: 'Stretch a fibre', representation: 'word',
    mistake: 'strain-as-extension',
    prompt: 'A 2 m fibre has E = 50\u00a0GPa. Find its extension in mm at a stress of 50\u00a0MPa in the linear range.',
    value: 2000 * (50e6 / 50e9), unit: 'mm',
    cues: [
      [0.002, 'Multiply strain by the original length in millimetres.'],
      [1, 'That would be the stretch of a one-metre fibre.'],
      [2000, 'A gigapascal is a thousand megapascals. Match the prefixes first.'],
    ],
    hint: 'Express stress and modulus in MPa, then divide stress by modulus.',
    feedback: 'Strain tells you the fraction of the original length gained.',
    why: '50\u00a0GPa is 50,000\u00a0MPa. The strain is 50 ÷ 50,000 = 0.001. One thousandth of 2000 mm is 2 mm.',
  }),
  young('young-calipers', {
    family: 'diameter-area-bias', title: 'Fix the lab result', representation: 'word',
    mistake: 'diameter-as-radius',
    prompt: 'Sam got E = 30\u00a0GPa for a wire but used its diameter as the radius in πr². Find the corrected E in GPa.',
    value: 30 * (circleArea(2) / circleArea(1)), unit: 'GPa',
    cues: [
      [60, 'The radius was doubled. The area formula squares it.'],
      [7.5, 'The area used was too large. Would that make the calculated stress too high or too low?'],
      [30, 'The strain stays the same, but the area changes the stress.'],
    ],
    hint: 'Trace the error through area, then force divided by area.',
    feedback: 'An overestimated area gives an underestimated modulus.',
    why: 'Sam doubled the radius, making the area four times too big. Stress and E came out a quarter of their true values. E = 4 × 30 = 120\u00a0GPa.',
  }),

  graph('graph-pad', {
    family: 'nonlinear-recovery', title: 'Foam pad', representation: 'reasoning',
    mistake: 'elastic-means-linear',
    prompt: 'A pad compresses 2 mm at 1 N and 5 mm at 2 N. It springs fully back. What does the test show?',
    options: [
      ['Elastic but not proportional'],
      ['Plastic deformation', 'Look for a permanent change once the force is removed.'],
      ['It obeys Hooke’s law', 'If the force doubles, what would proportional compression look like?'],
    ], right: 0,
    hint: 'Check recovery and proportionality separately.',
    feedback: 'A material can recover fully without following Hooke’s law.',
    why: 'The pad returns to its original shape, so the change is elastic. Doubling 2 mm would give 4 mm, but the pad compresses 5 mm.',
  }),
  graph('graph-return', {
    family: 'recovered-length', title: 'How much came back?', representation: 'word',
    mistake: 'residual-as-recovered',
    visual: { kind: 'extension', unit: 'mm', points: unload, result: '3 mm recovered' },
    prompt: 'A strip follows the dashed line as the load comes off. How much extension does it recover in mm?',
    value: unload[2][0] - unload[3][0], unit: 'mm',
    cues: [
      [2, 'That is the extension left behind. How far did the strip move back?'],
      [5, 'That is the maximum stretch. The strip stays a little longer than it started.'],
      [0, 'The force ends at zero. Follow the change along the horizontal axis.'],
    ],
    hint: 'Compare the horizontal positions at the ends of the dashed line.',
    feedback: 'Recovered extension is the change during unloading.',
    why: 'At peak load the extension is 5 mm. With no force left, 2 mm remains. The strip recovers 5 − 2 = 3 mm.',
  }),
  graph('graph-fracture', {
    family: 'engineering-break-force', title: 'The last reading', representation: 'word',
    mistake: 'peak-as-break',
    prompt: 'A wire of original area 2 mm² peaks at 300\u00a0MPa and breaks at 250\u00a0MPa engineering stress. Breaking force in N?',
    value: 250e6 * 2e-6, unit: 'N',
    cues: [
      [600, 'That was the peak force. The stress had fallen before the wire broke.'],
      [125, 'Stress is force divided by area. Which operation gives the force back?'],
      [250, 'That is the stress in N/mm². What is the original area?'],
    ],
    hint: '1\u00a0MPa is 1 N per mm². Use the stress at the instant of fracture.',
    feedback: 'The highest stress and the breaking stress can differ.',
    why: 'Engineering stress uses the original area. At fracture the force is 250 N/mm² × 2 mm² = 500 N.',
  }),

  energy('elastic-equal', {
    family: 'equal-stored-energy', title: 'Same energy', representation: 'reasoning',
    mistake: 'linear-extension-energy',
    prompt: 'Two linear springs store equal energy. B is four times as stiff as A. Compare their extensions.',
    options: [
      ['A stretches four times as far', 'That would match the forces. Here it is the energies that match.'],
      ['A stretches twice as far'],
      ['B stretches twice as far', 'If B were stiffer and stretched further, could its energy stay the same?'],
    ], right: 1,
    hint: 'In ½kx², what must happen to x² when k quadruples?',
    feedback: 'Stored energy depends on the square of extension.',
    why: 'B has four times the stiffness, so it needs a quarter of A’s squared extension. B stretches half as far as A.',
  }),
  energy('elastic-stretch', {
    family: 'preloaded-work', title: 'An extra pull', representation: 'word',
    mistake: 'preload-ignored',
    prompt: 'A linear spring’s force rises from 20 N to 40 N over 20 cm of extra stretch. Find the extra energy stored in J.',
    value: (40 ** 2 - 20 ** 2) / (2 * stiffness(40 - 20, 0.2)), unit: 'J',
    cues: [
      [2, 'The spring was already pulling with 20 N when the extra stretch began.'],
      [8, 'The force only reaches 40 N at the end. Use its average over the stretch.'],
      [600, 'Convert the extra stretch to metres before multiplying by force.'],
    ],
    hint: 'The force rises steadily. What is its average over just this stretch?',
    feedback: 'Count the work done against the starting force too.',
    why: 'Halfway between 20 N and 40 N is 30 N. The extra stretch is 0.20 m, so the extra energy is 30 × 0.20 = 6 J.',
  }),
  energy('elastic-lost', {
    family: 'loading-minus-return', title: 'The strap test', representation: 'word',
    mistake: 'work-as-loss',
    visual: { kind: 'extension', unit: 'm', points: loading, shade: true, result: '7 J put in' },
    prompt: 'A strap stretches as shown and gives back 4 J on release. How much energy is not recovered, in J?',
    value: rounded(work - 4), unit: 'J',
    cues: [
      [7, 'That is the work put in. Some comes back on release.'],
      [2, 'The line bends at 0.2 m. A single triangle misses part of the area.'],
      [4, 'That is the energy returned. Compare it with the work put in.'],
    ],
    hint: 'Find the area under each straight section, then account for the release.',
    feedback: 'The gap between work in and energy returned is the loss.',
    why: 'The first 0.2 m averages 10 N and the next 0.2 m averages 25 N. That gives 2 + 5 = 7 J in. The loss is 7 − 4 = 3 J.',
  }),
];
