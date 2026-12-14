import { course } from '../content/course.ts';

// Read-only examples: opening a reference never creates a lesson attempt or awards a card.
// Each wrong choice is the specific alternative explained by the working.
export type FormulaEntry = {
  id: string;
  name: string;
  equation: [left: string, right: string] | [left: string, numerator: string, denominator: string];
  spoken: string;
  rule: string;
  question: string;
  options: [string, string];
  correct: 0 | 1;
  working: string;
  trap: string;
};

const byLevel: Record<string, FormulaEntry[]> = {
  motion: [
    {
      id: 'speed', name: 'Average speed', equation: ['Mean speed', 'distance', 'time'],
      spoken: 'Average speed equals total distance divided by total time.',
      rule: 'Count all metres travelled and all seconds, including stops.',
      question: 'A cyclist rides 90 m in 15 s, then waits 5 s. What is the average speed?',
      options: ['6 m/s', '4.5 m/s'], correct: 1,
      working: '90 ÷ (15 + 5) = 4.5 m/s',
      trap: '6 m/s is the riding speed. The clock kept running at the stop.',
    },
    {
      id: 'velocity', name: 'Final velocity', equation: ['v', 'u + at'],
      spoken: 'Final velocity equals initial velocity plus acceleration times time.',
      rule: 'For constant acceleration a, add a × t to the initial velocity u.',
      question: 'A cart starts at −6 m/s. After 4 s at +2 m/s², what is its velocity?',
      options: ['+2 m/s', '+14 m/s'], correct: 0,
      working: '−6 + 2 × 4 = +2 m/s',
      trap: 'The cart spends the first 3 s slowing down before it reverses.',
    },
    {
      id: 'area', name: 'Signed area', equation: ['s', '½(u + v)t'],
      spoken: 'Displacement equals half the sum of the initial and final velocities, times time.',
      rule: 'For a straight line on a velocity–time graph, use mean velocity times time.',
      question: 'Velocity falls steadily from +6 to −2 m/s in 4 s. What is the displacement?',
      options: ['10 m', '8 m'], correct: 1,
      working: '½ × (6 − 2) × 4 = 8 m',
      trap: 'It goes 9 m forward and 1 m back. Adding both lengths gives distance.',
    },
    {
      id: 'drop', name: 'Displacement', equation: ['s', 'ut + ½at²'],
      spoken: 'Displacement equals initial velocity times time plus half acceleration times time squared.',
      rule: 'Use constant acceleration on one axis. For a drop from rest, u is zero.',
      question: 'A key falls from rest. How far in 0.6 s? Ignore drag. Use g = 10 m/s².',
      options: ['3.6 m', '1.8 m'], correct: 1,
      working: '½ × 10 × 0.6² = 1.8 m',
      trap: 'The key reaches 6 m/s only at the end. Its mean speed is 3 m/s.',
    },
    {
      id: 'braking', name: 'Braking distance', equation: ['v²', 'u² + 2as'],
      spoken: 'Final velocity squared equals initial velocity squared plus twice acceleration times displacement.',
      rule: 'No time given? Use this for one stretch of constant acceleration a.',
      question: 'A bike brakes from 12 m/s to rest at −3 m/s². How far does it travel?',
      options: ['24 m', '48 m'], correct: 0,
      working: '(0 − 12²) ÷ (2 × −3) = 24 m',
      trap: 'It stops in 4 s. At a mean speed of 6 m/s, that is half of 48 m.',
    },
    {
      id: 'component', name: 'Vertical velocity', equation: ['v (up)', 'v cos θ'],
      spoken: 'Vertical velocity equals speed times the cosine of the angle from the upward vertical.',
      rule: 'Measure θ from straight up. The vertical component lies next to θ.',
      question: 'A ball leaves at 20 m/s, 30° from straight up. How fast is it rising?',
      options: ['17.3 m/s', '10 m/s'], correct: 0,
      working: '20 cos 30° ≈ 17.3 m/s',
      trap: '10 m/s is the horizontal part. It lies opposite the given angle.',
    },
  ],
  forces: [
    {
      id: 'resultant', name: 'Resultant force', equation: ['ΣF', 'ma'],
      spoken: 'The sum of forces equals mass times acceleration.',
      rule: 'For a fixed mass, add the forces on that body along one axis, with signs.',
      question: 'A 4 kg sled has pulls of 18 N right and 6 N left. How large is its acceleration?',
      options: ['4.5 m/s²', '3 m/s²'], correct: 1,
      working: '(18 − 6) ÷ 4 = 3 m/s²',
      trap: 'Only 12 N pushes the sled to the right once the forces are combined.',
    },
    {
      id: 'weight', name: 'Weight', equation: ['W', 'mg'],
      spoken: 'Weight equals mass times gravitational field strength.',
      rule: 'Multiply mass in kg by the local field strength g in N/kg to get weight in N.',
      question: 'A lunar sample has mass 750 g. What does it weigh where g = 1.6 N/kg?',
      options: ['1.2 N', '1200 N'], correct: 0,
      working: '0.750 × 1.6 = 1.2 N',
      trap: 'The sample keeps its mass. Convert grams to kilograms before multiplying.',
    },
    {
      id: 'lift', name: 'Scale in a lift', equation: ['R − mg', 'ma'],
      spoken: 'Support force minus weight equals mass times acceleration, with up positive.',
      rule: 'The floor pushes up with R. Weight pulls down. Take up as positive.',
      question: 'A 60 kg rider goes up but slows at 2 m/s². Find R with g = 10 m/s².',
      options: ['720 N', '480 N'], correct: 1,
      working: '60 × (10 − 2) = 480 N',
      trap: 'Slowing on the way up means acceleration points down. The scale reads low.',
    },
    {
      id: 'terminal', name: 'Terminal speed', equation: ['W', 'D + U'],
      spoken: 'At terminal speed, weight equals drag plus upthrust for a falling body.',
      rule: 'At a steady falling speed, drag D and upthrust U balance weight W.',
      question: 'A 2.4 N bead sinks steadily. Upthrust is 0.2 N. Find the drag.',
      options: ['2.4 N', '2.2 N'], correct: 1,
      working: '2.4 − 0.2 = 2.2 N',
      trap: 'Upthrust already supports 0.2 N. Drag balances the rest.',
    },
  ],
  'momentum-moments': [
    {
      id: 'momentum', name: 'Momentum', equation: ['p', 'mv'],
      spoken: 'Momentum equals mass times velocity.',
      rule: 'Choose a positive direction. Multiply mass in kg by signed velocity in m/s.',
      question: 'A 250 g ball travels west at 8 m/s. East is positive. What is its momentum?',
      options: ['−2 kg m/s', '+2 kg m/s'], correct: 0,
      working: '0.25 × (−8) = −2 kg m/s',
      trap: 'Mass × speed gives 2 kg m/s. West makes it negative here.',
    },
    {
      id: 'sticking', name: 'Sticking together', equation: ['v', 'total momentum', 'total mass'],
      spoken: 'Common velocity equals total starting momentum divided by total mass.',
      rule: 'Use for objects that stick with negligible external impulse.',
      question: 'Carts of 2 kg at +4 m/s and 1 kg at −2 m/s stick. Find their velocity.',
      options: ['+6 m/s', '+2 m/s'], correct: 1,
      working: '(2 × 4 − 1 × 2) ÷ 3 = +2 m/s',
      trap: 'Both carts share the 6 kg m/s, so divide by their combined mass.',
    },
    {
      id: 'moment', name: 'Turning effect', equation: ['M', 'Fd'],
      spoken: 'Moment equals force times the perpendicular distance to the line of action.',
      rule: 'Measure d from the pivot at right angles to the force line. Use metres.',
      question: 'A pull of 20 N acts at 30° to a 0.4 m spanner at its end. Find the moment.',
      options: ['4 N m', '8 N m'], correct: 0,
      working: '20 × 0.4 × sin 30° = 4 N m',
      trap: 'Only a pull at 90° uses the full handle length. Here d is 0.2 m.',
    },
    {
      id: 'balance', name: 'Balancing a beam', equation: ['ΣM', '0'],
      spoken: 'The sum of signed moments about the pivot is zero.',
      rule: 'Balance clockwise and anticlockwise moments about the same pivot.',
      question: 'A light seesaw has 12 N at 0.5 m left. What load balances it 0.2 m right?',
      options: ['12 N', '30 N'], correct: 1,
      working: '12 × 0.5 ÷ 0.2 = 30 N',
      trap: 'Both sides need 6 N m. A shorter arm needs a bigger force.',
    },
  ],
  energy: [
    {
      id: 'work', name: 'Work done', equation: ['W', 'Fs cos θ'],
      spoken: 'Work equals force times displacement times the cosine of the angle between them.',
      rule: 'For a constant force F, only its component along the displacement s does work.',
      question: 'A 50 N pull acts 60° above horizontal. Find its work over 3 m along a level floor.',
      options: ['75 J', '150 J'], correct: 0,
      working: '50 × 3 × cos 60° = 75 J',
      trap: 'The upward pull does no work here. Only 25 N acts along the motion.',
    },
    {
      id: 'kinetic', name: 'Kinetic energy', equation: ['KE', '½mv²'],
      spoken: 'Kinetic energy equals half the mass times speed squared.',
      rule: 'For motion at speed v in m/s, use the mass in kg to find energy in joules.',
      question: 'A 2 kg puck slides at 4 m/s. What is its kinetic energy?',
      options: ['32 J', '16 J'], correct: 1,
      working: '½ × 2 × 4² = 16 J',
      trap: '32 J is mv². Kinetic energy is half that value.',
    },
    {
      id: 'height', name: 'Potential energy', equation: ['ΔGPE', 'mgΔh'],
      spoken: 'Change in gravitational potential energy equals mass times field strength times vertical rise.',
      rule: 'For constant g, use the vertical rise Δh. A descent gives a negative change.',
      question: 'A 3 kg bag goes up a 5 m ramp, rising 2 m. Find its energy gain. Use g = 10 N/kg.',
      options: ['150 J', '60 J'], correct: 1,
      working: '3 × 10 × 2 = 60 J',
      trap: 'The ramp makes the route longer. It does not change the height gained.',
    },
    {
      id: 'power', name: 'Average power', equation: ['P', 'ΔE', 'Δt'],
      spoken: 'Average power equals energy transferred divided by elapsed time.',
      rule: 'Divide energy in joules by time in seconds. A watt is one joule per second.',
      question: 'A winch transfers 6 kJ in 30 s. What is its average power?',
      options: ['200 W', '0.2 W'], correct: 0,
      working: '6000 ÷ 30 = 200 W',
      trap: 'Dividing 6 kJ by 30 s gives 0.2 kW. The prefix still matters.',
    },
    {
      id: 'efficiency', name: 'Efficiency', equation: ['η', 'useful output', 'total input'],
      spoken: 'Efficiency is useful output divided by total input.',
      rule: 'Compare two energies or two powers. Multiply by 100 for a percentage.',
      question: 'A motor gives 180 W of useful power and wastes 60 W. How efficient is it?',
      options: ['75%', '25%'], correct: 0,
      working: '180 ÷ (180 + 60) = 75%',
      trap: '25% is wasted. All 240 W count as input.',
    },
  ],
  fluids: [
    {
      id: 'density', name: 'Density', equation: ['ρ', 'm', 'V'],
      spoken: 'Density equals mass divided by volume.',
      rule: 'Divide the mass in kilograms by the volume in cubic metres to get kg/m³.',
      question: 'A piece of rock has mass 150 g and volume 60 cm³. What is its density?',
      options: ['2.5 kg/m³', '2500 kg/m³'], correct: 1,
      working: '0.15 ÷ 0.00006 = 2500 kg/m³',
      trap: '2.5 is correct in g/cm³. Each cm³ is one millionth of a cubic metre.',
    },
    {
      id: 'upthrust', name: 'Upthrust', equation: ['U', 'ρVg'],
      spoken: 'Upthrust equals fluid density times displaced volume times gravitational field strength.',
      rule: 'Use fluid density ρ and displaced volume V. Upthrust is in newtons.',
      question: 'A 4 L float displaces 3 L of water. Find U for ρ = 1000 kg/m³, g = 10 N/kg.',
      options: ['30 N', '40 N'], correct: 0,
      working: '1000 × 0.003 × 10 = 30 N',
      trap: 'Only the submerged 3 L count. Each litre is 0.001 m³.',
    },
    {
      id: 'stokes', name: 'Stokes’ drag', equation: ['F', '6πηrv'],
      spoken: 'Drag is six times pi times viscosity times sphere radius times relative speed.',
      rule: 'For a sphere at very low Reynolds number, use radius r in metres.',
      question: 'A bead of diameter 2 mm moves at 0.01 m/s in still oil of viscosity 2 Pa s. Find drag.',
      options: ['0.000754 N', '0.000377 N'], correct: 1,
      working: '6π × 2 × 0.001 × 0.01 ≈ 0.000377 N',
      trap: 'The radius is 1 mm. Using the full diameter doubles the drag.',
    },
    {
      id: 'timing', name: 'Falling sphere', equation: ['v', 'd', 't'],
      spoken: 'Terminal speed equals distance divided by time once the speed has settled.',
      rule: 'Estimate terminal speed once equal gaps take equal times.',
      question: 'A bead takes 5 s, 3 s, then 3 s over 15 cm gaps. Find its terminal speed.',
      options: ['0.05 m/s', '0.03 m/s'], correct: 0,
      working: '0.15 ÷ 3 = 0.05 m/s',
      trap: 'The first gap was slower. Use the last two matching times.',
    },
  ],
  materials: [
    {
      id: 'hooke', name: 'Hooke’s law', equation: ['ΔF', 'kΔx'],
      spoken: 'Change in force equals spring stiffness times change in length.',
      rule: 'Below the limit of proportionality, stiffness k in N/m is constant.',
      question: 'An 80 N/m spring stretches from 10 cm to 15 cm. How much does the force rise?',
      options: ['12 N', '4 N'], correct: 1,
      working: '80 × (0.15 − 0.10) = 4 N',
      trap: 'The spring changed length by 5 cm. The final length is not the extension.',
    },
    {
      id: 'stress', name: 'Tensile stress', equation: ['σ', 'F', 'A'],
      spoken: 'Tensile stress equals tension divided by the original cross-sectional area.',
      rule: 'Use the original cross-section in m². Stress is in pascals.',
      question: 'A wire of area 2 mm² carries a tension of 60 N. What is the stress?',
      options: ['30 MPa', '30 Pa'], correct: 0,
      working: '60 N ÷ 2 mm² = 30 MPa',
      trap: '1 mm² is 0.000001 m², so each N/mm² is a megapascal.',
    },
    {
      id: 'strain', name: 'Tensile strain', equation: ['ε', 'ΔL', 'L'],
      spoken: 'Strain equals extension divided by original length.',
      rule: 'Use the same unit for extension and original length. Strain has no unit.',
      question: 'A 1.5 m wire stretches by 3 mm. What is its strain as a fraction?',
      options: ['2', '0.002'], correct: 1,
      working: '3 ÷ 1500 = 0.002',
      trap: 'Dividing 3 by 1.5 mixes millimetres and metres. Convert one length first.',
    },
    {
      id: 'young', name: 'Young modulus', equation: ['E', 'σ', 'ε'],
      spoken: 'Young modulus equals tensile stress divided by tensile strain.',
      rule: 'Use the linear stress–strain region through the origin. E is in Pa.',
      question: 'A wire reaches 100 MPa at 0.05% strain in the linear region. Find E.',
      options: ['200 GPa', '2 GPa'], correct: 0,
      working: '100 MPa ÷ 0.0005 = 200 GPa',
      trap: 'Convert 0.05% to 0.0005. Using 0.05 makes E 100 times too small.',
    },
    {
      id: 'elastic', name: 'Strain energy', equation: ['E', '½FΔx'],
      spoken: 'Stored energy equals half the final force times extension for a linear spring.',
      rule: 'For a linear spring loaded from zero, the force–extension area is a triangle.',
      question: 'A linear spring takes 40 N to extend by 5 cm. How much energy does it store?',
      options: ['1 J', '2 J'], correct: 0,
      working: '½ × 40 × 0.05 = 1 J',
      trap: 'The force starts at zero and rises to 40 N. The mean force is only 20 N.',
    },
  ],
};

export const formulaTopics = course.levels
  .filter(level => byLevel[level.id]?.length)
  .map(({ id, title }) => ({ id, title, entries: byLevel[id] }));

export function findExample(id: unknown) {
  for (const topic of formulaTopics) {
    const index = topic.entries.findIndex(entry => entry.id === id);
    if (index >= 0) return { topic, index, entry: topic.entries[index] };
  }
}
