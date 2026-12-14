// Lesson "Reading material graphs" — elastic and plastic behaviour, the limit of proportionality, elastic limit, yield
// point, ultimate tensile stress, ductile and brittle (WPH11 points 29–30). The puzzle: a copper wire is stretched to
// 240 MPa and a strain of 5.0 × 10⁻³, then the load is taken off. How much strain is left? 3.0 × 10⁻³: it does not
// retrace its curve, it unloads along a line parallel to the straight part, so only σ ÷ E = 2.0 × 10⁻³ springs back.
// Every number below comes from src/physics; wrong options are named mistakes, recomputed by the test.
// Format v3 (V2 task D12): sort, estimate, graphPick, build; the Skill check ends on an exam-style card.
import { failureMPa, failureReadings } from '../physics/material-trials.ts';
import { releaseTrial } from '../physics/material-depth.ts';
import { fixed, sci, sig } from '../physics/format.ts';
import { breakingForce, COPPER, E_COPPER, elasticRecovery, loadingStress, permanentStrain } from '../physics/materials.ts';
import type { Lesson, MaterialFig, PlotFig } from './types.ts';

const NB = ' '; // a no-break space: a number never parts from its unit
const EPS = (x: number): string => `${fixed(x * 1e3, 1)} × 10⁻³`;
const MM = (x: number): string => `${fixed(x * 1e3, 2)}${NB}mm`;
const NEWTON = (F: number): string => (F >= 1e5 ? `${sci(F)}${NB}N` : `${sig(F)}${NB}N`);
const PA = (x: number): string => `${sci(x)}${NB}Pa`;
const MT = (x: number): string => `${fixed(x, 5)}${NB}m`; // a chip: plain decimals, at most 14 characters

export const WIRE = { L: 1.5, reach: 5.0e-3 }; // m, the strain reached; the stress there is COPPER.endStress
export const EXPLORE = { max: 5 }; // 10⁻³, the slider
export const LOAD = { uts: 340e6, d: 0.8e-3 }; // Pa, m
// Skill check.
export const BREAK = { uts: 340e6, d: 0.6e-3 }; // Pa, m: another wire of the same copper
export const UNLOAD = { reach: 3.5e-3 }; // the strain the graph pick's wire is stretched to
export const EXAM = { L: 2.0, sigma: 300e6, eps: 4.0e-3 }; // m, Pa, no unit

const sigma = COPPER.endStress;
const back = elasticRecovery(sigma);
const perm = permanentStrain(WIRE.reach);
const examBack = elasticRecovery(EXAM.sigma);
const examPerm = EXAM.eps - examBack;
const unloadPerm = permanentStrain(UNLOAD.reach);

/** Answers and named mistakes, used by the screens and re-checked by reading-material-graphs.test.ts. */
export const ANSWERS = {
  /** The puzzle: the strain left. */
  hook: { right: perm, none: 0, springy: back, all: WIRE.reach },
  /** The wire's permanent extension, m. */
  left: { right: perm * WIRE.L, zero: 0, springy: back * WIRE.L, all: WIRE.reach * WIRE.L },
  /** The largest load: UTS × A; d for r; no π; A in mm² as m². */
  load: {
    right: breakingForce(LOAD.uts, LOAD.d),
    radius: breakingForce(LOAD.uts, LOAD.d * 2),
    noPi: LOAD.uts * LOAD.d ** 2,
    mm2: LOAD.uts * (breakingForce(1, LOAD.d) * 1e6),
  },
  /** The Skill check's build: another wire's largest load. */
  breaking: { right: breakingForce(BREAK.uts, BREAK.d), radius: breakingForce(BREAK.uts, BREAK.d / 2) },
  unload: { perm: unloadPerm, stress: loadingStress(UNLOAD.reach) },
  exam: { back: examBack, perm: examPerm, ext: examPerm * EXAM.L, total: EXAM.eps },
};
const X = ANSWERS;

const loop = (over: Partial<MaterialFig> = {}): MaterialFig => ({ kind: 'material', view: 'loop', E: E_COPPER, ...over });
const sketch = (over: Partial<MaterialFig> = {}): MaterialFig => ({ kind: 'material', view: 'sketch', E: E_COPPER, ...over });

