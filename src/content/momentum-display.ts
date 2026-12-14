// Practice identifies a banked question by its original content. Teach from
// updated copy while keeping the bank, stored attempts and evidence intact.
import type { ExamPart, Screen } from './types.ts';
import { keepUnitsIn } from './units.ts';

type Hints = Record<string, string>;
type Part = { text: string; why: string; chips?: Hints };
type Copy =
  | { kind: 'examCard'; context: string; parts: Record<string, Part> }
  | {
    kind: 'choice' | 'tapFig' | 'estimate' | 'build' | 'graphPick' | 'spotError' | 'sort' | 'order';
    prompt: string; why: string; hints?: Hints; instruction?: string; choose?: string; equations?: Hints;
  };

const copy: Record<string, Copy> = keepUnitsIn({
  'momentum/first-p': {
    kind: 'choice',
    prompt: 'Momentum is mass times velocity. A moves towards the wall at 1.5 m s⁻¹. Its mass is 0.80 kg. Find p.',
    hints: {
      'm-over-v': 'That divides by speed. A faster trolley of the same mass should carry more momentum.',
      'v-over-m': 'Try doubling the mass. Dividing by mass would make the momentum smaller.',
      newton: 'The number works. Now multiply the units too: kg times m s⁻¹. A newton measures a force.',
    },
    why: 'Multiply the mass and velocity: p = 0.80 × 1.5 = 1.20 kg m s⁻¹. The momentum arrow points the same way as A, towards the wall.',
  },
  'momentum/heavy-fast': {
    kind: 'choice',
    prompt: 'Both balls travel right. A 0.16 kg cricket ball reaches 35 m s⁻¹. A 5.0 kg bowling ball rolls at 1.2 m s⁻¹. Which carries more momentum?',
    hints: {
      cricket: 'Speed alone favours the cricket ball. Check how much more mass the other ball carries.',
      same: 'The products are close. Keep the decimal in the cricket ball’s momentum before comparing.',
    },
    why: 'The cricket ball carries 0.16 × 35 = 5.60 kg m s⁻¹. The slower bowling ball carries 5.0 × 1.2 = 6.00 kg m s⁻¹. Its arrow is longer by 0.40 kg m s⁻¹.',
  },
  'momentum/stop-build': {
    kind: 'build',
    prompt: 'Putty keeps trolley B at the wall. It arrived at +1.5 m s⁻¹ and has mass 0.80 kg. Find its signed change in momentum.',
    choose: 'Which expression compares the final momentum with the initial momentum?',
    equations: {
      flipped: 'That subtraction would take B from rest back to its incoming state. Follow the film forwards.',
      final: 'mv gives the momentum once B has stopped. Which term represents the motion it lost?',
    },
    hints: {
      wrongway: 'B moves towards the wall, then stops. At no point does it travel left.',
      p: 'The two values in brackets must both be velocities. Their difference is multiplied by the mass.',
      both: 'The wall stops B on its own track. A is not part of this calculation.',
    },
    why: 'Compare the two readings: B goes from +1.20 kg m s⁻¹ to zero. Δp = 0 − 1.20 = −1.20 kg m s⁻¹. The minus sign records the loss of rightward momentum.',
  },
  'momentum/head-on': {
    kind: 'build',
    prompt: 'A (0.80 kg) moves right at 1.5 m s⁻¹. C (1.20 kg) moves left at 1.0 m s⁻¹. Add their momenta with right positive.',
    hints: {
      plusC: 'Follow C’s arrow. Its velocity points left on an axis that increases to the right.',
      total: 'Pair each mass with its own velocity. These trolleys are still moving separately.',
    },
    why: 'A and C both move. Their momenta cancel: +1.20 + (−1.20) = 0 kg m s⁻¹. A zero total does not mean each trolley is at rest.',
  },
  'momentum/hook-again': {
    kind: 'estimate',
    prompt: 'Trolley A (0.80 kg) approaches at 1.5 m s⁻¹ and rebounds at 1.0 m s⁻¹. Set Δp with the incoming direction positive.',
    why: 'A stops and reverses: Δp = −0.80 − 1.20 = −2.00 kg m s⁻¹. B only stops. Its change has the smaller magnitude, 1.20 kg m s⁻¹.',
  },
  'momentum/dropped-sign': {
    kind: 'spotError',
    prompt: 'Ravi tracks a 0.80 kg trolley into a wall at 1.5 m s⁻¹ and back at 1.0 m s⁻¹. Find the first line that contradicts the motion.',
    hints: {
      u: 'Ravi chose the incoming direction as positive. That is a valid choice.',
      calc: 'His arithmetic matches the numbers he wrote. Check how he got the velocity after contact.',
      end: 'This repeats the result. Trace the sign of each velocity back to the motion.',
    },
    why: 'A positive velocity still points into the wall. Use −1.0 m s⁻¹ for the rebound. Δp = 0.80 × (−1.0 − 1.5) = −2.00 kg m s⁻¹.',
  },
  'momentum/skaters': {
    kind: 'build',
    prompt: 'One skater (70 kg) travels east at 3.0 m s⁻¹. Another (50 kg) travels west at 4.0 m s⁻¹. Find the pair’s momentum, taking east as positive.',
    hints: {
      plusB: 'The second skater is going west. Give that velocity the opposite sign to the first.',
      total: 'The skaters pass one another at different velocities. Their combined mass has no single shared velocity here.',
    },
    why: 'The lighter skater is faster but carries only 200 kg m s⁻¹ west. The other carries 210 kg m s⁻¹ east. Their total is +10 kg m s⁻¹, due east.',
  },
  'momentum/drop-error': {
    kind: 'spotError',
    prompt: 'A 0.50 kg ball falls from rest for 1.2 s. Ignore air resistance and take down as positive. Which line gives the wrong physics?',
    hints: {
      data: 'The ball starts from rest and accelerates downwards. Both signs fit the chosen direction.',
      v: 'Keep this velocity unrounded. Check which two quantities are multiplied in the last line.',
    },
    why: 'The seconds already enter through v = gt. Multiplying mass by time gives kg s. Use p = 0.50 × 11.772 ≈ 5.89 kg m s⁻¹ downwards.',
  },
  'momentum/tennis': {
    kind: 'choice',
    prompt: 'A 0.058 kg ball travels at 30 m s⁻¹ into a wall and leaves at 22 m s⁻¹ in the opposite direction. Find the size and direction of Δp.',
    hints: {
      speeds: 'A speed difference of 8 m s⁻¹ describes a ball still going the same way. Follow the reversal through zero.',
      before: 'This would stop the ball at the wall. Account for the momentum it gains on the way back.',
      toward: 'The size fits. Check whether the wall pushes the ball towards itself or away.',
    },
    why: 'Take the incoming direction as positive. The velocity change is −22 − 30 = −52 m s⁻¹. Multiplying by 0.058 gives −3.016 kg m s⁻¹, about 3.02 kg m s⁻¹ away from the wall.',
  },
  'momentum/rebound': {
    kind: 'examCard',
    context: 'A 500 g trolley reaches a wall at 1.4 m s⁻¹. Its rebound speed is 0.6 m s⁻¹. Use the direction towards the wall as positive.',
    parts: {
      a: {
        text: 'the signed change in momentum of the trolley.',
        why: 'Convert the mass to 0.500 kg. The velocity crosses zero, so Δp = 0.50 × (−0.6 − 1.4) = −1.00 kg m s⁻¹.',
        chips: { grams: 'The mass is given in grams. Convert it to kilograms before multiplying.' },
      },
      b: {
        text: 'why the magnitude of the change exceeds the incoming momentum. Start before contact.',
        why: 'Stopping accounts for −0.70 kg m s⁻¹. The rebound adds a further −0.30 kg m s⁻¹ in the same direction. Together these changes have magnitude 1.00 kg m s⁻¹.',
      },
    },
  },

  'collisions/stick': {
    kind: 'estimate',
    prompt: 'On a smooth, level track, 0.80 kg trolley A hits an identical stationary trolley B at 1.5 m s⁻¹. Estimate their speed once the putty joins them.',
    why: 'A brings 0.80 × 1.5 = 1.20 kg m s⁻¹. B starts at rest. Sharing that momentum between 1.60 kg halves the speed to 0.75 m s⁻¹.',
  },
  'collisions/stick-graph': {
    kind: 'graphPick',
    prompt: 'A moves at 1.5 m s⁻¹ and sticks to identical trolley B at rest on a smooth, level track. Which velocity graph fits both?',
    why: 'The trolleys stay together, so both traces must end at one speed. With equal masses, A loses just as much speed as B gains. Their traces meet halfway between 0 and 1.5 m s⁻¹.',
  },
  'collisions/recoil': {
    kind: 'order',
    prompt: 'A and C start at rest on a smooth, level track. A light spring pushes them apart. Start with the initial state and explain why the lighter trolley moves faster.',
    why: 'A carries −0.48 kg m s⁻¹. C carries +0.48 kg m s⁻¹. The lighter A needs more speed to match C’s momentum in magnitude.',
  },
  'collisions/bounce': {
    kind: 'choice',
    prompt: 'On a smooth, level track A (0.80 kg) travels right at 1.5 m s⁻¹ into stationary C (1.20 kg). A bounces left at 0.30 m s⁻¹. Find C’s velocity.',
    hints: {
      sign: 'This treats both trolleys as moving right after contact. A’s arrow now points the other way.',
      'left-out': 'This gives all the initial momentum to C and leaves none for A. Check A’s rebound.',
      'a-speed': 'A and C have different masses. Compare signed momenta rather than passing A’s speed to C.',
    },
    why: 'Before contact the total is +1.20 kg m s⁻¹. A now carries −0.24 kg m s⁻¹. C needs +1.44 kg m s⁻¹ to restore the total, so v = 1.44 ÷ 1.20 = +1.20 m s⁻¹.',
  },
  'collisions/ramp': {
    kind: 'sort',
    prompt: 'Take the named trolley, pair or puck as your system. Does their total momentum stay constant? The track and the ice are level.',
    hints: {
      stick: 'The putty pushes between two members of the system. Look for an outside force along the track.',
      ramp: 'Resolve the weight along the slope. The normal force acts at right angles to that direction.',
      skaters: 'A push from one skater on the other transfers momentum within the pair.',
      puck: 'The ice is outside your system. Its friction acts against the motion.',
    },
    why: 'The smooth level cases have only internal horizontal pushes. Gravity has a component down the slope. Rough ice exerts friction on the puck.',
  },
  'collisions/head-on': {
    kind: 'build',
    prompt: 'On a smooth, level track A (0.80 kg) moves right and D (0.40 kg) moves left. Both travel at 1.5 m s⁻¹. They stick. Find their velocity, right positive.',
    choose: 'Which expression accounts for both masses after contact?',
    equations: {
      average: 'A simple average works for equal masses. Here each velocity needs its own mass as a weight.',
      one: 'The numerator gives the momentum of both trolleys. Which mass carries it after they stick?',
    },
    hints: {
      uC: 'Use D’s speed in this run. Both trolleys approach at the same speed.',
      ab: 'Add only the masses involved in this collision: A and D.',
    },
    why: 'The speeds match but the momenta differ. The signed total is +1.20 − 0.60 = +0.60 kg m s⁻¹. The joined mass is 1.20 kg, so v = +0.50 m s⁻¹, to the right.',
  },
  'collisions/hook-again': {
    kind: 'choice',
    prompt: 'A (0.80 kg) at +1.5 m s⁻¹ and C (1.20 kg) at −1.0 m s⁻¹ stick on a smooth, level track. What velocity do they share?',
    hints: {
      averaged: 'An arithmetic mean gives the two velocities equal weight. C has more mass.',
      sizes: 'The two momentum arrows point in opposite directions. Add their signed values.',
    },
    why: 'A brings +1.20 kg m s⁻¹ and C brings −1.20 kg m s⁻¹. The putty makes the full 2.00 kg move at one velocity. Only zero velocity gives zero total momentum.',
  },
  'collisions/wagons': {
    kind: 'build',
    prompt: 'A 25 000 kg wagon travelling right at 3.0 m s⁻¹ couples to a stationary 15 000 kg wagon on a smooth, level track. Find the shared velocity, right positive.',
    hints: {
      rest: 'The stationary wagon contributes no initial momentum. Once coupled, its mass is part of the moving pair.',
      half: 'Halving the speed would suit an identical second wagon. Use the actual combined mass.',
    },
    why: 'The wagons carry 25 000 × 3.0 = 75 000 kg m s⁻¹ between them. The 40 000 kg pair travels at +1.875 m s⁻¹, about +1.88 m s⁻¹ to the right.',
  },
  'collisions/gliders': {
    kind: 'spotError',
    prompt: 'On a level air track P (2.0 kg) moves right at 3.0 m s⁻¹. Q (1.0 kg) moves left at 2.0 m s⁻¹ and rebounds right at 2.0 m s⁻¹. Where does Dev first slip up?',
    hints: {
      signs: 'Dev chose right as positive. His two starting velocities match that choice.',
      after: 'The final velocities belong in this equation. Check the total Dev carried into it.',
      end: 'This reports Dev’s calculation. Trace the sign of Q’s incoming momentum.',
    },
    why: 'Q starts left, so the total is 6.0 − 2.0 = 4.0 kg m s⁻¹. Q leaves with +2.0 and P carries the other +2.0. P moves right at 1.0 m s⁻¹.',
  },
  'collisions/falling': {
    kind: 'choice',
    prompt: 'Choose a freely falling ball alone as the system. Its speed increases. Which statement explains what happens to its momentum?',
    hints: {
      conserved: 'Gravity can change momentum without touching the ball.',
      collisions: 'The same conservation test applies between collisions. Look at the net external force.',
      speed: 'For a ball of fixed mass, what does increasing speed do to the size of mv?',
    },
    why: 'Earth pulls the ball down. Its downward speed grows, so its momentum grows too.',
  },
  'collisions/release': {
    kind: 'examCard',
    context: 'A compressed spring of negligible mass separates A (0.80 kg) and C (1.20 kg), initially at rest on a smooth, level track. A leaves at 0.90 m s⁻¹ to the left. Right is positive.',
    parts: {
      a: {
        text: 'the velocity of C as the spring releases.',
        why: 'A leaves with −0.72 kg m s⁻¹. C must carry +0.72 kg m s⁻¹. Its velocity is +0.72 ÷ 1.20 = +0.60 m s⁻¹.',
        chips: { total: 'The trolleys move apart. Only C’s mass travels with C’s velocity.' },
      },
      b: {
        text: 'the total momentum of the two trolleys immediately after release.',
        why: 'Take both trolleys and the spring together. The pushes are internal and the track supplies no horizontal force. The spring carries negligible momentum, so the two trolley momenta still sum to zero.',
      },
    },
  },

  'moments/tom': {
    kind: 'choice',
    prompt: 'Tom pulls with 40 N at right angles to the spanner, 20 cm from the nut. Multiply force by perpendicular distance to find his moment.',
    hints: {
      cm: 'The calculation uses centimetres. Change 20 cm to metres before multiplying.',
      divided: 'Moving the hand farther out should increase the moment for the same pull. Check your operation.',
      unit: 'Your number works. Include the distance as well as the force in the unit.',
    },
    why: 'Tom uses the full 0.20 m arm. The upward pull gives 40 × 0.20 = 8.0 N m anticlockwise.',
  },
  'moments/pole-x': {
    kind: 'tapFig',
    prompt: 'Which distance sets the sign’s moment about the wall fixing?',
    instruction: 'Tap a ring on the diagram.',
    hints: {
      along: 'The pole would be the lever arm for a force at right angles to it. Trace the sign’s vertical pull instead.',
      height: 'Height runs parallel to the weight. You need the shortest route from the fixing to its line.',
    },
    why: 'Extend the weight arrow down past the sign. The shortest route from the fixing to this vertical line runs straight across, horizontally.',
  },
  'moments/pole-error': {
    kind: 'spotError',
    prompt: 'A 2.0 m pole rises to the right at 30° above horizontal. A 50 N sign hangs from its tip. Find Maya’s first error in the moment about the wall fixing.',
    hints: {
      w: 'Gravity points down regardless of the angle of the pole.',
      m: 'Force times perpendicular distance is the right rule. Check the distance Maya supplied.',
      end: 'The sign pulls the right end down. Trace the numerical result back to its lever arm.',
    },
    why: 'The weight acts down. Its lever arm is horizontal, so M = 50 × (2.0 cos 30°) ≈ 86.6 N m clockwise.',
  },
  'moments/bar': {
    kind: 'choice',
    prompt: 'A light bar pivots at its centre. Hang 30 N at 0.50 m on the left and 50 N at 0.20 m on the right. Find the net moment.',
    hints: {
      added: 'Both weights act downwards. Think about whether they turn the bar in the same direction.',
      bigger: 'The stronger pull is closer to the pivot. Compare the products of force and distance.',
      zero: 'The forces act at different distances. Do their moments really match?',
    },
    why: 'The smaller force has the longer arm. It gives 30 × 0.50 = 15 N m anticlockwise. The larger gives 50 × 0.20 = 10 N m clockwise. The left end drops: 5.0 N m anticlockwise.',
  },
  'moments/hook-again': {
    kind: 'build',
    prompt: 'Priya pulls with 40 N at 30° to the handle, 30 cm from the nut. Find her moment using the perpendicular arm.',
    choose: 'Which distance belongs with the full 40 N force?',
    equations: {
      point: 'The hand is 30 cm from the nut, but the force line passes closer. Which distance measures that gap?',
      divide: 'Dividing gives N per metre. A moment has units N m.',
    },
    hints: {
      point: 'The 30 cm radius is the longest side of the triangle. Use the side opposite the 30° angle.',
      cos: 'That length runs along the force line. Look for its separation from the nut.',
      along: 'A component parallel to the handle has no turning effect about the nut.',
    },
    why: 'The perpendicular arm is 0.30 sin 30° = 0.15 m. Priya gets 40 × 0.15 = 6.0 N m. Tom reaches only 20 cm, but his full reach counts and gives 8.0 N m.',
  },
  'moments/transfer': {
    kind: 'sort',
    prompt: 'Start by pushing straight into a door, horizontally. Change one thing at a time. How does the size of the moment about the hinges change?',
    hints: {
      angle: 'A slanted push directs some of your effort along the door. Trace its new force line.',
      edge: 'The door has vertical hinges. Trace your push until it crosses them.',
    },
    why: 'A harder push or a longer perpendicular arm increases the moment. Slanting the same push reduces the arm. Pushing straight towards the hinges makes the arm zero.',
  },
  'moments/pedal': {
    kind: 'build',
    prompt: 'A cyclist pushes down with 300 N. The 0.17 m crank points right, 60° below horizontal. Find the moment about the axle.',
    hints: {
      length: 'The full crank length would count if the force acted at right angles to the crank.',
      sin: 'This is the vertical drop to the pedal. The pedal force runs vertically too. Look across instead.',
      along: 'You need the full vertical force with its horizontal arm. Keep the two methods separate.',
    },
    why: 'Drop a vertical line through the pedal. It passes 0.17 cos 60° = 0.085 m to the right of the axle. The moment is 300 × 0.085 = 25.5 N m clockwise.',
  },
  'moments/wheel': {
    kind: 'spotError',
    prompt: 'On a steering wheel 0.36 m across, Joel pushes up at the far left and down at the far right with 20 N per hand. Which line fails?',
    hints: {
      r: 'The diameter spans both sides of the centre. Each hand acts one radius away.',
      one: 'This gives the correct moment of one hand. Check how Joel combines the turns.',
    },
    why: 'Left up and right down both turn the wheel clockwise. The forces cancel, but the moments add: 2 × 20 × 0.18 = 7.2 N m.',
  },
  'moments/slide': {
    kind: 'choice',
    prompt: 'A force already turns a lever. Which change always keeps the same moment about its fixed pivot, including its direction?',
    hints: {
      angle: 'Changing the angle can move the force line closer to the pivot or even through it.',
      nearer: 'Moving the point along the handle can shorten the perpendicular arm. Which move keeps the force line fixed?',
      other: 'Apply the same downward force on opposite ends of a seesaw. The direction of turn changes.',
    },
    why: 'Sliding a force along its own line leaves the shortest distance to the pivot unchanged. It also leaves the pivot on the same side of the force line, so the turn keeps its direction.',
  },
  'moments/bolt': {
    kind: 'examCard',
    context: 'A mechanic needs 90 N m to loosen a bolt. She pushes with 250 N at 60° to the spanner handle.',
    parts: {
      a: {
        text: 'how far along the handle she must push, measured from the bolt.',
        why: 'The required perpendicular arm is 90 ÷ 250 = 0.360 m. The reach r satisfies r sin 60° = 0.360. So r = 90 ÷ (250 × sin 60°) ≈ 0.416 m.',
        chips: { other: 'The formula uses the angle between the force and the handle. Which angle were you given?' },
      },
      b: {
        text: 'why a push at 60° needs a longer reach than the same push at 90°.',
        why: 'At 90° the full force turns the bolt. At 60° the turning component falls to about 217 N. The required moment stays fixed, so the distance must increase.',
      },
    },
  },

  'balance/sense': {
    kind: 'sort',
    prompt: 'Imagine a level plank with a pivot in the middle. Which way would each force start to turn it?',
    hints: {
      left: 'Picture the left end falling. Which way does that move the right end?',
      right: 'A weight pulls down. Follow the tip of a clock hand as it moves down the right side.',
      upRight: 'Compare lifting the right end with lowering the left. Those cause the same turn.',
      upLeft: 'A clock hand moves upwards on the left side of the dial.',
      box: 'The box presses down on the right, just as a hanging weight there would.',
    },
    why: 'Use the right end as a marker. If it drops, the turn is clockwise. If it rises, the turn is anticlockwise. A force on either side can produce either turn.',
  },
  'balance/seesaw': {
    kind: 'estimate',
    prompt: 'On a light plank Sana (300 N) sits 1.6 m left of the pivot. Place Bruno (400 N) on the right so their moments balance.',
    why: 'Sana supplies 300 × 1.6 = 480 N m. Bruno must supply the same moment clockwise. His distance is 480 ÷ 400 = 1.20 m. Being heavier, he sits closer.',
  },
  'balance/box': {
    kind: 'build',
    prompt: 'Left of a light plank’s pivot sit Sana (300 N) at 1.60 m and a 100 N box at 0.60 m. Where on the right should Bruno (400 N) sit now?',
    choose: 'Which expression balances both left-hand loads against Bruno?',
    equations: {
      weights: 'The box is closer to the pivot than Sana. Each weight needs its own distance.',
      minus: 'Both weights push down on the left. They turn the plank in the same direction.',
    },
    hints: {
      before: 'That balanced the riders alone. The extra load changes the moment Bruno must supply.',
      total: 'The total weight determines the support force. To find the position, compare moments.',
    },
    why: 'The box adds 100 × 0.60 = 60 N m to Sana’s 480 N m. Bruno must give 540 N m, so x = 540 ÷ 400 = 1.35 m. He moves 15 cm farther out.',
  },
  'balance/beam-cg': {
    kind: 'tapFig',
    prompt: 'Zoe stands at the left end of a uniform 3.0 m beam. It balances on one support 1.0 m from her.',
    instruction: 'Tap the point where the beam’s own weight acts.',
    hints: {
      pivot: 'The support sets the point of rotation. The distribution of the beam’s mass sets its centre of gravity.',
      long: 'Look at the full beam, including the metre to the left of the support.',
    },
    why: 'The beam is uniform. Its own weight acts at the midpoint, 1.50 m from the left end. That puts its force line 0.50 m to the right of the support.',
  },
  'balance/beam': {
    kind: 'build',
    prompt: 'A uniform 3.0 m beam weighs 600 N. Zoe stands at its left end. The beam balances on a support 1.0 m from her. Find her weight.',
    hints: {
      fromEnd: 'You found the midpoint from the end. Measure from the support to that midpoint instead.',
      whole: 'The weight acts halfway along the beam. The moment arm starts at the support.',
      longPart: 'Use the weight of the whole beam, acting once at its midpoint.',
    },
    why: 'The beam supplies 600 × (1.50 − 1.00) = 300 N m clockwise. Zoe balances it from 1.00 m away, so her weight must be 300 N.',
  },
  'balance/painter': {
    kind: 'build',
    prompt: 'Trestles support both ends of a uniform 4.0 m plank weighing 200 N. A 600 N painter stands 1.0 m from the left. Find the right support force.',
    hints: {
      far: 'The painter is 3.0 m from the right end. This equation takes moments about the left.',
      sum: 'That total is shared by the two supports. Use each downward force at its own position.',
    },
    why: 'Choose the left end. The painter supplies 600 N m clockwise and the plank adds 200 × 2.0 = 400 N m. The right support must provide 1000 N m over 4.0 m, so R = 250 N.',
  },
  'balance/painter-left': {
    kind: 'choice',
    prompt: 'The painter weighs 600 N and the plank weighs 200 N. The right trestle pushes up with 250 N. What must the left trestle supply for balance?',
    hints: {
      same: 'Together those two forces would lift only 500 N. Compare that with both weights.',
      forgot: 'You supported the painter. The plank needs support too.',
      all: 'That is the full load. The right trestle already carries part of it.',
    },
    why: 'Upward and downward forces balance. The total load is 800 N. The right trestle carries 250 N, leaving 800 − 250 = 550 N for the left.',
  },
  'balance/hook-again': {
    kind: 'choice',
    prompt: 'The 8.0 N broom balanced at the cut. The brush and handle weights act 0.15 m and 0.45 m from it respectively. Which scale reads more?',
    hints: {
      same: 'The two centres of gravity are at different distances from the cut. Equal weights would tip the broom.',
      handle: 'The long handle gets a longer lever arm. Does it need a larger or a smaller weight?',
      flipped: 'Multiply each proposed weight by its arm. Does the short arm produce enough moment?',
    },
    why: 'The handle arm is three times the brush arm. The brush therefore needs three times the handle’s weight. Split 8.0 N in a 3:1 ratio: brush 6.0 N, handle 2.0 N.',
  },
  'balance/barrow': {
    kind: 'build',
    prompt: 'A wheelbarrow’s weight of 400 N acts 0.40 m from its axle. The handles are 1.20 m from the axle. Both distances are horizontal. Find the vertical lift needed for balance.',
    hints: {
      between: 'That measures from the load to the handles. Both arms must start at the axle.',
      wheel: 'The wheel supports part of the load. Its own push acts through the pivot.',
    },
    why: 'Measure both moments about the axle. The handles are three times as far out as the load, so the lift is one third of the weight: 400 × 0.40 ÷ 1.20 ≈ 133 N. The wheel supports the rest.',
  },
  'balance/moment-about': {
    kind: 'sort',
    prompt: 'A uniform 4.0 m plank has a support at each end. A painter stands 1.0 m from the left end. Which forces have a non-zero moment about the left support?',
    hints: {
      left: 'Its line of action goes straight through the chosen point.',
      painter: 'The painter’s vertical force is 1.0 m from the point you chose.',
      plank: 'A uniform plank has its own weight at the middle, away from the support.',
      right: 'The entire width between the supports is a lever arm for this push.',
      through: 'If the force passes through the pivot, the shortest distance to its line is zero.',
    },
    why: 'The painter, the plank and the right support all act away from the pivot. A force passing through the left support has a zero arm. That is why this pivot removes one unknown.',
  },
  'balance/any': {
    kind: 'choice',
    prompt: 'A plank rests in equilibrium on two trestles. Take moments about a point between the forces, away from both supports. What happens?',
    hints: {
      support: 'A support is convenient because its own moment vanishes. Does the plank need that particular pivot to stay at rest?',
      cg: 'The centre of gravity removes the plank’s weight from the moment equation. It is not the only choice.',
      zero: 'Individual forces can still turn the plank about your point. Think about their sum.',
    },
    why: 'Moving the reference point changes the individual arms. The resultant force is zero, so the changes in the moments cancel. The two totals still match.',
  },
  'balance/trestles': {
    kind: 'examCard',
    context: 'A 700 N painter stands 1.0 m from the left end of a uniform 5.0 m plank. The plank weighs 300 N. A trestle supports each end.',
    parts: {
      a: {
        text: 'the upward force from the right trestle.',
        why: 'Take moments about the left end. The downward forces give 700 × 1.0 + 300 × 2.5 = 1450 N m. With a 5.0 m arm, the right push is 1450 ÷ 5.0 = 290 N.',
        chips: { far: 'Measure from the left end, where the other unknown push has zero arm.' },
      },
      b: {
        text: 'the upward force from the left trestle.',
        why: 'Both pushes must support 700 + 300 = 1000 N. The left trestle supplies 1000 − 290 = 710 N. Its larger share fits the painter’s position.',
        chips: { total: 'This is the total load. The equation already includes the two contributions separately.' },
      },
    },
  },
});

