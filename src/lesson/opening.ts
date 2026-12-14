import type { Fig } from '../content/types.ts';
import { COPPER } from '../physics/materials.ts';

export type Observation = {
  label: string;
  setup?: string;
  note: string;
  /** Non-visual measurements and geometry, not duplicates of the visible lead. */
  before: string;
  after: string;
  fig: Fig;
};

/**
 * A reversible first observation, not another quiz. Use the same physical
 * apparatus as the lesson. Stop before the unknown in the next prediction.
 * The alternative belongs to the mounted screen only, never a saved answer.
 */
export function observation(fig: Fig): Observation | undefined {
  switch (fig.kind) {
    case 'crate':
      return fig.angle ? {
        label: 'Trace the pull',
        setup: 'Rose pulls a 40 kg crate with a 120 N force at 30° above the floor. The crate slides at a steady speed.',
        before: 'The rope rises to the right, with a tension of 120 N at 30° above horizontal. The crate travels right.',
        after: 'A force arrow marked T points up and right from a dot representing the crate.',
        note: 'Follow the rope from the crate towards Rose. The tension T acts along this sloping line.',
        fig: { ...fig, play: undefined, forces: ['T'] },
      } : {
        label: 'Along the floor',
        before: 'The crate starts at 2.0 metres per second to the right, with a horizontal rope attached.',
        after: 'The 150 N tension arrow is longer than the opposing 100 N friction arrow. Their resultant is 50 N right.',
        note: 'The rope pulls to the right. Friction acts to the left. Compare the lengths of those two arrows.',
        fig: { ...fig, play: undefined, forces: ['T', 'F'], values: true },
      };
    case 'lift': return {
      label: 'Show forces at rest',
      before: 'Bo stands on scales inside a stationary lift. The display reads 60.0 kg.',
      after: 'A dot represents Bo. An upward N arrow and a downward W arrow are the same length.',
      note: 'At rest, the scales push Bo up as strongly as gravity pulls him down. The two arrows balance.',
      fig: { ...fig, forces: ['W', 'N'] },
    };
    case 'fall': return {
      label: 'At release',
      before: 'The case falls between two vertical guides. At steady speed the upward drag arrow equals the downward weight arrow.',
      after: 'The speed reads zero. There is only one arrow: W pointing vertically down.',
      note: 'At the instant of release the case is still. It has weight, but there is no drag yet.',
      fig: { ...fig, play: undefined, at: 0 },
    };
    case 'wall': return {
      label: 'Before contact',
      before: 'The wall is on the right. After contact A moves left at 1.0 metres per second; B stays by the wall.',
      after: 'Each arrow points right towards the wall. Both velocities read positive 1.5 metres per second.',
      note: 'Freeze the run before the wall. Both trolleys have the same momentum. Only their buffers differ.',
      fig: { ...fig, play: undefined, at: 'before' },
    };
    case 'collide': return {
      label: 'Read the signs',
      before: 'Trolley A, 0.80 kg, and trolley C, 1.20 kg, approach each other on a straight track.',
      after: 'A: positive 1.5 metres per second. C: negative 1.0 metre per second. Both momentum totals are still unknown.',
      note: 'Take right as positive. A has a positive velocity and C a negative one. Both masses stay positive.',
      fig: { ...fig, play: undefined, ledger: 'afterCheck' },
    };
    case 'spanner': return {
      label: 'Isolate Priya',
      before: 'Priya pulls 30 cm from the nut at 30°. Tom pulls 20 cm from the nut at 90°.',
      after: 'The spanner points right. From its outer end the force arrow goes up and left at 30° to the shaft.',
      note: 'Look at the angle between the spanner and Priya’s pull. Only part of her pull is at right angles.',
      fig: { ...fig, pulls: fig.pulls.slice(0, 1) },
    };
    case 'broom': return {
      label: 'Mark the cut',
      before: 'A horizontal broom rests on a finger close to the brush at the right.',
      after: 'A dashed vertical line passes through the handle directly above the finger, near the brush.',
      note: 'The cut goes through the balance point. Notice how much more of the handle lies on one side.',
      fig: { ...fig, cut: true },
    };
    case 'platform': return {
      label: 'Trace the forces',
      before: 'Both displacements point 30 m right. One case is carried above the ground; the other rolls on wheels.',
      after: 'Nadia applies 147 N vertically up. Omar pulls with 40 N angled 60° above the horizontal.',
      note: 'Follow each hand’s force arrow. Now compare its direction with the way the suitcase moves.',
      fig: { ...fig, play: undefined, forces: true },
    };
    case 'kinetic': return {
      label: 'First stage only',
      before: 'A rightward arrow above the car indicates the speed at the end of the run: 20 metres per second.',
      after: 'A shorter rightward arrow shows the car at 10 metres per second, half its final speed.',
      note: 'The car gains 10 m s⁻¹ in each stage. The first stage starts from rest; the second starts at 10 m s⁻¹.',
      fig: { ...fig, play: undefined, v: fig.v / 2 },
    };
    case 'cliff': return {
      label: 'Follow B',
      before: 'Three paths share the same starting point on the cliff. A rises first, B starts level and C starts downwards.',
      after: 'B leaves the cliff with a horizontal velocity. The path curves down to the sea, 20 m below.',
      note: 'B starts horizontally. Watch its path bend down as gravity changes its vertical velocity.',
      fig: { ...fig, stones: fig.stones.filter(s => s.id === 'B') },
    };
    case 'ride': return {
      label: 'Mark one second',
      before: 'The cyclist moves right. The drag arrow points left and the driving force points right. Each is 9.0 N.',
      after: 'Two road markers are separated by a distance of 6.0 m along the direction of travel.',
      note: 'The posts are one second of riding apart. In that second Kira moves 6.0 m against the drag.',
      fig: { ...fig, perSecond: true },
    };
    case 'tank': return {
      label: 'Measure displacement',
      before: 'The boat has mass 0.30 kg. With the steel on board the water is 14.00 cm deep in a tank of base area 500 square centimetres.',
      after: 'The boat alone displaces 300 cubic centimetres. The load adds 780, for a total of 1080 cubic centimetres.',
      note: 'The boat pushes water aside. Compare the volume it displaces empty with the volume it displaces when loaded.',
      fig: { ...fig, pushed: 'shown' },
    };
    case 'tube': return {
      label: 'Follow the small ball',
      before: 'A tube is marked at 8 and 18 cm. The 2.0 mm ball reaches 1.01 centimetres per second. The other speed is unknown.',
      after: 'Only the smaller ball remains in the tube. The two timing marks are 10 cm apart.',
      note: 'Once the small ball settles to steady speed, equal time intervals give equal distances.',
      fig: { ...fig, balls: fig.balls.slice(0, 1), ask: undefined, play: true },
    };
    case 'spring': return {
      label: 'Show extension',
      before: 'Two views beside a ruler: the spring ends at 10 cm unloaded and at 16 cm under 3.0 N.',
      after: 'A bracket spans the gap between the unloaded end at 10.0 cm and the loaded end at 16.0 cm. The 3.0 N weight adds 6.0 cm.',
      note: 'The hook moves 16.0 − 10.0 = 6.0 cm. That extra length is the extension. What if Lena cuts the spring in half?',
      fig: { ...fig, rows: ['load', 'ext'] },
    };
    case 'wire': return {
      label: 'See the wire ends',
      before: 'A is 1.5 m long and 0.50 mm across. B is 3.0 m long and 1.00 mm across. Both carry the same load.',
      after: 'Circles show the cross sections. Diameters run across their centres: 0.50 mm for A, 1.00 mm for B.',
      note: 'Both wire ends are drawn on the same scale. The full width is a diameter, not a radius.',
      fig: { ...fig, panel: 'section' },
    };
    case 'material': {
      const { yieldStrain, yieldStress } = COPPER;
      const bend = `strain ${yieldStrain} and stress ${yieldStress / 1e6} MPa`;
      return {
        label: 'First slope only',
        before: `The line becomes less steep at ${bend}. No unloading path is drawn.`,
        after: `The straight line runs from the origin to ${bend}. The rest of the curve is hidden.`,
        note: `${yieldStress / 1e6} MPa ÷ ${yieldStrain} = ${fig.E / 1e9} GPa. This initial slope gives the Young modulus of the wire.`,
        fig: { ...fig, reach: yieldStrain * 1000 },
      };
    }
    case 'launcher': return {
      label: 'Plot force',
      before: 'A ball compresses a horizontal spring. A leftward force of 12 N holds it 3.0 cm from the unloaded position.',
      after: 'Force against compression is a straight line from the origin to 12 N at 3.0 cm.',
      note: 'Force builds from zero to 12 N. The final push is not the force throughout the compression.',
      fig: { ...fig, panel: 'graph', ask: 'unknown' },
    };
    default: return undefined;
  }
}