/** The loading curve of the copper wire up to strain `reach` (10⁻³), as points (10⁻³, MPa). */
const loadingPoints = (reach: number): { x: number; y: number }[] => {
  const yieldAt = COPPER.yieldStrain * 1e3;
  const pts = [{ x: 0, y: 0 }, { x: yieldAt, y: loadingStress(COPPER.yieldStrain) / 1e6 }];
  if (reach > yieldAt) pts.push({ x: reach, y: loadingStress(reach / 1e3) / 1e6 });
  return pts;
};

/** One graph of a copper wire loaded to UNLOAD.reach and released: the model (a parallel line) or a named mistake. */
const unloadGraph = (shape: 'parallel' | 'retrace' | 'vertical'): PlotFig => {
  const reach = UNLOAD.reach * 1e3;
  const up = loadingPoints(reach);
  const down = shape === 'parallel' ? [{ x: unloadPerm * 1e3, y: 0 }] : shape === 'vertical' ? [{ x: reach, y: 0 }] : [...up].reverse().slice(1);
  return {
    kind: 'plot',
    header: 'copper wire, loaded and released',
    x: { label: 'ε / 10⁻³', max: 6, tick: 1 },
    y: { label: 'σ / MPa', max: 300, tick: 50 },
    points: [...up, ...down],
  };
};

/** One sketched stress–strain curve for "which is brittle?": not to scale, no numbers on the axes. */
const sketchGraph = (shape: 'ductile' | 'brittle' | 'soft'): PlotFig => ({
  kind: 'plot',
  header: 'stress against strain, a sketch',
  x: { label: 'strain', max: 1, tick: 0.2 },
  y: { label: 'stress', max: 1, tick: 0.2 },
  sketch: true,
  points:
    shape === 'brittle'
      ? [{ x: 0, y: 0 }, { x: 0.3, y: 0.96 }]
      : shape === 'ductile'
        ? [{ x: 0, y: 0 }, { x: 0.12, y: 0.5 }, { x: 0.3, y: 0.78 }, { x: 0.55, y: 1 }, { x: 0.75, y: 0.95 }, { x: 0.9, y: 0.8 }]
        : [{ x: 0, y: 0 }, { x: 0.1, y: 0.18 }, { x: 0.4, y: 0.34 }, { x: 0.9, y: 0.5 }],
});