function withHints<T extends { id: string }>(rows: T[], changes?: Hints) {
  if (!changes) return rows;
  return rows.map(row => changes[row.id] === undefined ? row : { ...row, hint: changes[row.id] });
}

function updatePart(part: ExamPart, edit?: Part): ExamPart {
  if (!edit) return part;
  const words = { text: edit.text, why: edit.why };
  if (part.kind !== 'build' || !edit.chips) return { ...part, ...words };
  return { ...part, ...words, build: { ...part.build, chips: withHints(part.build.chips, edit.chips) } };
}

export function momentumDisplay<T extends Screen>(lessonId: string, screen: T): T {
  const edit = copy[lessonId + '/' + screen.id];
  if (!edit || edit.kind !== screen.kind) return screen;
  if (edit.kind === 'examCard') {
    if (screen.kind !== 'examCard') return screen;
    return { ...screen, context: edit.context, parts: screen.parts.map(part => updatePart(part, edit.parts[part.id])) };
  }
  const visible = { ...screen };
  if ('prompt' in visible) visible.prompt = edit.prompt;
  if ('why' in visible) visible.why = edit.why;
  switch (visible.kind) {
    case 'tapFig':
      if (edit.instruction) visible.instruction = edit.instruction;
      visible.options = withHints(visible.options, edit.hints);
      break;
    case 'choice': visible.options = withHints(visible.options, edit.hints); break;
    case 'build':
      if (visible.choose && edit.choose) {
        visible.choose = { ...visible.choose, prompt: edit.choose, options: withHints(visible.choose.options, edit.equations) };
      }
      visible.chips = withHints(visible.chips, edit.hints);
      break;
    case 'sort': visible.items = withHints(visible.items, edit.hints); break;
    case 'spotError': visible.lines = withHints(visible.lines, edit.hints); break;
  }
  return visible;
}
