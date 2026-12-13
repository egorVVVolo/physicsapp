// Practice hashes the complete authored screen, including punctuation. Show the
// revised wording before shuffling, never in the saved bank, scorer or checkpoint.
import type { ExamPart, PlotFig, Screen, WireFig } from './types.ts';
import { keepUnitsIn } from './units.ts';

// Use the very same cue on the question and beside the chips: on a phone they
// can be several pages apart. These seven boards accept only the metre chip.
export function materialsUnitCue(buildKey: string): string | undefined {
  switch (buildKey) {
    case 'young/stress':
    case 'material-graphs/breaking':
      return 'Enter d in metres.';
    case 'hooke/stiffness':
    case 'hooke/hook-again':
    case 'strain-energy/energy':
    case 'strain-energy/stretch':
    case 'strain-energy/ball-up.a':
      return 'Use metres for Δx.';
  }
}

type Hints = Record<string, { hint: string }>;
type PartCopy = { text?: string; why: string; chips?: Hints };
type Copy =
  | { kind: 'examCard'; context: string; parts: Record<string, PartCopy> }
  | ({ prompt?: string; why?: string } & (
    | { kind: 'choice'; options?: Hints }
    | { kind: 'tapFig'; instruction: string }
    | { kind: 'estimate' | 'sort' }
    | { kind: 'graphPick'; graphs?: Hints }
    | { kind: 'order'; hint: string; steps?: Record<string, { text: string }> }
    | { kind: 'spotError'; lines?: Record<string, { text?: string; hint?: string; fix?: string }> }
    | { kind: 'build'; chips?: Hints; rows?: WireFig['rows'];
        choose?: Record<string, { label?: string; hint: string }> }
  ));

const cm = { hint: 'Right length. The Δx box takes metres. A centimetre is one hundredth of a metre.' };
const mm = { hint: 'Right length. The d box takes metres. A millimetre is one thousandth of a metre.' };
const radius = { hint: 'That is the radius. The equation already halves the diameter for you.' };
const perCm = { hint: 'Check the unit on k. One metre contains a hundred centimetres.' };
const tooLong = { hint: 'That would be a hundred times too long. Converting centimetres to metres makes the number smaller.' };

