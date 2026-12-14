import { unloadWire, wireInput, wireLoads, wireReturn, type WirePoint } from '../../physics/wire-test.ts';
import { fraction, variable, type MathExpression } from '../math.ts';
import { isReturn, wireFeedback, type WireDraft } from './wire-draft.ts';

type Question = { prompt: string; detail: string; options?: { id: string; label: string }[] };
type Line = string | { expression: MathExpression; spoken: string };

export function dimensions({ id }: WireDraft) {
  const { lengthM, areaMm2 } = wireLoads[id];
  return `L = ${lengthM.toFixed(2)} m, A = ${areaMm2.toFixed(3)} mm²`;
}

export function wireQuestion(d: WireDraft): Question {
  const t = d.id === 'T';
  const zero = wireLoads[d.id].points[0][0].toFixed(2);
  switch (d.stage) {
    case 'span': return {
      prompt: t ? 'Start at reading 1. How far does the gradient stay constant?' : 'Find the first step where the gradient changes.',
      detail: t ? 'Compare the force added in each equal dial step.' : 'Each pair gives two consecutive readings.',
      options: [2,3,4,5].map(i => ({ id: String(i), label: `${t ? 1 : i - 1} → ${i}` })),
    };
    case 'E': return {
      prompt: 'Find Young modulus from the first straight section.',
      detail: 'Original ' + dimensions(d) + '.',
    };
    case 'win': return {
      prompt: 'How much work did the machine do on the wire?',
      detail: 'Use straight joins. Step through the strips of area, then add them. 1 N·mm = 1 mJ.',
    };
    case 'decision': return {
      prompt: t ? 'The trace bends. Can you tell how long the wire will be after release?'
        : 'U’s graph bends too. Must U behave like T when released?',
      detail: 'The machine is still pulling. What can you tell so far?',
      options: [
        { id:'longer', label:'It must stay longer' },
        { id:'same', label:'It must return to its original length' },
        { id:'need', label:'We need unloading evidence' },
      ],
    };
    case 'set': return {
      prompt: 'What extra length remains at zero force?',
      detail: `The dial started at ${zero} mm. Use the exact difference between the two zero-load readings.`,
    };
    case 'wout': return {
      prompt: 'How much work does the wire give back to the machine?',
      detail: 'Follow the dashed line back to zero force. Give the area as a positive amount.',
    };
  }
}

export function wireReadings(d: WireDraft): readonly WirePoint[] {
  if (d.panel === 'release') return [];
  return isReturn(d.stage) ? unloadWire(d.id) : wireLoads[d.id].points;
}

export function wireReview(d: WireDraft): string | undefined {
  if (!wireFeedback(d)) return;
  const load = wireLoads[d.id];
  const { lastLinear, E, win } = wireInput(load);
  switch (d.stage) {
    case 'span': return `The slope holds through **reading ${lastLinear}**. It changes on the next step.`;
    case 'E': return `**${E} GPa** from the initial slope. The last point would give a different ratio.`;
    case 'win': return `About **${win.toFixed(1)} mJ** went in. A single triangle cuts below the joins.`;
    case 'decision': return 'The wire has stopped stretching proportionally. We still need to see it at zero force.';
    case 'set': {
      const { set } = wireReturn(load, unloadWire(d.id));
      return set === 0 ? `Residual extension: **0.00 mm**. The dial returns to ${load.points[0][0].toFixed(2)} mm.`
        : `**${set.toFixed(2)} mm** remains. The dial did not start at zero.`;
    }
    case 'wout': {
      const { wout, net } = wireReturn(load, unloadWire(d.id));
      return net === 0
        ? `**${wout.toFixed(1)} mJ back.** Both loading curves bend. T kept a stretch, but U retraced every measured step and returned all the work.`
        : `**${wout.toFixed(1)} mJ back.** Of ${win.toFixed(1)} mJ in, ${net.toFixed(1)} mJ did not come back as work.`;
    }
  }
}

function areaLines(points: readonly WirePoint[], strips: number[], total: number): Line[] {
  const [[a, f], [b, g]] = points;
  const width = Math.abs(b - a).toFixed(2);
  return [
    'For a straight join, multiply the mean force by the distance moved. The first strip gives:',
    {
      expression: [[fraction(`${f} + ${g}`, '2'), '×', width], ['= ' + Math.abs(strips[0]).toFixed(1) + ' mJ']],
      spoken: `The mean of ${f} and ${g} newtons times ${width} millimetres gives ${Math.abs(strips[0])} millijoules.`,
    },
    'Add the strips in order. Each uses its own width in millimetres.',
    `${strips.map(x => Math.abs(x).toFixed(1)).join(' + ')} = **${total.toFixed(1)} mJ**`,
  ];
}

