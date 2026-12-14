// Practice fingerprints the entire authored item. Keep the saved object and all
// mark-bearing IDs intact; project the new experiment and language at the view boundary.
import { study } from './forces-studies.ts';
import { LAB } from './force-and-acceleration.ts';
import { EXAM } from './normal-reaction.ts';
import type { Fig, Screen } from './types.ts';
import { keepUnitsIn } from './units.ts';

type Copy = {
  kind: Screen['kind']; prompt: string; why?: string;
  observation?: Fig; hints?: Record<string, string>; steps?: Record<string, string>;
  choose?: string; parts?: Record<string, string>; labels?: Record<string, string>;
};

const notes: Record<string, Copy> = keepUnitsIn({
  'free-body/forces': {
    kind: 'sort', prompt: 'Isolate the crate. Sort forces on the crate from forces it exerts.',
    observation: { kind: 'crate', m: 40, by: 'rope', force: 120, angle: 30, forces: [] },
    why: 'Name the receiver of each force. Earth, the floor and the rope all act on the crate. The forces the crate exerts belong on the floor and rope diagrams.',
  },
  'free-body/motion': {
    kind: 'spotError', prompt: 'The rope comes loose. The crate is still sliding right. Find the error in Hugo’s notes.',
    why: 'Right is the direction of motion. The only horizontal interaction left is sliding friction to the left. That changes the velocity until the crate stops.',
  },
  'free-body/wall': {
    kind: 'tapFig', prompt: 'The ladder touches a perfectly smooth wall. Where does the wall’s force point?',
    hints: { perp: 'Trace the surface that pushes. Which surface cannot exert friction here?', up: 'An upward force along that wall would require friction.' },
    why: 'A smooth contact can push only perpendicular to its own surface. The wall is vertical, so it pushes the top of the ladder horizontally to the left.',
  },
  'free-body/foot': {
    kind: 'choice', prompt: 'The wall pushes left with force S. The ladder stays put. Find the friction at its foot.',
    labels: { away: 'S to the left', right: 'S to the right', weight: 'W to the right' },
    why: 'The wall pushes left. Without static friction the foot would slip left. A rightward friction force of equal size keeps the horizontal resultant zero.',
    hints: { zero: 'The ladder does not slip. What prevents it from slipping?', weight: 'Weight acts vertically. Look for an arrow along the floor.' },
  },
  'free-body/friction': {
    kind: 'choice', prompt: 'A 120 N rope rises 30° above the floor. The crate slides straight at constant speed. Find the friction.',
    why: 'The velocity is constant, so the horizontal resultant is zero. Only the horizontal projection of the tension needs balancing: F = 120 cos 30° ≈ 104 N to the left.',
    hints: { zero: 'Zero resultant can mean two forces cancel. Which part of the rope pulls forwards?' },
  },
  'free-body/normal': {
    kind: 'build', prompt: 'The crate weighs 392 N. The 120 N rope slopes up at 30°. How much support must the floor provide?',
    choose: 'Which equation balances the vertical forces?',
    why: 'The rope provides 120 sin 30° = 60 N of support. The floor provides the rest: N = 392 − 60 = 332 N.',
  },
  'free-body/hook-again': {
    kind: 'choice', prompt: 'Rose pulls up at an angle. Why does the floor carry less than the crate’s full weight?',
    labels: { friction: 'Friction supports it', moving: 'Motion reduces W', rope: 'The rope shares the load' },
    why: 'The upward forces share the load. Tension supplies 60 N and the floor supplies about 332 N. The weight is still about 392 N.',
  },
  'free-body/table': {
    kind: 'sort', prompt: 'A box rests on a table. Keep only the forces that belong on the box’s diagram.',
    observation: study('box', 'Box at rest'),
    hints: { earth: 'Gravity works both ways. Which body receives this pull?', pressing: 'Who feels the downward contact force?' },
    why: 'The two forces on the box are gravity from Earth and contact from the table. The box also pulls Earth and presses the table, but those forces act elsewhere.',
  },
  'free-body/pole': {
    kind: 'build', prompt: 'A pole pushes a 392 N crate at 30° below horizontal with 120 N. It slides steadily on level ground. Find the normal reaction.',
    why: 'The pole now pushes down with 120 sin 30° = 60 N. The floor supports both downward forces: N = 392 + 60 = 452 N.',
  },
  'free-body/ice': {
    kind: 'choice', prompt: 'On smooth ice, two people push a box: 120 N right and 200 N left. Which way is it moving at this instant?',
    labels: { left: 'Left', 'right-way': 'Right', rest: 'At rest', right: 'Cannot tell' },
    why: 'An 80 N resultant left fixes the acceleration. A rightward slide would slow; a leftward slide would speed up. The velocity might even be zero at this instant.',
    hints: { left: 'Could a box already sliding right still be moving right just after the pushes begin?', rest: 'Zero velocity is possible at one instant. Is it the only possibility?' },
  },
  'free-body/ladder-card': {
    kind: 'examCard', prompt: 'A uniform 12 kg ladder rests at 65° to a rough floor. The wall is smooth. Use g = 9.81 N kg⁻¹.',
    labels: { right: 'Horizontally left', ladder: 'Normal to the ladder' },
    parts: { a: 'the direction of the contact force at the top.', b: 'the friction at the foot. For this ladder the wall’s push is S = W ÷ (2 tan θ), with θ measured from the floor.' },
  },
  'f-ma/first-a': {
    kind: 'build', prompt: 'A 40 kg crate slides right. Pull T is 150 N right and friction F is 100 N left. Find the acceleration.',
    choose: 'Right is positive. Which equation fits?',
    labels: { right: 'a = (T − F) ÷ m', pull: 'a = T ÷ m', added: 'a = (T + F) ÷ m' },
    why: 'Vertical forces cancel. Along the floor, 150 − 100 = +50 N. Dividing by 40 kg gives +1.25 m/s².',
  },
  'f-ma/lab-a': {
    kind: 'choice', prompt: 'The hanger weighs 1.962 N. On a smooth bench, how fast does the trolley gain speed while the string is taut?',
    why: 'The string pulls the trolley right and the hanger up. Add T = 0.80a and 1.962 − T = 0.20a. T cancels, leaving 1.962 N to accelerate 1.00 kg.',
    hints: { 'trolley-only': 'The hanging mass is moving too. Which mass did you leave out?', free: 'Compare the two forces on the hanger. Is it in free fall?' },
  },
  'f-ma/lab-graph': {
    kind: 'graphPick', prompt: 'Start at rest. The hanger lands after 0.50 m. Which graph fits the trolley?',
    why: 'At first the tension gives a constant positive slope. The string goes slack at about 0.71 s. The slope drops to zero but the velocity stays at 1.40 m/s.',
    hints: { A: 'A positive slope still needs a forward force. What can supply one after landing?', C: 'A negative slope requires a backward force. The track is smooth.' },
  },
  'f-ma/slack': {
    kind: 'order', prompt: 'A smooth trolley keeps rolling after the hanger lands. Explain the final equal gaps in order.',
    observation: { kind: 'pulley', ...LAB, at: 'landed', play: true },
    steps: { lands: 'The hanger lands and the string slackens.', nothing: 'Tension vanishes. The smooth track exerts no friction.', zero: 'The trolley’s resultant and acceleration are zero.', steady: 'It keeps its landing speed of 1.40 m/s.' },
    why: 'Each equal time interval adds the same displacement. With no resultant, the trolley keeps the velocity it had when the string went slack.',
  },
  'f-ma/double': {
    kind: 'estimate', prompt: 'Second run: 300 N right, 100 N left. Set the acceleration of the same 40 kg crate.',
    why: 'The resultant is +200 N. Divide by the unchanged 40 kg to find +5.00 m/s², four times the first acceleration.',
  },
  'f-ma/hook-again': {
    kind: 'choice', prompt: 'The pull doubled from 150 N to 300 N. Why did acceleration rise by a factor of four?',
    labels: { mass: 'The mass falls', friction: 'Friction disappears', resultant: 'Net force: 50 to 200 N' },
    why: 'Each run loses the same 100 N from the forward total. Compare the two differences: 300 − 100 = 200 N and 150 − 100 = 50 N. Their ratio is four.',
  },
  'f-ma/rocket': {
    kind: 'build', prompt: 'A vertical fan gives a 0.50 kg test platform 8.0 N of upward thrust. Ignore drag. Find its acceleration in free flight.',
    observation: study('fan', 'Fan platform'),
    why: 'Net force: 8.0 − 4.905 = 3.095 N up. Divide by 0.50 kg for +6.19 m/s².',
  },
  'f-ma/book-graph': {
    kind: 'graphPick', prompt: 'A book slides right on a level desk. Sliding friction is constant until it stops. Which velocity trace fits?',
    observation: study('book', 'After the hand lets go'),
    why: 'While the book slides, friction gives a constant negative slope. At rest there is no horizontal push, so the graph stays on zero.',
  },
  'f-ma/puck': {
    kind: 'choice', prompt: 'The stick is clear. A puck glides steadily on level ice. Ignore friction and drag. Which forces remain?',
    observation: study('glide', 'After contact'),
    labels: { right: 'Weight and support', forward: 'Weight, support, push', weight: 'Weight alone', friction: 'Four balanced forces' },
    why: 'The stick changed the velocity during contact. A steady glide needs no further push. Weight and the normal reaction still act and balance vertically.',
    hints: { forward: 'An interaction needs a source. What could still push the puck forwards?', weight: 'If gravity acted alone, what would happen vertically?' },
  },
  'f-ma/tow': {
    kind: 'examCard', prompt: 'A car pulls a trailer along a level road. The bar is light and rigid. Neglect resistive forces.',
    parts: { a: 'the common acceleration of the two vehicles.', b: 'why the bar tension is smaller than the driving force. Consider the trailer alone.' },
  },
  'normal-reaction/at-rest': {
    kind: 'choice', prompt: 'Before the lift moves, compare the push N from the scales with Bo’s weight W.',
    why: 'Both forces act on Bo. At rest, vertical acceleration is zero, so N − W = 0. These forces balance even though they come from different interactions.',
  },
  'normal-reaction/slowing': {
    kind: 'tapFig', prompt: 'Bo travels up but loses speed. Choose the upward push N relative to his weight W.',
    why: 'The velocity points up but shrinks. The acceleration points down, so gravity must exceed the push. The N arrow is shorter than W.',
    hints: { longer: 'A larger push would speed Bo up on this ride. Is that what the lift is doing?' },
  },
  'normal-reaction/calc': {
    kind: 'build', prompt: 'Momo has mass 80 kg. Find the upward push from the scales as the lift accelerates up at 1.2 m/s².',
    choose: 'Start from N − mg = ma. Isolate the contact force.',
    why: 'Supporting Momo takes 784.8 N. Accelerating Momo upward takes another 96 N. The scales supply both: N = 80(9.81 + 1.2) = 880.8 N.',
  },
  'normal-reaction/reading': {
    kind: 'estimate', prompt: 'The lift accelerates up at 1.5 m/s² with 60 kg Bo inside. Set the scales’ display in kg.',
    why: 'First find the force: N = 60(9.81 + 1.5) = 678.6 N. The scale converts it to a reading of 678.6 ÷ 9.81 ≈ 69.2 kg.',
  },
  'normal-reaction/hook-again': {
    kind: 'choice', prompt: 'Bo steps in at 60.0 kg. The display jumps to 69.2 kg as the lift starts up. Why?',
    why: 'Bo’s mass and weight are unchanged. The upward resultant requires a larger contact force. The scale interprets that extra push as extra kilograms.',
  },
  'normal-reaction/pair-sort': {
    kind: 'sort', prompt: 'Find the receiver of each force. Sort one interaction between two bodies from two forces balancing on one body.',
    observation: study('lamp', 'Two contacts at rest'),
    why: 'A third-law pair swaps the source and receiver in a single interaction. A balanced pair here has one receiver and two different sources.',
  },
  'normal-reaction/down-slow': {
    kind: 'build', prompt: 'A 75 kg passenger rides down. The lift loses 2.0 m/s of speed each second. Find the floor’s upward push.',
    why: 'Watch the lift: −4 to −2 m/s in one second is a change of +2 m/s. The floor pushes harder than usual: 75(9.81 + 2.0) = 885.75 N.',
  },
  'normal-reaction/scales-sort': {
    kind: 'sort', prompt: 'Bo sits on the scales. Which body receives each force?',
    observation: { kind: 'lift', m: 60, a: 0, forces: [] },
    hints: { own: 'Earth attracts the measuring instrument as well as Bo. Which one is this force on?', press: 'Bo supplies this push. Which object feels it?' },
    why: 'Earth pulls down on each body separately. The contact contributes two forces: an upward one on Bo and a downward one on the scales.',
  },
  'normal-reaction/free-fall': {
    kind: 'choice', prompt: 'Imagine the lift, Bo and the scales in free fall together. What normal force acts on 60 kg Bo?',
    why: 'Both Bo and the platform accelerate at −g. The spring no longer needs to push up. N = m(g − g) = 0 even though gravity still acts.',
  },
  'normal-reaction/passenger': {
    kind: 'examCard', prompt: 'A 55 kg rider starts down from rest in a lift accelerating at 1.0 m/s². Use g = 9.81 N kg⁻¹.',
    observation: { kind: 'lift', ...EXAM, motion: { u: 0, text: 'starting down' }, forces: [] },
    parts: { a: 'the direction of the net force on the rider.', b: 'the upward force from the floor on the rider.' },
  },
  'terminal-velocity/start-a': {
    kind: 'choice', prompt: 'Ines (70 kg) lets go in still air. At the instant of release her speed is zero. Ignore upthrust. Find her acceleration.',
    why: 'Zero speed means zero drag, not zero acceleration. Only weight acts at release. Dividing mg by m leaves g = 9.81 m/s² downwards.',
    hints: { zero: 'A zero on the speedometer tells you nothing about its next reading. Is any force unbalanced?' },
  },
  'terminal-velocity/why-steady': {
    kind: 'order', prompt: 'Why is the trace almost level by 15 s? Put the changes in order.',
    steps: { faster: 'As speed rises, the air pushes harder.', shrinks: 'Weight stays fixed, so W − D shrinks.', a: 'Acceleration falls, reducing the slope.', equal: 'At 50 m/s, drag would equal weight.', steady: 'Zero resultant would keep that speed constant.' },
    why: 'At 15 s the slope is still slightly positive. At the limiting speed the two forces would each be 686.7 N. The trace would be level, well above zero.',
  },
  'terminal-velocity/chute-graph': {
    kind: 'graphPick', prompt: 'Down is positive. The canopy starts opening at 15 s, near 50 m/s. Which trace shows the whole fall?',
    why: 'The open canopy initially makes drag greater than weight. Velocity falls but stays positive. The curve settles near +6.0 m/s as drag returns to the value of the weight.',
  },
  'terminal-velocity/chute-dir': {
    kind: 'choice', prompt: 'Ines slows from nearly 50 m/s towards 6 m/s. Compare the net force during braking and during steady descent.',
    labels: { down: 'Down, then zero', right: 'Up, then zero', zero: 'Always zero', 'up-moving': 'Always up' },
    why: 'The graph stays above zero but slopes down. Ines still descends while accelerating up. Later the slope reaches zero, so drag and weight balance again.',
  },
  'terminal-velocity/peak': {
    kind: 'build', prompt: 'During opening, take drag as 5.0 times the 70 kg diver’s weight (3433.5 N of drag). Find her acceleration with up positive.',
    why: 'Count five weights upwards and one downwards. Four remain upwards, so a = (5mg − mg) ÷ m = 4g = 39.24 m/s² upwards.',
  },
  'terminal-velocity/vt-build': {
    kind: 'build', prompt: 'Before opening, the 70 kg diver has drag constant k = 0.27468 N s² m⁻². Find the terminal velocity for this posture.',
    choose: 'With kv² = mg, which expression gives v?',
    why: 'Set drag equal to weight. Then v² = mg ÷ k = 686.7 ÷ 0.27468 = 2500 m²/s². Take the positive speed: 50.0 m/s downwards.',
  },
  'terminal-velocity/hook-again': {
    kind: 'estimate', prompt: 'One paper case settles at 1.20 m/s. Nest four so k stays fixed. Set the stack’s terminal speed.',
    why: 'Four cases need four times the drag. Since drag scales with speed squared, the speed must double to 2.40 m/s.',
  },
  'terminal-velocity/cyclist': {
    kind: 'build', prompt: 'At 8.0 m/s the drag is 30 N. On a level road the cyclist drives with 120 N. Only drag opposes her. Find her top speed using D = kv².',
    why: 'Read the curve: going from 4 to 8 m/s quadruples drag. To balance 120 N instead of 30 N, double the speed again to 16 m/s.',
  },
  'terminal-velocity/tuck': {
    kind: 'graphPick', prompt: 'At 15 s Ines tucks in, reducing her area at nearly 50 m/s. Down is positive. Choose the velocity trace.',
    observation: study('tuck', 'Changing posture at 15 s'),
    why: 'At first the speed barely changes, but the smaller area reduces drag. Gravity now wins. Ines accelerates downwards until drag balances weight at a higher speed.',
  },
  'terminal-velocity/down': {
    kind: 'choice', prompt: 'A ball leaves a tower moving down faster than its terminal speed. How does its speed change in flight?',
    observation: study('drop', 'A fast start'),
    labels: { up: 'Rises', same: 'Stays constant', right: 'Falls towards terminal speed', zero: 'Falls to zero' },
    why: 'At this speed drag exceeds weight. The upward resultant reduces the downward speed. Drag then falls, so the speed approaches terminal speed from above.',
  },
  'terminal-velocity/shuttle': {
    kind: 'examCard', prompt: 'A 5.0 g shuttlecock falls in still air. At 3.0 m/s drag is 0.020 N. Ignore upthrust. Use g = 9.81 N kg⁻¹.',
    observation: study('shuttle', 'Shuttlecock at 3.0 m/s'),
    parts: { a: 'the acceleration at this instant.', b: 'why the speed approaches a constant value.' },
  },
});

