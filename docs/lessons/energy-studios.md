# Energy studios: the route a learner sees

14 December 2026 · WPH11, Unit 1, points 17–22. This update supersedes the
screen order, timing and drawing notes in the four original lesson specs.
The section uses original questions. Allow roughly 13 minutes per lesson,
plus the optional cargo challenge. The [second learning pass](energy-depth-dec14.md) supersedes the first-draft activities below.

## Four experiments, four new problems

Each learner makes an ungraded prediction, changes a measured quantity, checks
the result against a model and works a new numerical problem without answer
chips before the four-question Skill check. Each story now has three hands-on
investigations. A diagram carries the measurements in the last problem; its
screen-reader description gives the same inputs. The learner supplies a value
and a unit. Wrong values distinguish different mistakes; e.g. +150 J and
+60 J need different prompts.

- **Work done (17).** Turn the pull on a sliding suitcase from 0° through 90°
  to 180°. Horizontal displacement stays positive. The force along the floor
  changes sign, while the upward component does no work. Return to the two
  travellers, then compare ramps of the same height. On the final sled the
  rope supplies 50 cos 60° × 6 = 150 J and friction removes 35 × 6 = 210 J.
  The signed net work is **−60 J**. A level path does not imply constant speed.
- **Kinetic and potential energy (18–19).** Tune a 400 kg car to 20 kJ, then
  halve the speed. One grid cell represents ½ × 400 × 2² = 800 J. Changing
  both dimensions explains why only 5 kJ remains. On the 1200 kg road car
  distinguish a stage's energy change from its final energy, then match the
  final energy to a vertical lift. For the new cart keep its initial 900 J
  before adding 1600 J: v = √(2 × 2500 / 200) = **5 m/s**.
- **Where the energy goes (20).** Scrub through a 10 m drop from rest. At
  1.00 s the 1 kg stone has lost 4.905 m of height and gained about 48.1 J
  in motion; the sum remains 98.1 J. Compare throws at different angles,
  then test how slide length affects frictional heating at fixed height.
  In the parcel problem the 2 m drop adds 98.1 J to the initial 10 J.
  The rough strip removes 4 × 3 = 12 J, leaving **96.1 J**.
- **Power and efficiency (21–22).** Lay out the distance ridden in one
  second. At 8 m/s, 16 N of drag costs 128 J every second. In the model
  D = kv² on a level road, doubling speed quadruples drag and doubles the
  distance each second. Then compare a winch's useful output with the supply
  (784.8 W / 1200 W = 65.4%) and repeat for one pump cycle using energies:
  (7500 − 1200 − 300) / 7500 = **80%**. The optional cargo challenge separately
  tests what counts as useful and what happens when two drives run for
  unequal times. It does not award marks.

## Continuity and checks

The section has 81 positions: 19, 20, 20 and 22 respectively, counting each
Skill check divider and the final optional challenge. Revision 1 inserts the
first investigation after the prediction and the independent response before
the divider. `studioRoute` maps each old unversioned index, including its
terminal position, to the same activity. A returning learner already past
an insertion keeps their previous work. No retroactive marks are assigned.

Practice stores an exact fingerprint of each issued screen. Keep the 32 old
practice questions and four exam cards stable. Use `energyDisplay` to project
new wording, diagrams and hints in lessons, review and Practice. The four
new numerical problems have independent keys. The earlier grades, Skill
check weights and exam subpart IDs still refer to the same physics.

Use `npm run check` and `node --test prototypes/wph11/scene.test.mjs`.
`src/content/energy-studios.test.ts` covers migration and bank compatibility,
accepted values, unit handling, misconception-specific cues and evidence.
When checking the UI, include the two 320 px graph selectors, a negative
work entry, the sign change at 90°, both efficiency denominators and a
paused/replayed clip. Reduced motion should show the completed measurement
without requiring a play action.
