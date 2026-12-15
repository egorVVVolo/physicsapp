// Practice hashes the complete authored screen, including punctuation. Show the
// revised wording before shuffling, never in the saved bank, scorer or checkpoint.
import type { ExamPart, PlotFig, Screen, WireFig } from './types.ts';
import { specimenFor } from './material-specimen.ts';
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
    | { kind: 'response'; hint: string }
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
    prompt: 'The end moves from 10.0 to 16.0 cm under 3.0 N. Find k.',
    chips: { cm },
    why: 'Only the extra 6.0 cm counts. That is 0.060 m, so k = 3.0 ÷ 0.060 = 50 N m⁻¹.',
  },
  'hooke/pull': {
    kind: 'choice',
    prompt: 'What pull at the mark supports 3.0 N? Ignore spring mass.',
    options: {
      half: { hint: 'Imagine a boundary around the lower half and the weight. What external forces must balance?' },
      double: { hint: 'The halves are in series. Count the weights below the midpoint.' },
    },
    why: 'Cover the top coils. Below the mark, the lower half and the weight sit still. The only downward force is 3.0 N, so the upward pull is 3.0 N too.',
  },
  'hooke/error': {
    kind: 'spotError',
    prompt: 'Aisha gets 18.8 N m⁻¹ from the 3.0 N test. Find the first line that went wrong.',
    why: 'At 0 N the ruler already reads 10.0 cm. Take that off the 16.0 cm reading first: k = 3.0 ÷ 0.060 = 50 N m⁻¹.',
    lines: { k: { text: 'k = 3.0 ÷ 0.160 ≈ 18.8 N m⁻¹', hint: 'That division fits the value used. Check what the value measures.' } },
  },
  'hooke/half': {
    kind: 'estimate',
    prompt: 'Hang 3.0 N. The end drops 6.0 cm. How far does the halfway mark move?',
    why: 'The mark moves from 5.0 to 8.0 cm while the end moves from 10.0 to 16.0 cm. Each half adds 3.0 cm under the same tension.',
  },
  'hooke/hook-again': {
    kind: 'build',
    prompt: 'One half now carries all 3.0 N. It stretches by 3.0 cm. Find its stiffness.',
    chips: {
      cm,
      whole: { hint: 'That is the whole spring’s extension. How many coils are stretching this time?' },
      halfLoad: { hint: 'Only the spring was cut. Did the weight change?' },
    },
    why: 'Before cutting, both halves stretched 3.0 cm. Keep one half under 3.0 N and it still adds 0.030 m. So k = 3.0 ÷ 0.030 = 100 N m⁻¹.',
  },
  'hooke/lines': {
    kind: 'graphPick',
    prompt: 'The whole spring is 50 N m⁻¹. Choose the force–extension plot for half as many identical coils.',
    graphs: {
      A: { hint: 'At a given force this line shows more stretch. How many coils are still active?' },
      B: { hint: 'At 6.0 N this line reaches 12 cm. Compare that with the whole spring.' },
    },
    why: 'Read across at 6 N. The full spring needs 12 cm of stretch. Half the coils need 6 cm, as on C. Its slope is 6 ÷ 0.060 = 100 N m⁻¹.',
  },
  'hooke/transfer': {
    kind: 'choice',
    prompt: 'A short Hookean cord stretches by 4 mm. Under the same pull, how far does twice the length of that uniform cord stretch?',
    options: { same: { hint: 'Picture two short pieces end to end. What happens to their separate stretches?' } },
    why: 'Think of two cords in series. Each feels the full pull and adds 4 mm, giving 8 mm. The same extension would take half the force in the longer cord.',
  },
  'hooke/launcher': {
    kind: 'build',
    prompt: 'A spring starts at 8.0 cm. What push holds it at 5.0 cm if k = 400 N m⁻¹?',
    chips: { perCm },
    why: 'The gap closes by 8.0 − 5.0 = 3.0 cm. Pushing by 0.030 m takes 400 × 0.030 = 12 N. The spring pushes back with the same force.',
  },
  'hooke/pair-error': {
    kind: 'spotError',
    prompt: 'Aisha records 15.0 cm at 2.0 N and 22.5 cm at 5.0 N in the proportional range. Find the error in her result.',
    why: 'At 2.0 N the spring has already stretched. Use changes in both readings: (5.0 − 2.0) ÷ (0.225 − 0.150) = 40 N m⁻¹. The unknown starting length cancels.',
  },
  'hooke/coils': {
    kind: 'choice',
    prompt: 'Same wire, same size of coil. P has 30 active coils and Q has 10. Which comparison holds?',
    options: {
      P: { hint: 'Extra coils act like extra springs end to end. Do they all get a chance to stretch?' },
      same: { hint: 'Picture a 10-coil piece in each spring. What about the other 20 coils in P?' },
      Qfar: { hint: 'The same force stretches each coil by the same amount. Count which spring has more coils.' },
    },
    why: 'Under one pull, P stretches as much as three Qs end to end. Q stretches one third as far, so its stiffness F ÷ Δx is three times as great.',
  },
  'hooke/bumper-test': {
    kind: 'response',
    prompt: 'This bumper spring stays linear. What force holds it at 80 mm? Answer in N.',
    hint: 'Compare the two readings. How much extra push shortens the spring by 15 mm? Now shorten it another 10 mm.',
  },
  'hooke/side-by-side': {
    kind: 'examCard',
    context: 'Lena hangs 3.0 N at the centre of a light horizontal bar supported by two identical half springs.',
    parts: {
      a: {
        chips: { whole: { hint: 'That is the total load on the bar. How many identical springs support it?' } },
        why: 'Split the centred load equally. Each spring carries 1.5 N and extends by 1.5 ÷ 100 = 0.015 m.',
      },
      b: { why: 'Both ends of the bar drop 0.015 m together. For the whole support, k = 3.0 ÷ 0.015 = 200 N m⁻¹. Each spring adds 100 N m⁻¹ in parallel.' },
    },
  },

  'young/strain': {
    kind: 'choice',
    prompt: 'Which strain is closest for a 2.183 mm stretch over 1.500 m? Use Δx ÷ L.',
    options: {
      noLength: { hint: 'That is the rounded extension in metres. What fraction of the original length is it?' },
      mixed: { hint: 'Those lengths use different units. Express both in metres or both in millimetres.' },
      upside: { hint: 'That divides the original length by the extension. Which is the small fraction of the other?' },
    },
    why: 'Try a nearby stretch: 2.25 mm ÷ 1500 mm = 0.0015. The wire stretches a little less: ε = 0.002183 ÷ 1.500 ≈ 1.46 × 10⁻³. The units cancel.',
  },
  'young/stress': {
    kind: 'build',
    prompt: 'Find the stress: 60 N on a 0.50 mm diameter wire.',
    choose: {
      noQuarter: { label: 'σ = F ÷ (πd²)', hint: 'The circle formula uses the radius. Your measurement runs all the way across.' },
      square: { hint: 'That would be the area of a square of side d. Which shape is the cross-section?' },
    },
    chips: { mm, radius },
    why: 'The diameter is 0.00050 m. Halve it before squaring: σ = 60 ÷ (π × 0.00025²) ≈ 306\u00a0MPa. Check in mm: 60 ÷ (π × 0.25²) ≈ 306 N/mm².',
  },
  'young/young': {
    kind: 'build',
    prompt: 'Wire A: 2.183 mm of stretch over 1.500 m at 306\u00a0MPa. Use the rounded values to find E in the linear range.',
    rows: ['stress', 'ext', 'E'],
    chips: {
      ext: { hint: 'That is the rounded extension. Strain is a ratio with no unit.' },
      extM: { hint: 'That is the rounded extension in metres. What fraction of the original length does it represent?' },
    },
    why: 'Strain is the fraction ε = 0.002183 ÷ 1.500. Divide stress by this small fraction: E ≈ 210\u00a0GPa. The modulus has stress units because ε has none.',
  },
  'young/error': {
    kind: 'spotError',
    prompt: 'Hana used a diameter of 0.50 mm and a pull of 60 N. Find her first error.',
    lines: {
      area: { text: 'A = πr² = π × 0.00050² ≈ 7.85 × 10⁻⁷ m²', fix: 'A = π × 0.00025² ≈ 1.96 × 10⁻⁷ m²' },
      sigma: { text: 'σ = F ÷ A = 60 ÷ (π × 0.00050²) ≈ 7.64 × 10⁷ Pa' },
      low: { text: 'So the stress is about 76\u00a0MPa' },
    },
    why: 'Hana wrote 0.25 mm for r but used 0.50 mm in the square. Doubling r makes the area four times too big and stress four times too small. Corrected: σ ≈ 306\u00a0MPa.',
  },
  'young/cp2': {
    kind: 'order',
    prompt: 'Core Practical 3: put Hana’s measurements and graph analysis in order to find E.',
    steps: {
      length: { text: 'Mark the test span and measure its original length L.' },
      diameter: { text: 'Micrometer: average diameters along the span at different angles.' },
      load: { text: 'Log the zero reading, then equal load steps.' },
      plot: { text: 'Fit F against Δx on the initial straight section.' },
    },
    hint: 'What tells you where to sample the diameter before loading the wire?',
    why: 'Subtract the micrometer’s zero error before averaging. Take settled readings from a fixed scale. If the clamp slips, Δx looks too large and both k and E = kL ÷ A come out too low.',
  },
  'young/long-thin': {
    kind: 'choice',
    prompt: 'Why does a long, thin wire help when measuring E below the limit of proportionality?',
    options: {
      smallE: { hint: 'E belongs to the material. Length and diameter change the wire’s stiffness, not E.' },
      noStrain: { hint: 'You still need the extension and the original length. Which is harder to measure accurately?' },
    },
    why: 'A 0.1 mm reading error matters less on a 5 mm stretch than on a 1 mm stretch. Length helps. A thinner wire helps too, but raises stress for the same pull.',
  },
  'young/gradient': {
    kind: 'build',
    prompt: 'The fit is for a 1.60 m wire of diameter 0.40 mm. Use the marked changes to find E.',
    chips: {
      radius,
      perMm: { hint: 'The graph uses millimetres. Convert the horizontal change to metres before dividing.' },
    },
    why: 'The fit rises 6.4 N in 0.40 mm. So k = 16 N/mm or 16\u00a0000\u00a0N/m. Use d = 0.00040 m and L = 1.60 m. Then E = 4kL ÷ (πd²) ≈ 204\u00a0GPa.',
  },
  'young/micrometer': {
    kind: 'response',
    prompt: 'Find E to the nearest GPa using the mean diameter.\nL = 2.00 m, k = 19.6 N/mm.\nAt r = 0.25 mm, A ≈ 1.96 × 10⁻⁷ m².',
    hint: 'Halve the mean diameter. For E = kL/A, convert k to N/m first. How many times does 1.96 fit into 19.6?',
    why: 'Mean d = 0.50 mm, so r = 0.25 mm. Use k = 19 600 N/m in E = kL/A. First, 19 600 ÷ 1.96 = 10 000. Multiply by 2.00 and 10⁷ to get about 2 × 10¹¹ Pa, or 200 GPa.',
  },
  'young/hook-again': {
    kind: 'build',
    prompt: 'Back to the 60 N test. B is twice as long as A, with twice the diameter. Calculate B’s extension.',
    chips: { areaA: { hint: 'That area belongs to A. How does doubling the diameter affect a circle’s area?' } },
    why: 'B has four times the area, so at 60 N its stress and strain are a quarter of A’s. Twice the length gives half the stretch: 1.091 mm, or 1.09 mm to 3 s.f.',
  },
  'young/extension': {
    kind: 'build',
    prompt: 'A steel tie is 150 cm long. A = 0.80 mm², E = 210\u00a0GPa. Find its extension at 400 N, still in its proportional range.',
    chips: {
      cm: tooLong,
      mm2: { hint: 'This area would be a million times too large. Convert both dimensions of a square millimetre.' },
    },
    why: 'Work in mm: 400 ÷ 0.80 = 500 N/mm². Divide by 210 000 N/mm² to get strain, then multiply by 1500 mm. The tie extends by about 3.57 mm.',
  },
  'young/elastic-why': {
    kind: 'order',
    prompt: 'The trace bends at high loads. Order the steps for finding E from the readings.',
    steps: {
      past: { text: 'Mark where the trace starts to bend.' },
      curve: { text: 'Fit a line up to that mark.' },
      gradient: { text: 'Read k = ΔF ÷ Δx from the fit.' },
      young: { text: 'Use k to find E = kL ÷ A.' },
    },
    hint: 'First decide which readings can belong to one straight line.',
    why: 'Beyond the bend, each extra newton buys more stretch. Fitting there would give a lower slope k and too small a value of E = kL ÷ A.',
  },
  'young/halved': {
    kind: 'choice',
    prompt: 'Cut a wire in half. Use the same pull on one half, still in the linear range. What stays unchanged?',
    options: {
      object: { hint: 'If every centimetre stretches as before, what happens when there are fewer centimetres?' },
      onlyE: { hint: 'The cross-section is unchanged. Check the force per unit area as well.' },
      extStrain: { hint: 'A strain of 1% adds 2 mm to 200 mm. How much does it add to just 100 mm?' },
    },
    why: 'Same pull and area give the same stress. Same material gives the same E, so ε = σ ÷ E stays fixed. Half the length adds half as many millimetres.',
  },
  'young/steel-wire': {
    kind: 'examCard',
    context: 'Hana tests fresh steel wire: length 2.0 m, diameter 0.50 mm. A pull of 80 N adds 3.9 mm within the linear range.',
    parts: {
      a: { chips: { radius }, why: 'Each square millimetre shares the pull. The original area is π × 0.25² mm², so σ = 80 ÷ (π × 0.25²) N/mm² ≈ 407\u00a0MPa.' },
      b: { why: 'A stretch of 3.9 mm over 2000 mm gives ε = 0.00195. Divide the stress in part (a) by ε: E ≈ 209\u00a0GPa. Changing the wire length alone would leave E unchanged.' },
    },
  },

  'material-graphs/elastic-sort': {
    kind: 'sort',
    prompt: 'The load is gone and the sample has settled. Sort each test by whether any change remains.',
    why: 'Imagine laying each sample on its starting outline. The spring, band and ruler fit again. The clip, clay and overstretched wire no longer match, even with no load.',
  },
  'material-graphs/elastic-limit': {
    kind: 'tapFig',
    prompt: 'Full recovery ends after the straight section but before the first peak. Where is the elastic limit?',
    instruction: 'Tap the point found by unloading tests.',
    why: 'The section from P to E bends but still unloads to the origin. Past E, the return line ends to the right of zero strain. That shift reveals permanent stretch.',
  },
  'material-graphs/uts': {
    kind: 'tapFig',
    prompt: 'Using the original area, where is the tensile force largest?',
    instruction: 'Tap its letter.',
    why: 'Use F = σA₀. The original area stays fixed, so the highest point U gives the largest force. A narrow neck develops, so a smaller pull can finish the break.',
  },
  'material-graphs/brittle': {
    kind: 'graphPick',
    prompt: 'All three traces stop at fracture. Unloading tests show lasting strain after the first bend, if any. Which sample is brittle?',
    graphs: {
      A: { hint: 'Use the unloading tests. How much of A’s trace comes after the first bend?' },
      C: { hint: 'A shallow slope means less stress per added strain. Look for evidence of a permanent change instead.' },
    },
    why: 'B breaks with almost no plastic strain. A and C keep a stretch when unloaded after the bend. The loading curve alone cannot show whether that stretch would disappear.',
  },
  'material-graphs/load': {
    kind: 'choice',
    prompt: 'A 0.80 mm diameter wire peaks at 340\u00a0MPa. Which pull is closest? Estimate with π ≈ 3.',
    options: { noPi: { hint: 'A diameter squared gives a square area. What shape is the wire’s cross-section?' } },
    why: 'The radius is 0.40 mm. Area ≈ 3 × 0.16 = 0.48 mm², about half a square millimetre. At 340 N per mm², expect about 170 N. More precisely, 340 × π × 0.40² ≈ 171 N.',
  },
  'material-graphs/failure-stress': {
    kind: 'response',
    prompt: 'A wire starts with area 0.60 mm². Use the graph to find its breaking stress in MPa.',
    hint: 'Use the last force on the trace. Each N/mm² is one MPa.',
    why: 'The trace ends at 150 N. That gives 150 ÷ 0.60 = 250\u00a0MPa. At the peak, 210 ÷ 0.60 = 350\u00a0MPa. Both use the original area.',
  },
  'material-graphs/left-strain': {
    kind: 'estimate',
    prompt: 'Start at 240\u00a0MPa and strain 0.0050. Follow a 120\u00a0GPa return slope. Where will the line reach zero stress?',
    why: 'Follow the return slope. A fall of 240\u00a0MPa means a shift left by 240 ÷ 120 000 = 0.0020. At zero stress the strain is 0.0050 − 0.0020 = 0.0030.',
  },
  'material-graphs/hook-again': {
    kind: 'build',
    prompt: 'A 150 cm wire reaches 240\u00a0MPa at strain 0.0050. The return slope is 120\u00a0GPa. How much longer is it after release?',
    choose: {
      whole: { hint: 'Does the wire keep the whole peak strain when the load is removed?' },
      divide: { hint: 'Strain has no units. Which operation gives a length rather than an inverse length?' },
    },
    chips: {
      springy: { hint: 'That is the strain recovered. How much of the peak strain remains?' },
      all: { hint: 'That is the peak strain, before any recovery. Where does the wire end up at zero stress?' },
      cm: tooLong,
    },
    why: 'Of the 0.0050 strain, 240 ÷ 120 000 = 0.0020 springs back. The wire keeps 0.0030. Over 1500 mm that leaves 4.50 mm. Check: 7.50 mm at the peak, 3.00 mm recovered.',
  },
  'material-graphs/breaking': {
    kind: 'build',
    prompt: 'Another wire has diameter 0.60 mm and ultimate tensile stress 340\u00a0MPa. Calculate its peak load.',
    chips: {
      radius, mm,
      mpa: { hint: 'That stress is a million times too small. The prefix mega means a million.' },
    },
    why: 'The radius is 0.00030 m, so F = 340 × 10⁶ × π × 0.00030² ≈ 96.1 N. At the same peak stress a thinner wire carries less force: area scales with d².',
  },
  'material-graphs/unloading': {
    kind: 'graphPick',
    prompt: 'Copper reaches strain 0.0035. Some stretch remains after release. Which trace shows partial recovery?',
    why: 'Read the dashed path towards zero stress. Ending at the origin would mean full recovery. Dropping straight down would mean none. C goes left but stops at about 0.0017 strain.',
  },
  'material-graphs/describe': {
    kind: 'choice',
    prompt: 'Four wires start at 100 mm. Which result proves that a wire is ductile?',
    options: {
      weak: { hint: 'Breaking stress measures strength. What happens to the length after unloading?' },
      elastic: { hint: 'This wire grows by 20 mm, but how many of those millimetres does it keep?' },
      small: { hint: 'A tiny permanent change at fracture gives little evidence of a large plastic stretch.' },
    },
    why: 'After unloading, 120 mm means the wire gained 20 mm permanently for every 100 mm it started with. Ductile wires can stretch plastically this far without breaking.',
  },
  'material-graphs/copper-wire': {
    kind: 'examCard',
    context: 'A different copper wire starts at 2.0 m. It reaches 300\u00a0MPa at strain 0.0040, then unloads to zero stress with a return slope of 120\u00a0GPa.',
    parts: {
      a: {
        chips: {
          total: { hint: 'That is the total strain at peak load. Use the change in stress and the return slope for recovery.' },
          mpa: { hint: 'That stress is a million times too small. The prefix mega means a million.' },
        },
        why: 'A fall of 300\u00a0MPa on a 120 000\u00a0MPa slope gives a horizontal change of 300 ÷ 120 000 = 0.0025. This is the recovered strain, not the intercept.',
      },
      b: {
        text: 'the permanent extension after unloading.',
        why: 'The wire gains 0.0040 × 2000 = 8 mm at the peak and loses 0.0025 × 2000 = 5 mm on release. The permanent extension is 3.00 mm.',
      },
    },
  },

  'strain-energy/energy': {
    kind: 'build',
    prompt: 'Over 3.0 cm the push rises linearly from 0 to 12 N. How much energy does the ideal spring store?',
    choose: {
      full: { hint: 'That assumes the final push acted the whole way. What was the force at the start?' },
      divide: { hint: 'Dividing force by length gives stiffness. What units does work have?' },
    },
    chips: {
      cm,
      sixCm: { hint: 'That is the longer compression. Check which distance is being used here.' },
      double: { hint: 'That is the force for the longer compression. Use the endpoint of this test.' },
    },
    why: 'The line halves the rectangle. Work = ½ × 12 × 0.030 = 0.18 J. A steady 6 N push through 3.0 cm would do the same work.',
  },
  'strain-energy/curve': {
    kind: 'choice',
    prompt: 'The band’s pull follows this curve. How would you estimate the work put in from 0 to 20 cm?',
    options: {
      half: { hint: 'That assumes the line from the origin to the endpoint is straight. Compare it with the trace.' },
      full: { hint: 'Was the force at its final value for the whole stretch?' },
    },
    why: 'Each cell is 1 N × 0.020 m = 0.020 J. Add full and partial cells under the curve to estimate work in. Use the unloading curve to find how much the band returns.',
  },
  'strain-energy/softer': {
    kind: 'choice',
    prompt: 'Hold both springs at 12 N. B is twice as stiff as A. Which ideal spring has stored more energy?',
    options: {
      B: { hint: 'The peak force is fixed, not the displacement. Which spring moves further?' },
      same: { hint: 'Compare the widths of the two force–compression triangles as well as their heights.' },
    },
    why: 'Both pushes average 6 N. A takes that push over 0.030 m and B over 0.015 m, so A stores 0.18 J and B 0.090 J. For the same compression, the result reverses.',
  },
  'strain-energy/times': {
    kind: 'estimate',
    prompt: 'The spring stores 0.18 J at 3.0 cm. At 6.0 cm, how many times as much will it store?',
    why: 'Trace a triangle with twice the base. Its height doubles too because F = kΔx. The area grows by 2 × 2 = 4, even though the ball only moves twice as far.',
  },
  'strain-energy/hook-again': {
    kind: 'build',
    prompt: 'Test your prediction. The push rises linearly from 0 to 24 N over 6.0 cm. Find the energy stored.',
    chips: { oldF: { hint: 'That was the force halfway through. Which value marks the end of the line?' } },
    why: 'The area is ½ × 24 × 0.060 = 0.72 J. Subtract the first 0.18 J: the second 3 cm alone added 0.54 J, three times as much as the first 3 cm.',
  },
  'strain-energy/error': {
    kind: 'spotError',
    prompt: 'Yusuf predicts the speed of the 20 g ball on a level track with no losses. Where is his first mistake?',
    lines: {
      energy: { text: 'E = 24 × 0.060 = 1.44 J', fix: 'E = ½ × 24 × 0.060 = 0.72 J' },
    },
    why: 'Yusuf uses 24 N for the full travel, but the mean push is 12 N. The available energy is 12 × 0.060 = 0.72 J. Doubling that would overestimate speed by a factor of √2.',
  },
  'strain-energy/chain': {
    kind: 'order',
    prompt: 'The 20 g ball starts at rest on a level track. Ignore losses. Put the energy transfers and calculation in order.',
    hint: 'Which energy store changes before the ball starts moving?',
    steps: { speed: { text: 'Use the kinetic energy to find the speed: v = √(2E ÷ m) ≈ 8.49 m s⁻¹.' } },
    why: 'On a level track with no losses, ½mv² = 0.72 J. For m = 0.020 kg, v = √72 ≈ 8.49 m/s. Four times the energy gives twice the speed.',
  },
  'strain-energy/stretch': {
    kind: 'build',
    prompt: 'A 50 N m⁻¹ spring stretches by 6.0 cm in its linear range. Calculate the stored energy.',
    chips: { cm, cmAsM: tooLong, perCm },
    why: 'Square the length in metres: E = ½ × 50 × 0.060² = 0.090 J. Check with the mean force: the pull rises from 0 to 3 N, so 1.5 × 0.060 gives the same answer.',
  },
  'strain-energy/wire-error': {
    kind: 'spotError',
    prompt: 'Lucia loads a steel wire from 0 to 60 N. It stretches by 2.2 mm in its linear range. Find her error.',
    why: 'Lucia found 66 N·mm. A millimetre is one thousandth of a metre, so each N·mm is one millijoule. That makes 66\u00a0mJ, or 0.066 J.',
  },
  'strain-energy/band': {
    kind: 'choice',
    prompt: 'Compare the work added from 2 to 4 cm with the work added from 0 to 2 cm. How large is the second increase?',
    options: {
      same: { hint: 'The widths match. Does the average height match as well?' },
      twice: { hint: 'Doubling the final force does not double the average force over these two intervals.' },
      four: { hint: 'That compares the whole 4 cm with the first 2 cm. Subtract the first triangle.' },
    },
    why: 'The two steps have the same width, 0.020 m. The mean pull rises from 0.5 N to 1.5 N. The work goes from 0.010 J to 0.030 J, a factor of three.',
  },
  'strain-energy/strip-estimate': {
    kind: 'response',
    prompt: 'Estimate the work to stretch the band by 6 cm. Use three trapezia. Answer in J.',
    hint: 'For each strip, average the forces at its ends and multiply by 0.02 m. Add the three areas.',
  },
  'strain-energy/ball-up': {
    kind: 'examCard',
    context: 'A 20 g ball is held on a vertical spring compressed by 3.0 cm, then released. k = 400 N m⁻¹, g = 9.81 N kg⁻¹. Ignore losses and spring mass.',
    parts: {
      a: {
        text: 'the energy stored in the spring.',
        chips: { cm, perCm },
        why: 'Build the force triangle: height 400 × 0.030 = 12 N, base 0.030 m. The spring stores ½ × 12 × 0.030 = 0.18 J.',
      },
      b: {
        text: 'the maximum rise from the ball’s starting position with the spring compressed.',
        chips: { grams: { hint: 'The mass is given in grams. A kilogram contains a thousand grams.' } },
        why: 'The ball starts and ends at rest, so mgΔh = 0.18 J. The total rise is 0.18 ÷ (0.020 × 9.81) ≈ 0.917 m. That includes the first 3.0 cm while the spring pushes.',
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
  // Give old Practice questions the same measurement plate without altering
  // a saved screen's JSON or overwriting its original reveal behaviour.
  const plate = specimenFor(key);
  if (plate && (visible.kind === 'choice' || visible.kind === 'build' ||
    visible.kind === 'spotError' || visible.kind === 'order' || visible.kind === 'sort' || visible.kind === 'examCard') && !visible.fig) {
    visible.fig = plate;
  }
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
    if (edit.kind === 'response' && visible.kind === 'response') visible.hint = edit.hint;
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