export const readingMaterialGraphs: Lesson = {
  id: 'material-graphs',
  progressRevision: 1,
  // Unversioned v2: preserve each original step, the break and the finished marker.
  resumeFrom: { revision: undefined, indices: [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20] },
  title: 'Reading material graphs',
  spec: [29, 30],
  minutes: 13,
  chapters: [
    { title: 'Remove the load', from: 'intro' },
    { title: 'What stays?', from: 'unload-samples' },
    { title: 'Release', from: 'release' },
  ],
  cast: ['Felix'],
  story: [
    {
      id: 'intro',
      kind: 'intro',
      title: 'Reading material graphs',
      body: 'Felix stretches copper to a strain of 0.0050. The stress reaches 240\u00a0MPa. What will the wire keep when he lets go?',
      fig: loop(),
    },
    {
      id: 'hook',
      kind: 'predict',
      prompt: 'The copper is 0.5% longer under load. Predict the strain after release.',
      fig: loop({ unload: 'afterCheck', play: 'afterCheck' }),
      options: [
        { id: 'none', label: 'None: it returns to its original length' },
        { id: 'springy', label: EPS(X.hook.springy) },
        { id: 'right', label: EPS(X.hook.right), correct: true },
        { id: 'all', label: `${EPS(X.hook.all)}, all of it` },
        { id: 'unsure', label: "I'm not sure" },
      ],
      after: 'Try a release test',
    },
    {
      id: 'unload-samples',
      kind: 'explore',
      instruction: 'Try 3.5 N, then 4 N. Does the end spring back?',
      fig: { kind: 'material', view: 'samples', E: E_COPPER, refineRelease: true },
      slider: { min: 3, max: 4, step: 0.5, start: 3, unit: 'N', symbol: 'F', dp: 1, label: 'Peak load on a fresh strip' },
      question: {
        prompt: `After release: 3.5 N left ${fixed(releaseTrial(3.5).after, 2)} mm, 4.0 N left ${fixed(releaseTrial(4).after, 2)} mm. What can we prove about the elastic limit?`,
        options: [
          { id: 'interval', label: '3.5 N or above, below 4.0 N', correct: true },
          { id: 'exact', label: 'Exactly 3.5 N', hint: 'That could be true. Can you prove it without testing any loads between 3.5 and 4.0 N?' },
          { id: 'bend', label: 'Below 3.5 N', hint: 'Compare the strip after unloading with its starting mark. Is there any stretch left at 3.5 N?' },
        ],
        right: 'Zero stretch left at 3.5 N means the limit cannot be lower. A permanent 0.20 mm means 4 N crossed it. A fresh test at 3.75 N would halve the remaining range.',
      },
    },
    {
      id: 'elastic-sort',
      kind: 'sort',
      prompt: 'Does each spring back completely (elastic) or stay changed (plastic)?',
      bins: [
        { id: 'elastic', label: 'Elastic' },
        { id: 'plastic', label: 'Plastic' },
      ],
      items: [
        { id: 'spring', label: 'A spring stretched a little, then let go', bin: 'elastic', hint: 'It returns to its original length.' },
        { id: 'clip', label: 'A paper clip bent open and left bent', bin: 'plastic', hint: 'Some of the change stays: plastic.' },
        { id: 'band', label: 'A rubber band after a small stretch', bin: 'elastic', hint: 'It snaps back to its length.' },
        { id: 'clay', label: 'Modelling clay pressed into a new shape', bin: 'plastic', hint: 'It keeps the new shape: plastic.' },
        { id: 'ruler', label: 'A steel ruler flexed slightly and released', bin: 'elastic', hint: 'It springs straight again.' },
        { id: 'wire', label: 'A wire stretched past its elastic limit', bin: 'plastic', hint: 'Past the limit some strain is permanent.' },
      ],
      why: 'Elastic: all the change goes when the load does. Plastic: some stays. The elastic limit is the boundary on the graph.',
    },
    {
      id: 'elastic',
      kind: 'text',
      title: 'Two different limits',
      fig: { kind: 'material', view: 'samples', E: E_COPPER },
      body: [
        'At 4 N the strip stretches 1.10 mm. Unload it and 0.90 mm springs back. That part is **elastic**. The 0.20 mm left behind is **plastic** deformation.',
        'Compare the earlier 3 N test. A 2 N pull gave 0.40 mm, so a proportional stretch would be 0.60 mm. We measured 0.70 mm, yet the strip still recovered fully.',
      ],
      card: { term: 'Elastic limit', text: 'The greatest load that still allows complete recovery in this test.' },
    },
    {
      id: 'points',
      kind: 'text',
      title: 'Read the bends',
      body: [
        'Follow this metal from P to E. The slope changes, yet unloading tests show full recovery up to E.',
        'At **yield** (Y), plastic strain grows rapidly for little extra stress. Some metals show no sharp yield point.',
        'U is the highest point. Then the wire narrows and breaks at B. Use the original area for both stress readings.',
      ],
      fig: sketch(),
    },
    {
      id: 'elastic-limit',
      kind: 'tapFig',
      prompt: 'Unloading tests find that full recovery ends after the straight section but before the first peak. Which letter marks the elastic limit?',
      instruction: 'Tap its letter on the graph.',
      fig: sketch({ targets: true }),
      options: [
        { id: 'P', label: 'Point P', hint: 'P is where the line stops being straight: the limit of proportionality.' },
        { id: 'E', label: 'Point E', correct: true },
        { id: 'Y', label: 'Point Y', hint: 'Y is the yield point, past the elastic limit: the wire gives.' },
        { id: 'U', label: 'Point U', hint: 'U is the greatest stress. The wire is well into plastic stretching.' },
        { id: 'B', label: 'Point B', hint: 'B is where the wire breaks.' },
      ],
      why: 'P ends proportional behaviour. The unloading tests place the elastic limit at E: beyond it the wire no longer returns to its original length. The loading curve alone cannot establish that.',
    },
    {
      id: 'uts',
      kind: 'tapFig',
      prompt: 'Which point is the ultimate tensile stress, the greatest stress the wire carries?',
      instruction: 'Tap the letter of the greatest stress.',
      fig: sketch({ targets: true }),
      options: [
        { id: 'P', label: 'Point P', hint: 'P is early in the curve. The stress goes on rising.' },
        { id: 'E', label: 'Point E', hint: 'E is the elastic limit. The stress goes on rising.' },
        { id: 'Y', label: 'Point Y', hint: 'Y is the yield point. The stress still rises later.' },
        { id: 'U', label: 'Point U', correct: true },
        { id: 'B', label: 'Point B', hint: 'The stress has already fallen at B, where the wire breaks.' },
      ],
      why: 'U is the maximum tensile stress. This ductile wire then necks and fractures at B. Its breaking stress, based on the original area, is lower than the peak.',
    },
    {
      id: 'ductile',
      kind: 'text',
      title: 'Examine the break',
      fig: { kind: 'materialSpecimen', view: 'fracture' },
      body: [
        'Fit the broken ends back together. The **ductile** sample kept a large stretch. The **brittle** one fractured with little permanent change.',
        'Strength asks how much stress the sample survived. A brittle sample can be strong. In compression a block may fail without forming a neck.',
      ],
    },
    {
      id: 'brittle',
      kind: 'graphPick',
      prompt: 'Which stress–strain graph is a brittle material? The three are sketches, not to scale.',
      graphs: [
        { id: 'A', fig: sketchGraph('ductile'), hint: 'A has a long plastic region before it breaks: a ductile metal.' },
        { id: 'B', fig: sketchGraph('brittle'), correct: true },
        { id: 'C', fig: sketchGraph('soft'), hint: 'C stretches a long way before it breaks: soft and ductile.' },
      ],
      why: 'B is straight almost to the break, with no plastic region: it fractures suddenly. That is brittle.',
    },
    {
      id: 'load',
      kind: 'choice',
      prompt: 'A copper wire 0.80 mm across has an ultimate tensile stress of 340 MPa. What is the largest force it can carry?',
      options: [
        { id: 'radius', label: NEWTON(X.load.radius), hint: 'That uses 0.80 mm as the radius. It is the diameter.' },
        { id: 'noPi', label: NEWTON(X.load.noPi), hint: 'That forgets π: A = πd² ÷ 4, not d².' },
        { id: 'right', label: NEWTON(X.load.right), correct: true },
        { id: 'mm2', label: NEWTON(X.load.mm2), hint: 'That leaves A in mm². 1 mm² is 10⁻⁶ m².' },
      ],
      why: `A = π(0.40 × 10⁻³)² = 5.03 × 10⁻⁷ m². F = stress × area = 340 × 10⁶ × 5.03 × 10⁻⁷ = ${NEWTON(X.load.right)}.`,
    },
    {
      id: 'failure-stress',
      kind: 'response',
      fig: {
        kind: 'plot', measured: true, header: 'Tensile test to fracture',
        x: { label: 'Extension / mm', max: 8, tick: 2 }, y: { label: 'Force / N', max: 240, tick: 30 },
        points: failureReadings,
        description: 'Force peaks at 210 newtons at 6 millimetres. The trace ends at 150 newtons at 8 millimetres.',
      },
      prompt: 'A wire starts with area 0.60 mm². The load peaks at 210 N, then falls to 150 N at fracture. Find the breaking stress in MPa.',
      answer: { value: failureMPa, unit: 'MPa', tolerance: 0.5 },
      hint: 'Read the last force and use the original area. Each N/mm² is one MPa.',
      missCues: [
        { value: 350, cue: 'That is the stress at the highest point. At what force did the trace end?' },
        { value: 90, cue: 'Stress is the force on each square millimetre. Should a smaller area increase or decrease it?' },
        { value: 250000000, cue: 'That number is in pascals. How many pascals make one megapascal?' },
      ],
      feedback: 'Use the final point for fracture.',
      why: 'At fracture, 150 N ÷ 0.60 mm² = 250\u00a0MPa. The earlier peak gives 210 ÷ 0.60 = 350\u00a0MPa. Both use the original area.',
    },
    {
      id: 'release',
      kind: 'explore',
      instruction: 'Release at 1.0, then 4.0. Compare the slopes and the stopping points.',
      fig: loop({ unload: true }),
      slider: { min: 0, max: EXPLORE.max, step: 0.5, tick: 1, label: 'Strain reached before release', unit: '× 10⁻³', symbol: 'ε', dp: 1, start: 3 },
      question: {
        prompt: 'From a strain of 4.0 × 10⁻³, which path does the wire take on release?',
        options: [
          { id: 'right', label: 'Parallel to the first slope', correct: true },
          { id: 'retrace', label: 'Retrace the curve', hint: 'Then no strain would be permanent. The curve is not retraced.' },
          { id: 'vertical', label: 'Vertical drop', hint: 'The stress and the strain both fall: the elastic part springs back.' },
        ],
        right: 'The return slope stays at E. Read the strain left at zero stress. For example, a peak of 4 × 10⁻³ leaves about 2.1 × 10⁻³.',
      },
    },
    {
      id: 'left-strain',
      kind: 'estimate',
      prompt: 'The copper wire is stretched to 240 MPa and a strain of 5.0 × 10⁻³, then released. Drag to the strain that is left in it.',
      fig: loop(),
      after: loop({ unload: true, play: true }),
      scale: { min: 0, max: 8, step: 0.5, tick: 1, unit: '× 10⁻³', symbol: 'ε', dp: 1, label: 'Strain left in the wire' },
      answer: X.hook.right * 1e3,
      tolerance: 0.5,
      why: `The wire comes back along a line parallel to the straight part. Only σ ÷ E = ${EPS(back)} springs back, so ${EPS(perm)} stays.`,
    },
    {
      id: 'hook-again',
      kind: 'build',
      prompt: 'Back to the copper wire, 150 cm long. Build how much longer it is after release than before.',
      fig: loop({ unload: 'afterCheck', play: 'afterCheck' }),
      choose: {
        prompt: 'Strain is extension ÷ length. Which equation gives the extension that stays?',
        options: [
          { id: 'right', label: 'Δx = ε(left) × L', correct: true },
          { id: 'whole', label: 'Δx = ε(reached) × L', hint: 'Part of the strain springs back on release. Use the strain that is left.' },
          { id: 'divide', label: 'Δx = ε(left) ÷ L', hint: 'Strain is Δx ÷ L, so Δx = ε × L.' },
        ],
      },
      equation: 'Δx = {ε} × {L}',
      boxes: { 'ε': 'left', L: 'length' },
      chips: [
        { id: 'left', label: EPS(perm) },
        { id: 'length', label: `${fixed(WIRE.L, 2)}${NB}m` },
        { id: 'springy', label: EPS(back), hint: 'That is the part that springs back. The extension left is the permanent strain.' },
        { id: 'all', label: EPS(WIRE.reach), hint: 'That is the whole strain at 240 MPa. Part of it springs back.' },
        { id: 'cm', label: `${fixed(WIRE.L * 100, 0)}${NB}m`, hint: 'That is the length in cm. 150 cm = 1.50 m.' },
      ],
      result: { symbol: 'Δx', value: X.left.right * 1e3, unit: 'mm' },
      why: `It springs back σ ÷ E = ${EPS(back)} along a parallel line; ${EPS(perm)} stays: ${EPS(perm)} × 1.50 m = ${MM(X.left.right)}.`,
    },
  ],
  skillCheck: [
    {
      id: 'breaking',
      kind: 'build',
      prompt: `The copper has an ultimate tensile stress of ${BREAK.uts / 1e6} MPa. Build the largest force this wire can carry.`,
      fig: { kind: 'materialSpecimen', view: 'wire-end', diameter: BREAK.d },
      equation: 'F = {σ} × π × {d}² ÷ 4',
      boxes: { 'σ': 'uts', d: 'diameter' },
      chips: [
        { id: 'uts', label: PA(BREAK.uts) },
        { id: 'diameter', label: MT(BREAK.d) },
        { id: 'radius', label: MT(BREAK.d / 2), hint: 'That is the radius. This equation has d² ÷ 4 for it.' },
        { id: 'mm', label: `${fixed(BREAK.d * 1e3, 2)}${NB}mm`, hint: 'Work in metres: 1 mm is 10⁻³ m.' },
        { id: 'mpa', label: `${BREAK.uts / 1e6}${NB}Pa`, hint: 'That is 340 MPa without the 10⁶: 1 MPa is 10⁶ Pa.' },
      ],
      result: { symbol: 'F', value: X.breaking.right, unit: 'N' },
      why: `A = π(0.60 × 10⁻³)² ÷ 4 = 2.83 × 10⁻⁷ m². F = stress × area = 340 × 10⁶ × 2.83 × 10⁻⁷ = ${NEWTON(X.breaking.right)}.`,
    },
    {
      id: 'unloading',
      kind: 'graphPick',
      prompt: 'A copper wire is stretched to a strain of 3.5 × 10⁻³, past its elastic limit, then released. Which graph shows it?',
      graphs: [
        { id: 'A', fig: unloadGraph('retrace'), hint: 'Back along the same curve would leave no strain. Part is permanent.' },
        { id: 'B', fig: unloadGraph('vertical'), hint: 'Straight down means none of the strain springs back. The elastic part does.' },
        { id: 'C', fig: unloadGraph('parallel'), correct: true },
      ],
      why: `The unloading line is parallel to the straight part. The stress ${sig(X.unload.stress / 1e6)} MPa gives back ${EPS(elasticRecovery(X.unload.stress))}, and ${EPS(X.unload.perm)} stays.`,
    },
    {
      id: 'describe',
      kind: 'choice',
      prompt: 'Four wires start at 100 mm. Which tensile-test result, on its own, shows that a wire is ductile?',
      options: [
        { id: 'weak', label: 'It breaks at the lowest stress of the four wires' },
        { id: 'right', label: 'It is still 120 mm long after the load is removed', correct: true },
        { id: 'elastic', label: 'It stretches to 120 mm, then returns to 100 mm' },
        { id: 'small', label: 'It breaks at 101 mm, just beyond its elastic limit' },
      ],
      why: 'The unloaded wire kept 20 mm of extension out of its original 100 mm: a large plastic strain. Reaching 120 mm but springing back shows elastic stretch, not ductility.',
    },
    {
      id: 'copper-wire',
      kind: 'examCard',
      context: `Felix loads a ${fixed(EXAM.L, 1)} m copper wire to a stress of ${PA(EXAM.sigma)} and a strain of ${EPS(EXAM.eps)}, beyond its elastic limit. He then removes the load. For copper E = 1.2 × 10¹¹ Pa.`,
      parts: [
        {
          id: 'a',
          command: 'Calculate',
          text: 'the strain that springs back when the load is removed.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'ε = {σ} ÷ {E}',
            boxes: { 'σ': 'stress', E: 'modulus' },
            chips: [
              { id: 'stress', label: PA(EXAM.sigma) },
              { id: 'modulus', label: PA(E_COPPER) },
              { id: 'total', label: EPS(EXAM.eps), hint: 'That is the total strain reached. The part that springs back is σ ÷ E.' },
              { id: 'mpa', label: `${EXAM.sigma / 1e6}${NB}Pa`, hint: 'That is 300 MPa without the 10⁶: 1 MPa is 10⁶ Pa.' },
            ],
            result: { symbol: 'ε', value: X.exam.back * 1e3, unit: '× 10⁻³' },
          },
          why: `It comes back along a line parallel to the straight part, with slope E: ε = σ ÷ E = ${sci(EXAM.sigma)} ÷ ${sci(E_COPPER)} = ${EPS(X.exam.back)}.`,
        },
        {
          id: 'b',
          command: 'Calculate',
          text: 'how much longer the wire is than before.',
          marks: 2,
          kind: 'build',
          build: {
            equation: 'Δx = ({ε₁} − {ε₂}) × {L}',
            boxes: { 'ε₁': 'total', 'ε₂': 'back', L: 'length' },
            chips: [
              { id: 'total', label: EPS(EXAM.eps) },
              { id: 'back', label: EPS(X.exam.back) },
              { id: 'length', label: `${fixed(EXAM.L, 1)}${NB}m` },
              { id: 'perm', label: EPS(X.exam.perm), hint: 'That is the permanent strain itself. The equation subtracts for you.' },
              { id: 'fullDx', label: MT(EXAM.eps * EXAM.L), hint: 'That is the whole extension at full load. This box is the wire’s length.' },
            ],
            result: { symbol: 'Δx', value: X.exam.ext * 1e3, unit: 'mm' },
          },
          why: `The permanent strain is ${EPS(EXAM.eps)} − ${EPS(X.exam.back)} = ${EPS(X.exam.perm)}, so the wire is ${EPS(X.exam.perm)} × ${fixed(EXAM.L, 1)} m = ${MM(X.exam.ext)} longer.`,
        },
      ],
    },
  ],
  youCanNow: [
    'Name the points on a stress–strain graph',
    'Find the permanent strain after a load is removed',
    'Tell ductile from brittle, and find a wire’s largest load',
  ],
  recap: {
    fig: loop({ unload: true }),
    text: `Of ${EPS(WIRE.reach)}, the wire recovers ${EPS(back)}. It keeps ${EPS(perm)}.`,
  },
  card: {
    formula: 'ε left = ε peak − ε back',
    idea: 'Read strain at zero stress after unloading. A bend in the loading plot alone cannot show permanent strain.',
  },
};