const copy = keepUnitsIn<Record<string, Copy>>({
  'hooke/stiffness': {
    kind: 'build',
    prompt: 'A 3.0 N load changes the spring’s length from 10.0 cm to 16.0 cm. Find its stiffness.',
    chips: { cm },
    why: 'The extension is 16.0 − 10.0 = 6.0 cm. This is the same length as 0.060 m. Using metres gives k = 3.0 ÷ 0.060 = 50 N m⁻¹.',
  },
  'hooke/pull': {
    kind: 'choice',
    prompt: 'A light spring holds a 3.0 N weight at rest. How hard does its upper half pull up on its lower half?',
    options: {
      half: { hint: 'Imagine a boundary around the lower half and the weight. What external forces must balance?' },
      double: { hint: 'The halves are in series. Count the weights below the midpoint.' },
    },
    why: 'Take the lower half and the weight together. At rest the upward pull balances 3.0 N. The two halves are in series: the same pull passes through both.',
  },
  'hooke/error': {
    kind: 'spotError',
    prompt: 'Aisha uses the 3.0 N reading to find k. Which is her first incorrect step?',
    lines: { k: { text: 'k = 3.0 ÷ 0.160 ≈ 18.8 N m⁻¹', hint: 'That division fits the value used. Check what the value measures.' } },
  },
  'hooke/half': {
    kind: 'estimate',
    prompt: 'The mark starts halfway down. After you hang 3.0 N the end drops 6.0 cm. How far does the mark move?',
    why: 'The pull is the same in both halves. The mark moves from 5.0 to 8.0 cm, the end from 10.0 to 16.0 cm. Their drops differ by 6.0 − 3.0 = 3.0 cm: the lower half’s stretch.',
  },
  'hooke/hook-again': {
    kind: 'build',
    prompt: 'Hang the same 3.0 N weight on one half of Lena’s spring. It extends by 3.0 cm. Find the stiffness of this half.',
    chips: {
      cm,
      whole: { hint: 'That is the whole spring’s extension. How many coils are stretching this time?' },
      halfLoad: { hint: 'Only the spring was cut. Did the weight change?' },
    },
    why: 'Half as many identical coils stretch under the same load. The extension is 3.0 cm, or 0.030 m. So k = 3.0 ÷ 0.030 = 100 N m⁻¹, twice the original stiffness.',
  },
  'hooke/lines': {
    kind: 'graphPick',
    prompt: 'A uniform spring has stiffness 50 N m⁻¹. Which force–extension plot fits one half of it?',
    graphs: {
      A: { hint: 'At a given force this line shows more stretch. How many coils are still active?' },
      B: { hint: 'At 6.0 N this line reaches 12 cm. Compare that with the whole spring.' },
    },
    why: 'On C, 6.0 N gives 6.0 cm. The gradient is 6.0 ÷ 0.060 = 100 N m⁻¹. The steeper line shows greater stiffness. It does not tell us the breaking load.',
  },
  'hooke/transfer': {
    kind: 'choice',
    prompt: 'A uniform cord obeys Hooke’s law. One piece extends by 4 mm. At the same tension, how far does a piece twice as long extend?',
    options: { same: { hint: 'Picture two short pieces end to end. What happens to their separate stretches?' } },
    why: 'At the same tension, two short pieces in series each extend 4 mm, making 8 mm. Hold the same extension instead: the longer cord needs only half the force.',
  },
  'hooke/launcher': {
    kind: 'build',
    prompt: 'A spring with stiffness 400 N m⁻¹ is 8.0 cm long when unloaded. What force compresses it to 5.0 cm?',
    chips: { perCm },
  },
  'hooke/pair-error': {
    kind: 'spotError',
    prompt: 'Both readings are in the same proportional range: 15.0 cm at 2.0 N, 22.5 cm at 5.0 N. Find Aisha’s error.',
    why: 'Subtracting the lengths cancels the unloaded length. For 3.0 N extra force the extension increases by 7.5 cm = 0.075 m. So k = 3.0 ÷ 0.075 = 40 N m⁻¹.',
  },
  'hooke/coils': {
    kind: 'choice',
    prompt: 'Two ideal springs use the same wire and identical coils. P has 30 active coils and Q has 10. Which statement is true?',
  },
  'hooke/side-by-side': {
    kind: 'examCard',
    context: 'Two identical vertical spring halves support a light horizontal bar. Lena hangs a 3.0 N weight at its centre.',
    parts: {
      a: {
        chips: { whole: { hint: 'That is the total load on the bar. How many identical springs support it?' } },
        why: 'The load is centred, so the two springs share it equally. Each carries 1.5 N and extends by 1.5 ÷ 100 = 0.015 m, or 1.5 cm.',
      },
      b: { why: 'Both springs move down together. Add the forces, not the extensions: k = 3.0 ÷ 0.015 = 200 N m⁻¹.' },
    },
  },

  'young/strain': {
    kind: 'choice',
    prompt: 'Wire A model: extension 2.183 mm, original length 1.500 m. Find strain (extension ÷ original length). Round only the result to 3 significant figures.',
    options: {
      noLength: { hint: 'That is the rounded extension in metres. What fraction of the original length is it?' },
      mixed: { hint: 'Those lengths use different units. Express both in metres or both in millimetres.' },
      upside: { hint: 'That divides the original length by the extension. Which is the small fraction of the other?' },
    },
    why: 'The length units cancel. ε = 0.002183 ÷ 1.500 ≈ 1.46 × 10⁻³. That is about 1.46 mm of stretch per metre of wire.',
  },
  'young/stress': {
    kind: 'build',
    prompt: 'Wire A has an original diameter of 0.50 mm. Find its stress under 60 N.',
    choose: {
      noQuarter: { label: 'σ = F ÷ (πd²)', hint: 'The circle formula uses the radius. Your measurement runs all the way across.' },
      square: { hint: 'That would be the area of a square of side d. Which shape is the cross-section?' },
    },
    chips: { mm, radius },
    why: 'The diameter is 0.50 mm, or 0.00050 m. The radius is half that. Keep π in the calculation: σ = 4F ÷ (πd²) = 4 × 60 ÷ (π × 0.00050²) ≈ 306\u00a0MPa.',
  },
  'young/young': {
    kind: 'build',
    prompt: 'Wire A: 306\u00a0MPa, extension 2.183 mm, original length 1.500 m. Find E in the proportional range. Match the rounded chips to the model readings.',
    rows: ['stress', 'ext', 'E'],
    chips: {
      ext: { hint: 'That is the rounded extension. Strain is a ratio with no unit.' },
      extM: { hint: 'That is the rounded extension in metres. What fraction of the original length does it represent?' },
    },
    why: 'ε = 0.002183 ÷ 1.500 ≈ 1.46 × 10⁻³. Keep the unrounded ratio: E = 306\u00a0MPa ÷ (0.002183 ÷ 1.500) ≈ 210\u00a0GPa.',
  },
  'young/error': {
    kind: 'spotError',
    prompt: 'Hana finds the stress in wire A, diameter 0.50 mm, load 60 N. Which is the first incorrect step?',
    lines: {
      area: { text: 'A = πr² = π × 0.00050² ≈ 7.85 × 10⁻⁷ m²', fix: 'A = π × 0.00025² ≈ 1.96 × 10⁻⁷ m²' },
      sigma: { text: 'σ = F ÷ A = 60 ÷ (π × 0.00050²) ≈ 7.64 × 10⁷ Pa' },
      low: { text: 'So the stress is about 76\u00a0MPa' },
    },
    why: 'Hana found the radius but squared the diameter. That makes the area four times too large. With the radius, σ = 60 ÷ (π × 0.00025²) ≈ 306\u00a0MPa.',
  },
  'young/cp2': {
    kind: 'order',
    prompt: 'Core Practical 3: how would you find the Young modulus of this wire? Order the steps for this test.',
    steps: {
      length: { text: 'Mark the test span and measure its original length L.' },
      diameter: { text: 'Use a micrometer on that unloaded span at several points and angles. Average d.' },
      load: { text: 'Read the marker at zero load. Add equal load steps and log settled changes.' },
      plot: { text: 'Fit F against Δx on the initial straight section.' },
    },
    hint: 'What tells you where to sample the diameter before loading the wire?',
    why: 'Mark the span before sampling d. With a fixed reference and no clamp slip, Δx is the difference between settled readings. The fitted slope gives k, then E = kL ÷ A.',
  },
  'young/long-thin': {
    kind: 'choice',
    prompt: 'Why use a long, thin wire to measure E in the proportional range?',
    options: {
      smallE: { hint: 'E belongs to the material. Length and diameter change the wire’s stiffness, not E.' },
      noStrain: { hint: 'You still need the extension and the original length. Which is harder to measure accurately?' },
    },
    why: 'Δx = FL ÷ (AE). A longer, thinner wire gives more extension per newton. But a smaller area raises stress at the same force, so limit the load.',
  },
  'young/gradient': {
    kind: 'build',
    prompt: 'Use the triangle on the fitted line to find E. The original wire length is 1.60 m and its diameter is 0.40 mm.',
    chips: {
      radius,
      perMm: { hint: 'The graph uses millimetres. Convert the horizontal change to metres before dividing.' },
    },
    why: 'Use two widely separated points on the fit, not adjacent readings. k = 6.4 N ÷ 0.40 mm = 16 N/mm = 16000 N/m. With d = 0.00040 m, E = 4kL ÷ (πd²) ≈ 204\u00a0GPa.',
  },
  'young/hook-again': {
    kind: 'build',
    prompt: 'Each steel wire carries 60 N. B has twice A’s length and twice its diameter. Find B’s extension.',
    chips: { areaA: { hint: 'That area belongs to A. How does doubling the diameter affect a circle’s area?' } },
    why: 'Since Δx = FL ÷ (AE), twice the length and four times the area give half the stretch. Using unrounded areas: A ≈ 2.183 mm, B ≈ 1.091 mm, or 1.09 mm to 3 s.f.',
  },
  'young/extension': {
    kind: 'build',
    prompt: 'A high-strength steel wire (E = 210\u00a0GPa) is 150 cm long with area 0.80 mm². Find its extension at 400 N, still in its proportional range.',
    chips: {
      cm: tooLong,
      mm2: { hint: 'This area would be a million times too large. Convert both dimensions of a square millimetre.' },
    },
    why: 'Here 400 N gives a stress of 500\u00a0MPa. The stated proportional range matters. With SI units, Δx = 400 × 1.5 ÷ (0.80 × 10⁻⁶ × 2.10 × 10¹¹) ≈ 3.57 mm.',
  },
  'young/steel-wire': {
    kind: 'examCard',
    context: 'Hana tests a 2.0 m steel wire of diameter 0.50 mm. An 80 N load extends it by 3.9 mm within the proportional range.',
    parts: {
      a: { chips: { radius }, why: 'Use the original circular area πd² ÷ 4. With d = 0.00050 m, σ = 4 × 80 ÷ (π × 0.00050²) ≈ 407\u00a0MPa.' },
      b: { why: 'ε = 0.0039 ÷ 2.0 = 0.00195. Use the stress from part (a) before rounding: E = σ ÷ ε ≈ 209\u00a0GPa.' },
    },
  },

  'material-graphs/elastic-sort': {
    kind: 'sort',
    prompt: 'After unloading and settling, which changes vanish (elastic) and which leave a lasting change (plastic)?',
    why: 'In these tests the spring, band and ruler return fully. The clip, clay and overstretched wire keep some change. Recovery, not the force needed, is the test.',
  },
  'material-graphs/uts': {
    kind: 'tapFig',
    prompt: 'Use the original area throughout. At which point is the tensile force largest?',
    instruction: 'Tap its letter.',
    why: 'With original area A₀, F = σA₀. Yield at Y comes before the maximum at U. This wire then necks (narrows) and breaks at B at a lower stress.',
  },
  'material-graphs/brittle': {
    kind: 'graphPick',
    prompt: 'For these samples, unloading tests show lasting strain starts at the first bend, if any. Each trace ends at fracture. Which sample is brittle?',
    graphs: {
      A: { hint: 'Use the unloading tests. How much of A’s trace comes after the first bend?' },
      C: { hint: 'A shallow slope means less stress per added strain. Look for evidence of a permanent change instead.' },
    },
    why: 'B fractures with negligible plastic strain. The tests show A and C keep a change after the bend. A loading curve alone cannot prove this. Brittle does not mean weak.',
  },
  'material-graphs/load': {
    kind: 'choice',
    prompt: 'A copper wire has an original diameter of 0.80 mm and ultimate tensile stress of 340\u00a0MPa. What is its maximum load?',
    options: { noPi: { hint: 'A diameter squared gives a square area. What shape is the wire’s cross-section?' } },
    why: 'Use the original radius: F = 340 × 10⁶ × π × (0.00040)² ≈ 171 N. This is the peak load, not necessarily the load at fracture.',
  },
  'material-graphs/left-strain': {
    kind: 'estimate',
    prompt: 'At 240\u00a0MPa the strain is 0.0050. The return line has slope 120\u00a0GPa. Estimate the strain left at zero stress.',
    why: 'Along the straight return line, the strain recovered is (240 × 10⁶) ÷ (120 × 10⁹) = 0.0020. Subtract it from the peak strain: 0.0050 − 0.0020 = 0.0030 remains.',
  },
  'material-graphs/hook-again': {
    kind: 'build',
    prompt: 'A 150 cm copper wire reaches 240\u00a0MPa at strain 0.0050. It unloads to zero stress along a line of slope 120\u00a0GPa. Find its permanent extension.',
    choose: {
      whole: { hint: 'Does the wire keep the whole peak strain when the load is removed?' },
      divide: { hint: 'Strain has no units. Which operation gives a length rather than an inverse length?' },
    },
    chips: {
      springy: { hint: 'That is the strain recovered. How much of the peak strain remains?' },
      all: { hint: 'That is the peak strain, before any recovery. Where does the wire end up at zero stress?' },
      cm: tooLong,
    },
    why: 'The strain recovered is (240 × 10⁶) ÷ (120 × 10⁹) = 0.0020. The wire keeps 0.0050 − 0.0020 = 0.0030. Multiply by the original length: 0.0030 × 1.50 m = 4.50 mm.',
  },
  'material-graphs/breaking': {
    kind: 'build',
    prompt: 'The original wire diameter is 0.60 mm. Its ultimate tensile stress is 340\u00a0MPa. Find the maximum load.',
    chips: {
      radius, mm,
      mpa: { hint: 'That stress is a million times too small. The prefix mega means a million.' },
    },
    why: 'The original diameter is 0.60 mm, or 0.00060 m. Use half that for the radius: F = 340 × 10⁶ × π × (0.00030)² ≈ 96.1 N.',
  },
  'material-graphs/unloading': {
    kind: 'graphPick',
    prompt: 'Released from a strain of 0.0035, this copper wire recovers some but not all of its stretch. Which graph fits?',
    why: 'C shows a return line parallel to the initial slope. From about 214\u00a0MPa, the strain falls by about 0.0018. At zero stress about 0.0017 remains.',
  },
  'material-graphs/copper-wire': {
    kind: 'examCard',
    context: 'A different copper sample, 2.0 m long, reaches 300\u00a0MPa at strain 0.0040. It unloads to zero stress on a straight line of slope 120\u00a0GPa.',
    parts: {
      a: {
        chips: {
          total: { hint: 'That is the total strain at peak load. Use the change in stress and the return slope for recovery.' },
          mpa: { hint: 'That stress is a million times too small. The prefix mega means a million.' },
        },
        why: 'Use the slope of the unloading line, not the ratio at peak load. The recovered strain is (300 × 10⁶) ÷ (120 × 10⁹) = 0.0025.',
      },
      b: {
        text: 'the permanent extension after unloading.',
        why: 'The strain left is 0.0040 − 0.0025 = 0.0015. The change in length is 0.0015 × 2.0 m = 0.00300 m = 3.00 mm.',
      },
    },
  },

  'strain-energy/energy': {
    kind: 'build',
    prompt: 'An ideal spring compresses by 3.0 cm as the push rises linearly from 0 to 12 N. Find the energy stored.',
    choose: {
      full: { hint: 'That assumes the final push acted the whole way. What was the force at the start?' },
      divide: { hint: 'Dividing force by length gives stiffness. What units does work have?' },
    },
    chips: {
      cm,
      sixCm: { hint: 'That is the longer compression. Check which distance is being used here.' },
      double: { hint: 'That is the force for the longer compression. Use the endpoint of this test.' },
    },
    why: 'The compression is 3.0 cm, or 0.030 m. The force rises from zero in a straight line, so the mean is 6 N. The triangular area gives 6 × 0.030 = 0.18 J.',
  },
  'strain-energy/curve': {
    kind: 'choice',
    prompt: 'The force rises along this curve as a rubber band stretches. How can you estimate the work done on the band from 0 to 20 cm?',
    options: {
      half: { hint: 'That assumes the line from the origin to the endpoint is straight. Compare it with the trace.' },
      full: { hint: 'Was the force at its final value for the whole stretch?' },
    },
    why: 'Count squares or add narrow trapezoids under the loading curve. This estimates work done on the band. To find work returned, you need its unloading path.',
  },
  'strain-energy/softer': {
    kind: 'choice',
    prompt: 'Ideal spring B is twice as stiff as A. Each push rises from zero to 12 N. Which spring stores more energy?',
    options: {
      B: { hint: 'The peak force is fixed, not the displacement. Which spring moves further?' },
      same: { hint: 'Compare the widths of the two force–compression triangles as well as their heights.' },
    },
    why: 'At the same 12 N, A moves twice as far: 0.18 J in A, 0.090 J in B. At the same compression instead, B would need twice the force and store twice the energy.',
  },
  'strain-energy/times': {
    kind: 'estimate',
    prompt: 'An ideal spring stores 0.18 J at 3.0 cm compression. Estimate how many times as much it stores at 6.0 cm.',
    why: 'Doubling the compression doubles the final force too. The triangle has twice the width and twice the height, so its area is four times as large.',
  },
  'strain-energy/hook-again': {
    kind: 'build',
    prompt: 'A spring compresses 6.0 cm as the force rises linearly from zero to 24 N. How much elastic energy does this ideal spring store?',
    chips: { oldF: { hint: 'That was the force halfway through. Which value marks the end of the line?' } },
    why: 'The area is ½ × 24 × 0.060 = 0.72 J, four times the 0.18 J stored at 3.0 cm.',
  },
  'strain-energy/error': {
    kind: 'spotError',
    prompt: 'Yusuf models energy transfer to a 20 g ball. Ignore losses and changes in height. Which is his first incorrect step?',
    why: 'The force rises linearly from zero. Using the final force for the entire distance doubles the work. The triangle gives 0.72 J, not 1.44 J.',
  },
  'strain-energy/chain': {
    kind: 'order',
    prompt: 'A 20 g ball starts at rest. Ignore losses and changes in height. Put the energy transfers and calculation in order.',
    hint: 'Which energy store changes before the ball starts moving?',
    steps: { speed: { text: 'Use the kinetic energy to find the speed: v = √(2E ÷ m) ≈ 8.49 m s⁻¹.' } },
    why: 'With no change in height or energy loss, the ball gains the spring’s stored energy. At fixed mass, four times the kinetic energy means twice the speed.',
  },
  'strain-energy/stretch': {
    kind: 'build',
    prompt: 'An ideal spring of stiffness 50 N m⁻¹ stretches by 6.0 cm. Find the elastic strain energy stored.',
    chips: { cm, cmAsM: tooLong, perCm },
    why: '6.0 cm is the same length as 0.060 m. Convert before squaring: E = ½ × 50 × 0.060² = 0.090 J.',
  },
  'strain-energy/wire-error': {
    kind: 'spotError',
    prompt: 'A steel wire stretches by 2.2 mm under 60 N in its proportional range. Find the error in Lucia’s energy calculation.',
    why: 'The number 66 would be in N·mm, not joules. Since 2.2 mm = 0.0022 m, the work is ½ × 60 × 0.0022 = 0.066 J.',
  },
  'strain-energy/band': {
    kind: 'choice',
    why: 'The first 2 cm add ½ × 1 × 0.020 = 0.010 J. The next 2 cm add 1.5 × 0.020 = 0.030 J, three times as much. The 0.040 J at 4 cm is the total.',
  },
  'strain-energy/ball-up': {
    kind: 'examCard',
    context: 'A 20 g ball is held down on a vertical spring (400 N m⁻¹) compressed by 3.0 cm, then released. Ignore losses and spring mass. g = 9.81 N\u00a0kg⁻¹.',
    parts: {
      a: {
        text: 'the energy stored in the spring.',
        chips: { cm, perCm },
        why: 'The compression is 3.0 cm, or 0.030 m. In metres, the triangular area gives E = ½ × 400 × 0.030² = 0.18 J.',
      },
      b: {
        text: 'the maximum rise from the ball’s starting position with the spring compressed.',
        chips: { grams: { hint: 'The mass is given in grams. A kilogram contains a thousand grams.' } },
        why: 'The ball starts from rest and stops for an instant at the top. All 0.18 J goes into GPE: Δh = 0.18 ÷ (0.020 × 9.81) ≈ 0.917 m. This includes the first 3.0 cm while the spring pushes.',
      },
    },
  },
});