export function forcesDisplay<T extends Screen>(lessonId: string, screen: T): T {
  const edit = notes[`${lessonId}/${screen.id}`];
  if (!edit || edit.kind !== screen.kind) return screen;
  const visible = { ...screen };
  function relabel<R extends { id: string; label: string }>(option: R) {
    const label = edit.labels?.[option.id];
    return label ? { ...option, label } : option;
  }
  if (visible.kind === 'examCard') {
    visible.context = edit.prompt;
    visible.parts = visible.parts.map(part => {
      const text = edit.parts?.[part.id] ?? part.text;
      return part.kind === 'choice' && edit.labels ? { ...part, text, options: part.options.map(relabel) } : { ...part, text };
    });
  }
  if ('prompt' in visible) visible.prompt = edit.prompt;
  if ('why' in visible && edit.why) visible.why = edit.why;
  // Give the cyclist’s calibration points a reading grid and separate lane for units.
  if (visible.kind === 'build' && visible.fig?.kind === 'plot' && visible.id === 'cyclist') {
    visible.fig = { ...visible.fig, measured: true };
  }
  if (edit.observation) {
    if (visible.kind === 'graphPick') visible.scene = edit.observation;
    else if (visible.kind === 'choice' || visible.kind === 'sort' || visible.kind === 'order' ||
      visible.kind === 'examCard' || visible.kind === 'build') visible.fig = edit.observation;
  }
  if (visible.kind === 'build' && visible.choose && edit.choose) {
    visible.choose = { ...visible.choose, prompt: edit.choose, options: visible.choose.options.map(relabel) };
  }
  if (visible.kind === 'order' && edit.steps) visible.steps = visible.steps.map(s => ({ ...s, text: edit.steps?.[s.id] ?? s.text }));
  function hint<R extends { id: string; hint?: string }>(item: R) {
    const value = edit.hints?.[item.id];
    return value ? { ...item, hint: value } : item;
  }
  if (visible.kind === 'sort') visible.items = visible.items.map(hint);
  if (visible.kind === 'choice' || visible.kind === 'tapFig') visible.options = visible.options.map(hint).map(relabel);
  if (visible.kind === 'graphPick') visible.graphs = visible.graphs.map(hint);
  return visible;
}