/** No worked line, including an accessibility label, exists before Why. */
export function wireWhy(d: WireDraft): Line[] {
  if (d.panel !== 'why' || !wireFeedback(d)) return [];
  const load = wireLoads[d.id];
  const { points, areaMm2, lengthM } = load;
  const { lastLinear, k, E, win, strips } = wireInput(load);
  const [zero] = points[0];
  const [dial, force] = points[lastLinear - 1];
  switch (d.stage) {
    case 'span': {
      const rises = points.slice(1).map(([, f], i) => f - points[i][1]);
      return [
        `Each step moves the dial ${(points[1][0] - zero).toFixed(2)} mm. The force rises are **${rises.join(', ')} N**.`,
        `Equal rises over equal steps give one gradient. It changes between readings ${lastLinear} and ${lastLinear + 1}.`,
        'More closely spaced measurements there would narrow down exactly where the line starts to bend.',
      ];
    }
    case 'E': return [
      'Use the widest interval with a constant slope. The dial did not start at zero, so subtract its first reading.',
      {
        expression: [[variable('k'), '=', fraction(`${force} − 0`, `${dial.toFixed(2)} − ${zero.toFixed(2)}`)], [`= ${k} N/mm`]],
        spoken: `Stiffness is ${force} newtons divided by ${dial.toFixed(2)} minus ${zero.toFixed(2)} millimetres, or ${k} newtons per millimetre.`,
      },
      'Divide force by area and extension by length. The ratio of those two fractions gives Young modulus.',
      {
        expression: [[variable('E'), '=', fraction([variable('k'), variable('L')], [variable('A')])],
          ['=', fraction(`${k} × ${lengthM.toFixed(2)}`, areaMm2.toFixed(3))], [`= ${E} GPa`]],
        spoken: `E is k times L divided by A. With ${k} newtons per millimetre, ${lengthM} metres and ${areaMm2} square millimetres, E is ${E} gigapascals.`,
      },
      'Why GPa? 1 N/mm = 10³ N/m and 1 mm² = 10⁻⁶ m². Dividing by the area gives a factor of 10⁹ Pa.',
    ];
    case 'win': return [
      `Start at ${zero.toFixed(2)} mm, where the force is zero. Changes in dial reading equal changes in length.`,
      ...areaLines(points, strips, win),
      'This estimates work done on the wire. The loading record alone cannot tell us how much is recoverable.',
    ];
    case 'decision': return [
      'A bend means equal steps of extension now take different increases in force. That locates a change in slope, not the elastic limit.',
      'A wire can stretch nonlinearly and still recover. To check for a lasting change, compare the two settled zero-force readings.',
    ];
    case 'set': {
      const back = unloadWire(d.id);
      const end = back[back.length - 1][0];
      const { set } = wireReturn(load, back);
      return [
        'Read across at zero force. The gap between the start and end markers is the extra length left in the wire.',
        `${end.toFixed(2)} − ${zero.toFixed(2)} = **${set.toFixed(2)} mm**`,
        set === 0 ? 'No extension remains on the displayed readings. Curvature alone was not proof of plastic deformation.'
          : 'With a fixed reference, no slip and no delayed recovery in this model, the remaining extension is a permanent set.',
      ];
    }
    case 'wout': {
      const back = unloadWire(d.id);
      const { strips: signed, wout, net } = wireReturn(load, back);
      return [
        'Follow the measured return from the peak. The dial moves left, but the tensile force still pulls right.',
        ...areaLines(back, signed, wout),
        `The machine does **−${wout.toFixed(1)} mJ** on the wire as it moves back. The wire does **+${wout.toFixed(1)} mJ** on the machine.`,
        ...(net !== 0 ? [
          `${win.toFixed(1)} − ${wout.toFixed(1)} = **${net.toFixed(1)} mJ** not returned as work. This is not a heat measurement: the wire ends in a different state.`,
          `If it had retraced the loading path, all ${win.toFixed(1)} mJ would have come back, even with that bend.`,
        ] : [
          'The straight joins retrace one another. We resolve no work difference here, but the real paths could differ between readings.',
          'Getting back to the starting length does not guarantee equal work. Compare the whole paths, not just their ends.',
        ]),
      ];
    }
  }
}
