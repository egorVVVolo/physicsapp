import type { MixCase } from './types';

export const matterCases: readonly MixCase[] = [
  {
    lessonId: 'density-upthrust',
    title: 'Lake delivery',
    scene: 'A raft takes on a crate and still floats. Track the water displaced in this salt lake.',
    readings: ['Before: 8 L', 'Crate: 6 kg', 'Lake: 1.2 kg/L'],
    method: {
      question: 'What weighs as much as the water displaced after loading?',
      options: [
        { label: 'The empty raft', cue: 'The raft settles deeper. What else does the water now support?' },
        { label: 'The raft and crate together' },
        { label: 'The crate alone', cue: 'The crate accounts for the extra water. What was already afloat?' },
      ],
      correct: 1,
      why: 'At rest, upthrust balances the whole load. That upthrust is the weight of the displaced water.',
    },
    solve: {
      question: 'How much water does the loaded raft displace in total?',
      options: [
        { label: '14 L', cue: 'Here 1 litre has a mass of 1.2 kg. Do you need a whole litre per kg?' },
        { label: '5 L', cue: 'That is the extra water. The raft was already displacing some.' },
        { label: '13 L' },
      ],
      correct: 2,
      why: 'The raft displaces 6 ÷ 1.2 = 5 L more for the crate. That makes 8 + 5 = 13 L.',
    },
  },
  {
    lessonId: 'viscosity',
    title: 'Drop race',
    scene: 'The same tiny ball falls at terminal speed in two oils of equal density. Stokes’ law applies.',
    readings: ['A: 6 mm/s', 'B: 2 mm/s'],
    method: {
      question: 'How large is the drag on the ball in each oil?',
      options: [
        { label: 'Weight alone', cue: 'Drag is not the only upward force on a submerged ball.' },
        { label: 'Weight plus upthrust', cue: 'Upthrust points up, just like drag. Which force points down?' },
        { label: 'Weight minus upthrust' },
      ],
      correct: 2,
      why: 'At steady speed, drag plus upthrust balances weight. Equal oil densities make the upthrust equal.',
    },
    solve: {
      question: 'How does the viscosity of oil B compare with that of A?',
      options: [
        { label: 'Three times as high' },
        { label: 'One third as high', cue: 'If both speed and viscosity fell, what would happen to the drag?' },
        { label: 'The same', cue: 'Equal density fixes upthrust. Would equal viscosity explain two speeds?' },
      ],
      correct: 0,
      why: 'Drag scales with viscosity × speed. In B the speed is one third as high, so viscosity must triple.',
    },
  },
  {
    lessonId: 'hooke',
    title: 'Camera swap',
    scene: 'Two identical vertical springs share a camera rig’s weight equally. Both stay linear.',
    readings: ['Rig: 12 N', 'Each: +3 cm', 'Camera: 8 N'],
    method: {
      question: 'Which load gives the measured stretch of one spring?',
      options: [
        { label: 'Half the rig’s weight' },
        { label: 'The whole rig’s weight', cue: 'The springs hang side by side. The second one also helps hold the rig.' },
        { label: 'Twice the rig’s weight', cue: 'Add the two upward pulls. Together they must balance the rig.' },
      ],
      correct: 0,
      why: 'The two springs together hold 12 N. Each takes 6 N for the same 3 cm of stretch.',
    },
    solve: {
      question: 'How far does one spring stretch with just the camera?',
      options: [
        { label: '2 cm', cue: 'That uses the stiffness of the pair. Only one spring is left.' },
        { label: '6 cm', cue: 'That would support the entire rig. Now only the camera hangs there.' },
        { label: '4 cm' },
      ],
      correct: 2,
      why: 'One spring needs 6 ÷ 3 = 2 N per centimetre. The 8 N camera stretches it by 4 cm.',
    },
  },
  {
    lessonId: 'young',
    title: 'Lantern test',
    scene: 'Identical lanterns hang on round wires of the same steel and initial length. Both stretch linearly.',
    readings: ['A: 1 mm across', 'B: 2 mm across', 'A grows 12 mm'],
    method: {
      question: 'What decides which wire has the greater strain?',
      options: [
        { label: 'The force alone', cue: 'Both carry equal loads. Is the pull spread over the same area?' },
        { label: 'Young’s modulus alone', cue: 'Both wires are made of the same steel. What changes with diameter?' },
        { label: 'Force per unit area' },
      ],
      correct: 2,
      why: 'Force per unit area is stress. With the same Young’s modulus, greater stress means greater strain.',
    },
    solve: {
      question: 'How far does wire B stretch?',
      options: [
        { label: '6 mm', cue: 'The diameter doubles. How does the area of a circle scale with diameter?' },
        { label: '3 mm' },
        { label: '12 mm', cue: 'The forces match but the thicker wire spreads its load over more metal.' },
      ],
      correct: 1,
      why: 'Double the diameter gives four times the area. B has a quarter of the stretch: 12 ÷ 4 = 3 mm.',
    },
  },
  {
    lessonId: 'material-graphs',
    title: 'After the pull',
    scene: 'A wire unloads along a straight line. Here are two force and extension readings.',
    readings: ['12 N at 10 mm', '6 N at 7 mm'],
    method: {
      question: 'How do you find the permanent stretch?',
      options: [
        { label: 'Use the last recorded extension', cue: 'At the second reading the wire still carries a load.' },
        { label: 'Extend the line to zero force' },
        { label: 'Extend it to zero extension', cue: 'Why assume the wire returns to its old length? What must actually vanish?' },
      ],
      correct: 1,
      why: 'A released wire carries no load. Its extension there shows how much permanent stretch remains.',
    },
    solve: {
      question: 'How much longer than its original length will the wire be?',
      options: [
        { label: '4 mm' },
        { label: '3 mm', cue: 'That is how much it shortens per 6 N removed. How much stretch remains?' },
        { label: '7 mm', cue: 'That reading still includes stretch from the final 6 N of load.' },
      ],
      correct: 0,
      why: 'Dropping from 12 N to 6 N recovers 3 mm. Removing the last 6 N leaves 7 − 3 = 4 mm.',
    },
  },
  {
    lessonId: 'strain-energy',
    title: 'Pinball plunger',
    scene: 'You slowly push in a pinball plunger. Its spring starts relaxed and stays linear. No friction.',
    readings: ['Work: 3 J', 'Travel: 10 cm'],
    method: {
      question: 'What gives the work on a force–compression graph?',
      options: [
        { label: 'The area under the line' },
        { label: 'The slope of the line', cue: 'Slope tells you force per metre. Work has units of force times distance.' },
        { label: 'The height at the end', cue: 'The height gives the last force. The spring pushed less at the start.' },
      ],
      correct: 0,
      why: 'Each small step adds force × distance to the work. Those strips fill the area under the line.',
    },
    solve: {
      question: 'What force holds the plunger at the end of the push?',
      options: [
        { label: '30 N', cue: 'That is the average force. The push grew steadily from zero.' },
        { label: '60 N' },
        { label: '600 N', cue: 'Check the conversion: 10 cm is a tenth of a metre, not a hundredth.' },
      ],
      correct: 1,
      why: 'The area is a triangle: 3 J = ½ × 0.1 m × final force. The final push is 60 N.',
    },
  },
];