function revise<T extends { id: string }>(source: T[], edits?: Record<string, Partial<T>>): T[] {
  return edits ? source.map(row => edits[row.id] ? { ...row, ...edits[row.id] } : row) : source;
}

function withCue(key: string, text: string) {
  const cue = materialsUnitCue(key);
  return cue ? text + ' ' + cue : text;
}

function examCopy(key: string, part: ExamPart, edit?: PartCopy): ExamPart {
  if (!edit || part.kind !== 'build') return part;
  const text = withCue(key + '.' + part.id, edit.text ?? part.text);
  return { ...part, text, why: edit.why, build: { ...part.build, chips: revise(part.build.chips, edit.chips) } };
}

// Read the trace, not its interpretation. Keep the same plotted points
// for sighted and non-visual readers, including the unnumbered sketches.
function plotDescription(key: string, fig: PlotFig) {
  const end = fig.points.at(-1)!;
  if (key === 'hooke/lines') {
    return `Force against extension. A straight line from the origin to ${end.x} centimetres at ${end.y} newtons.`;
  }
  if (key === 'material-graphs/brittle') {
    const trace = fig.points.length === 2 ? 'A steep straight line rises from the origin and stops.'
      : fig.points.some(p => p.y > end.y) ? 'The line rises steeply, bends to a peak, then falls slightly.'
      : 'The line bends early and keeps rising more gently across the graph.';
    return 'Stress against strain, not to scale. ' + trace;
  }
  if (key === 'material-graphs/unloading') {
    const peak = fig.points.reduce((highest, p) => p.y > highest.y ? p : highest);
    const trace = end.x === 0 ? 'It retraces both segments to the origin.'
      : end.x === peak.x ? `It falls vertically to zero stress at ${end.x} thousandths.`
      : `It slopes down and left to zero stress at about ${end.x.toFixed(1)} thousandths.`;
    return `Stress in megapascals against strain. The line rises steeply, then more gently to a strain of ${peak.x} thousandths. ${trace}`;
  }
}


const cache = new WeakMap<Screen, { key: string; visible: Screen }>();
const instrument: Record<string, string> = {
  hooke: 'spring', young: 'wire', 'material-graphs': 'material', 'strain-energy': 'launcher',
};

/** Project an unsalted screen for Learn, Practice or review. Never edit the raw
 * arrays: the same object may also be used to resume a part-completed mock. */
export function materialsDisplay<T extends Screen>(lessonId: string, screen: T): T {
  const key = lessonId + '/' + screen.id;
  const edit = copy[key];
  if (!edit || edit.kind !== screen.kind) return screen;
  // Never transplant a prompt onto another subject's identically named build,
  // error or transfer, even if a caller has paired it with the wrong lesson.
  if ((screen.id === 'hook-again' || screen.id === 'error') &&
    (!('fig' in screen) || screen.fig?.kind !== instrument[lessonId])) return screen;
  if (key === 'hooke/transfer' && screen.kind === 'choice' && !screen.options.some(o => o.id === 'long')) return screen;
  const hit = cache.get(screen);
  if (hit?.key === key) return hit.visible as T;
  const visible = { ...screen };
  if (edit.kind === 'examCard') {
    if (visible.kind !== 'examCard') return screen;
    visible.context = edit.context;
    visible.parts = visible.parts.map(p => examCopy(key, p, edit.parts[p.id]));
  } else {
    if ('prompt' in visible && edit.prompt) visible.prompt = withCue(key, edit.prompt);
    if ('why' in visible && edit.why) visible.why = edit.why;
    if (edit.kind === 'build' && visible.kind === 'build') {
      visible.chips = revise(visible.chips, edit.chips);
      if (edit.choose && visible.choose) {
        visible.choose = { ...visible.choose, options: revise(visible.choose.options, edit.choose) };
      }
      if (edit.rows && visible.fig?.kind === 'wire') visible.fig = { ...visible.fig, rows: [...edit.rows] };
    }
    if (edit.kind === 'choice' && visible.kind === 'choice') visible.options = revise(visible.options, edit.options);
    if (edit.kind === 'tapFig' && visible.kind === 'tapFig') visible.instruction = edit.instruction;
    if (edit.kind === 'graphPick' && visible.kind === 'graphPick') {
      visible.graphs = revise(visible.graphs, edit.graphs).map(g => {
        if (g.fig.kind !== 'plot') return g;
        const description = plotDescription(key, g.fig);
        return description ? { ...g, fig: { ...g.fig, description } } : g;
      });
    }
    if (edit.kind === 'spotError' && visible.kind === 'spotError') visible.lines = revise(visible.lines, edit.lines);
    if (edit.kind === 'order' && visible.kind === 'order') {
      visible.steps = revise(visible.steps, edit.steps);
      visible.hint = edit.hint;
    }
  }
  const entry = { key, visible };
  cache.set(screen, entry);
  cache.set(visible, entry);
  return visible;
}
