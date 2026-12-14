# Authoring a physics lesson

Use this guide with the [WPH11 coverage map](WPH11_AUDIT.md) and [product and design feedback](PRODUCT_CRAFT.md). English is the learner-facing language. The [pilot scenarios](lessons/WPH11_PILOTS.md) are examples of two different approaches.

## Set a learning goal

1. Choose one observable skill and the relevant Pearson specification points. Write an original problem that tests the skill in a new situation. Solve it yourself before drafting the lesson.
2. Identify what the learner needs first. Introduce any unfamiliar concept, graph convention or maths needed for the graded task. An opening prediction can be an observation or a guess.
3. Pick the scene and activity that make the idea visible. A graph investigation, a direct manipulation or a worked example can each carry a lesson. Use as many steps and chapters as that lesson needs.
4. Tie each question to one reason for asking it. Use a choice for a meaningful distinction, an open answer for method selection or calculation, and a sketch for construction. Give the learner enough information to solve it. If only one value has suitable units, decide whether interpreting units is the intended skill.
5. Explain the specific issue behind a mistake. After help, offer a similar problem with different data or a different context. Use the existing misconception ids below when they fit.

## Teaching through the screen

- **Give the experiment a payoff.** Ask the learner to make a prediction, test a limit, or compare two trials when the result could change their mind. The apparatus should answer the question they were asked. Let the learner try again using the observation, then change one meaningful condition. A slider move by itself is not evidence that they understood.
- **Make the explanation visible where it applies.** Put the label or short sentence beside the part of the figure the learner needs, in the same state to which it refers. When connecting motion to a graph, use the same event in both views and help the learner find the correspondence. Reveal new detail when it becomes relevant and keep the instructions and controls easy to find.
- **Model a new method, then reduce the help.** Show a worked example with the reason for the key step. A learner who needs practice can finish a partly worked example before solving a fresh case. A learner who demonstrates the skill can move on. Keep worked solutions and cues that give away the method out of the independent check.
- **Write for the learner's current knowledge.** Give enough data, units and conventions before asking for a result. Introduce a technical term where it first helps explain something and use it consistently. Put the action first in the prompt, such as “Mark where the velocity changes sign.” Keep essential information visible while the learner answers.
- **Use mistakes and later recall to teach.** After a wrong answer, point to the missing distinction and offer a next move, such as “Check the sign on each side of zero.” Offer a new attempt that requires the same reasoning. Use Revise to bring back that reasoning later in a fresh example, with the answer available after the attempt.

See [Checking, retrying and continuing](lessons/answer-feedback-dec14.md) for what the buttons and verdict must preserve before and after a submitted answer.

Teaching references for these choices include the [IES practice guide on worked examples, graphics and spaced retrieval](https://ies.ed.gov/ncee/wwc/PracticeGuide/1) and the [EEF guide on misconceptions, models and feedback in secondary science](https://educationendowmentfoundation.org.uk/education-evidence/guidance-reports/science-ks3-ks4). Test how they carry over to WPH11 in the pilots. See also the [product guidance for visual hierarchy and typography](PRODUCT_CRAFT.md#2-что-должно-считываться-с-первого-взгляда).

## WPH11 and feedback

- Use original conditions, diagrams and solutions. Take format and difficulty from [Pearson](https://qualifications.pearson.com/en/qualifications/edexcel-international-advanced-levels/physics-2018.html). Match command words and marks to what the learner actually does.
- Show quantities and units together. Decide what numerical tolerance or rounding makes sense for the data. Use the shared physics model as the source for numerical answers. A calculator is appropriate where the method matters more than mental arithmetic.
- Keep the solution out of the initial graded view. After Check, connect the result to the exact part of the figure or calculation that explains it. Keep independent, assisted and revealed outcomes distinct. Clearly identify self-marked work.
- Existing lesson IDs and progress keys are part of saved runs. When replacing a sequence, check how the previous revision resumes and what history it keeps. The app uses the third chapter as a classic puzzle anchor when present. New presentations can use other structures, with a matching recap if they need one.
- When reviewing the lesson, solve the transfer problem from the screen as a learner. Check a wrong answer, a hint and a return to the interrupted session. Verify the scene on a compact screen and a physical phone where available.

## Spec for a new lesson

Record the title and skill, prerequisites, worked solution, independent transfer task, and the step sequence. For each interactive step include the initial scene, what the learner does, the expected response and how the scene or feedback changes. Put extra detail into any gesture, calculation or adaptation rule that affects implementation. Save the spec alongside the [other lesson notes](lessons/).

## 12. Misconception bank — Kinematics

Use the bank to design a distractor or a hint when an entry matches the reasoning you want to test. Add a new entry when a recurring error needs its own explanation.

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| K-GRAPH-PICTURE | Graph is a picture of the path | Draws a “hill” for a car going up a hill | Same motion in the scene view, then in the graph view: the shapes differ |
| K-SLOPE-HEIGHT | Confuses slope with height | Reads velocity off the height of an s–t graph | Tangent tool on the s–t view, then the v–t view |
| K-POINT-INTERVAL | Uses a single point instead of an interval | Average velocity from one reading | Two cursors marking the interval |
| K-AREA-SIGN | Area below the axis counted as positive | Displacement too large after reversing | Signed area with running total |
| K-DIST-DISP | Distance = displacement | 800 m path called 800 m displacement | Strobe trail on a round trip |
| K-SPEED-VEL | Speed and velocity interchangeable | Ignores direction/sign | Velocity arrow flipping direction |
| K-SIGN-CONV | Inconsistent sign convention | g taken positive while upwards is positive | Positive-direction arrow on the track; sign check card |
| K-TOP-ZERO-A | Acceleration is zero at the top | “a = 0 when v = 0” | v–t straight line crossing zero; a–t constant |
| K-ACC-DIR | Acceleration points the way of motion | Braking car given positive a | Arrows: v right, a left |
| K-SUVAT-ANY | SUVAT used when acceleration isn’t constant | Applies v = u + at to a curved v–t | Non-uniform v–t with a “constant a?” check |
| K-SUVAT-PICK | Picks an equation containing an unknown that isn’t needed | Uses equation with t when t isn’t given | `build-solution`: a relation with a variable that is neither known nor wanted cannot be solved |
| K-PROJ-HORIZ-A | Horizontal velocity changes in flight | Thinks the ball slows horizontally | Component shadows: x shadow moves evenly |
| K-PROJ-TIME | Horizontal speed changes fall time | “The launched ball lands later” | Dropped vs launched ball, same instant |
| K-PROJ-TOP-V | Velocity is zero at the top of a projectile | v = 0 at max height | Velocity arrow stays horizontal at the top |
| K-SCALAR-VEC | Treats vectors like scalars when adding | 3 + 4 = 7 for perpendicular displacements | Tip-to-tail drag with live resultant |
| K-RELEASE-REST | A released object starts from rest | Takes u = 0 for a package let go from a moving drone | Ghost dropped from rest next to the real flight |
| K-ROOT-PICK | Takes the wrong root of a quadratic | Keeps t < 0, or does not say why one root is rejected | The equation offered two times; the negative one is before the release |
| K-HIDDEN-KNOWN | Misses a value hidden in the words | "Stops", "from rest", "dropped" not read as v = 0 or u = 0 | The list of s, u, v, a, t beside the equations: the hidden one is filled in |
| K-BRAKE-LINEAR | Braking distance grows in step with speed | "Twice as fast, twice as far to stop" | Two cars braking side by side: 9.0 m and 36.0 m; the v–t triangle cut into four |
| K-V-DISTANCE | Speed falls evenly with distance | "A quarter of the way, a quarter of the speed gone" | Marks on the road every second: 20 m, 12 m, 4 m |

Sources: [Beichner (1994), kinematics graphs](https://moodle2.units.it/pluginfile.php/732257/mod_resource/content/1/Testing%20student%20understanding%20kinematics%20graphs.pdf); [Planinic et al. (2012)](https://www.bib.irb.hr/452519).

## 12b. Misconception bank — Forces

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| F-N-EQUALS-W | The floor always pushes with the weight | N = 392 N for a crate pulled by a rope at 30° | The crate's diagram: N + 60.0 N = 392 N, so N = 332 N |
| F-MOTION-FORCE | A moving body needs a forward force | "The force of the pull" still on the crate after Rose lets go; "the force of the throw" on a rising ball | Rose lets go: nothing touches the front, the crate slows (friction only) |
| F-BY-NOT-ON | A force the body exerts is drawn on its own diagram | The crate's push on the floor added to the crate | P drawn on the floor, where it acts |
| F-FRICTION-WHOLE | Friction at steady speed equals the whole pull, or is zero "because it moves" | 120 N or 0 N instead of 104 N | The rope split: only the forward part balances friction |
| F-FBD-MOTION | The diagram shows which way a body moves | Resultant to the left, so "it moves left" | Box on ice: the diagram gives the acceleration only |
| F-SMOOTH-DIR | A smooth surface pushes along the body or at right angles to it | The wall pushes along or across the ladder | Ladder on a smooth wall: the push is at right angles to the wall |
| F-APPLIED-NOT-RESULTANT | The applied force goes into F = ma | a = 150 / 40 = 3.75 m s⁻² with 100 N of friction | The crate's diagram lists ΣF = 50 N; a = 1.25 m s⁻² |
| F-PUSH-LINEAR | Twice the push, twice the acceleration, even with friction | 2.50 m s⁻² for the 300 N pull | ΣF goes 50 N → 200 N, a ×4 (the explore slider) |
| F-MASS-WEIGHT | Divides by the weight, or thinks the mass shrinks on the Moon | 0.127 m s⁻²; 7.57 m s⁻² on the Moon | Same 40 kg on the Moon: same a for the same ΣF |
| F-STRING-WEIGHT | The string pulls with the whole hanging weight while it accelerates | T = 1.96 N instead of 1.57 N | Forces on the hanging mass: T shorter than W, or it could not speed up |
| F-PART-MASS | The force accelerates only part of a joined system | 2.45 m s⁻² (trolley only); the tow bar takes the whole drive | The lab: the weight moves 1.00 kg in all |
| F-WEIGHT-FORGOT | Leaves the weight out of a vertical ΣF | Rocket at lift-off: a = thrust / m | ΣF = thrust − mg |
| F-SAME-FALL | Everything falls at the same rate, air or not | Four stacked cake cases "also fall at 1.20 m s⁻¹" | Two lanes in still air: the stack's air streams by faster, 2.40 m s⁻¹ |
| F-DRAG-LINEAR | Drag grows in step with speed | Four times the weight → four times the terminal velocity | Drag ∝ v²: 2² = 4 |
| F-START-SLOW | At the start of a fall a < g, or a = 0 "because v = 0" | The skydiver's first instant | v = 0, no drag yet: only W, a = g |
| F-TERMINAL-NO-FORCE | At terminal velocity no forces act, or drag beats the weight | "Nothing acts at a steady 50 m s⁻¹" | W and D drawn equal |
| F-CHUTE-UP | The parachute lifts her, or the resultant points down because she moves down | Slowing from 50 to 6.0 m s⁻¹ | v–t falls while she still falls: a and ΣF point up |

## 12c. Misconception bank — Momentum and moments

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| P-SCALAR | Momentum treated as a scalar, signs dropped | A bounce from +1.20 to −0.80 gives "Δp = 0.40" | The momentum line: the Δp arrow runs from +1.20 through 0 to −0.80 |
| P-STOP-MOST | Stopping dead is the biggest change in momentum | "B changed most: it lost all its momentum" | Explore: the bounce speed slider, Δp from −1.20 (stop) to −2.40 (full bounce) |
| P-SPEED-ONLY | The faster body has more momentum | A cricket ball at 35 m s⁻¹ "beats" a bowling ball at 1.2 m s⁻¹ | Momentum arrows to one scale: 5.60 against 6.00 |
| P-TOTAL-SIZES | A total momentum adds sizes, whatever the directions | Two trolleys heading at each other: 2.40 kg m s⁻¹ | Equal and opposite momentum arrows; Σp = 0 |
| P-UNIT | Momentum in N, or worked out as m ÷ v | 1.20 N; 0.533 kg m s⁻¹ | The unit card: kg m s⁻¹ |
| P-WINNER | After a head-on crash the joined pair goes the way of the faster (or the heavier) body | "A is faster, so they move right" | The momentum line: A's +1.20 and C's −1.20 cancel; the stuck pair stops dead |
| P-SPEED-KEPT | Speed, not momentum, is shared out: the pair keeps the first speed, or the speeds are averaged | 0.25 m s⁻¹ (speeds averaged); C "takes" A's 1.5 m s⁻¹ | Explore: B's mass slider, the speed after changes, Σp stays put |
| P-ONE-MASS | The total momentum is divided by one body's mass, not by the mass that moves after | 1.50 m s⁻¹ for two stuck trolleys; 0.146 vs 0.150 for the astronaut | The stuck pair labelled with one velocity over both trolleys |
| P-SAME-SPEED-APART | Bodies pushed apart from rest move off at the same speed | C at 0.90 m s⁻¹ like A | The momentum line after the spring: equal and opposite arrows, and the lighter trolley moves off faster |
| P-ALWAYS | A single body's momentum is "always conserved", even with an outside force on it | A trolley slowing on a ramp "keeps its momentum" | The external-force card; a falling ball gains momentum from its weight |
| M-POINT | The distance to the point where the force acts, not the perpendicular distance to its line of action | Mia's angled pull at the end of a 0.30 m spanner: 12.0 N m; the sign on a 2.0 m pole: 100 N m | The line of action, dashed, and the perpendicular from the pivot with a right-angle mark: x = 15 cm |
| M-TRIG | The wrong side of the triangle: cos for sin, or the height for the horizontal | 10.4 N m for Mia; 50.0 N m for the sign | Explore: the angle slider, x = 0.30 sin θ from 0 to 30 cm |
| M-THROUGH | A force along the lever "pulls hardest"; a force through the pivot has a moment | "At 0° all 40 N works on the spanner" | Explore at 0°: the line of action runs through the nut, "x = 0" |
| M-UNIT | Distance left in cm, force ÷ distance, or the unit N (or J) | 800 N m, 200 N m, 8.0 N for Leo | The moment card: force × distance in metres, unit N m |
| M-BIG-FORCE | The bigger force always has the bigger moment | The bar turns towards the 50 N load | The bar after Check: 15.0 N m against 10.0 N m |
| M-SENSE | Moments added whatever their sense | 25.0 N m for the bar | Two turning arcs, opposite ways, and "resultant 5.0 N m anticlockwise" |
| M-CANCEL | Equal and opposite forces cannot turn a body | Two hands on a steering wheel: "zero" | Skill check "wheel": the forces cancel, the moments add |
| B-EQUAL-WEIGHT | A body that balances has equal weights either side of the support | The broom cut at its balance point: "4.0 N each" | The pieces' weights at their centres of gravity, 0.15 m and 0.45 m from the cut: 6.0 N and 2.0 N |
| B-INVERSE | The ratio turned upside down: the heavier person sits further out | Ben "at 2.1 m"; Zoe "1200 N" | Explore: Ben's distance slider, the plank tips his way past 1.2 m |
| B-SAME-SIDE | A second load on the same side is forgotten, or its moment subtracted | Ben at 1.20 m or 1.05 m with Ana's box down | The two anticlockwise moments added in the totals: 540 N m |
| B-SELF-WEIGHT | The beam's own weight is ignored, put at the support, or at the middle of the longer part | The right trestle 150 N, the left 350 N | Tap the centre of gravity: the beam's weight from its middle, with the mark |
| B-END | Distances measured from the end of the beam, not from the pivot | Zoe 900 N (1.5 m from the end) | Dimensions drawn from the pivot |
| B-SHARED | Two supports share a load equally wherever it stands | Each trestle 400 N | The pushes as arrows: 550 N and 250 N |
| B-ONE-POINT | Moments balance only about the real pivot | "Moments about a point where no force acts: nothing useful" | Skill check "any": the resultant moment is zero about every point |

## 12d. Misconception bank — Energy

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| W-EFFORT | Holding or carrying a load is work, because it is tiring | Nadia carrying her suitcase 30 m: 4410 J | The platform: her force straight up, a right-angle mark against the motion, ΔW = 0 J |
| W-RESULTANT | At a steady speed (no resultant force) no work is done | The mover's push: 0 J | The mover: her push and the friction balance, and her push still moves the box 6.0 m: 900 J |
| W-WHOLE | The whole force is used, not its part along the motion | Omar 1200 J; the mower 1500 J | Explore: the handle's angle, the forward part shrinks, ΔW = 40 × 30 × cos θ |
| W-TRIG | sin for cos | The mower 964 J; the ramp push 360 N (mg cos θ) | The split force: the part along the motion is next to the angle |
| W-WEIGHT | The weight times any distance: sideways, or along a slope | The mover 2350 J; the stairs 2590 J or 3240 J | Gravity acts straight down: only the height counts |
| W-RAMP | A longer ramp, with its smaller push, needs less work | "the 4.0 m ramp is easier: less work" | Explore: the ramp's length, push × length stays 471 J, the same as the lift |
| W-UNIT | Force ÷ distance, or the mass for the weight | The mover 25.0 J; the stairs 198 J | ΔW = FΔs in newtons and metres: joules |
| W-STORED | Work done against friction is stored in the body | "60 J stored in the box" | The energy card: work done is energy transferred, here by heating the box and the floor |
| E-LINEAR | Kinetic energy grows in step with speed: every 10 m s⁻¹ costs the same | The car: "60.0 kJ, then 60.0 kJ" | Explore: the energy square of side v; doubling the side makes four squares |
| E-FINAL | The energy for a stage is the kinetic energy at its end, not the change | The car's second stage: 240 kJ | The square at 20 m s⁻¹: the 60.0 kJ square inside, the 180 kJ band around it |
| E-HALF | The ½ forgotten in ½mv², or put into mgΔh | The car at 10 m s⁻¹: 120 kJ; the car park 53.0 kJ | Where ½mv² comes from: FΔs with v² = 2aΔs |
| E-MOMENTUM | mv used for the kinetic energy; equal energies give speeds in the inverse ratio of the masses | 12.0 kJ for the car; trolley B at 0.960 m s⁻¹ | Ek = ½mv²: the speed is squared, the mass is not |
| E-ROOT | The square root forgotten when finding a speed from Ek | The tennis ball at 2410 m s⁻¹ | v = √(2Ek ÷ m) |
| E-MASS-HEIGHT | A heavier body at the same speed needs a different height to hold the same energy | The van "10.2 m" or "40.8 m" | mgh = ½mv²: m on both sides, h = v² ÷ 2g = 20.4 m for any mass |
| C-DIRECTION | The direction of a throw changes the landing speed: down is fastest, up "uses up" energy | The cliff: "C fastest, A slowest" | The three stones at the sea: three equal arrows, A's and C's the same; Ek = ½mv² has no direction |
| C-ADD-SPEED | Speeds added instead of energies | The cliff: 12 + 19.8 = 31.8 m s⁻¹ | ½mv² = ½mu² + mgΔh: energies add, so v² = u² + 2gΔh |
| C-START | The starting kinetic energy left out | The cliff 19.8 m s⁻¹; the cyclist 2.66 kJ | The energy column of stone A starts with Ek on top of Ep |
| C-TOTAL | The total energy changes during a flight: biggest at the top, or falling as the body slows | The explore question on stone A | Explore: the column's top stays on the 107 J line all the way |
| C-LOST | The energy taken by friction is Ek, Ep or their sum, not their difference | The slide: 200 J, 613 J or 813 J | The two bars: Ep lost on top, Ek and heating below, the same length |
| C-HEIGHT-DIST | Work against friction divided by the height, not the distance moved along the slide | The slide: 165 N | Friction acts along the chute; the length is drawn along it |
| C-PATH | With friction the path still does not matter | "The same speed: only the height counts" on a longer slide | Explore: the slide's length; the heating part grows, Ek shrinks |
| P-NOT-RATE | The work or energy given as the power, not divided by the time, or multiplied by it | The winch 9.42 kW or 113 kW; the stairs 2.74 kW | Power is energy per second: the winch's 9420 J spread over 12 s |
| P-STEADY | At a steady speed there is no resultant force, so no work and no power is needed | Kira: 0 J each second; "the same 54.0 W at 12 m s⁻¹"; the car's resistance 0 N | The ride: D and F balance, yet the posts go by: her push moves 6.0 m every second |
| P-ONE-FACTOR | When the speed doubles only one factor of P = Dv is changed | Kira at 12 m s⁻¹: 108 W (speed only) or 216 W (force only) | Explore: the speed slider, D grows as v²; the posts come twice as fast |
| P-F-V | Force and speed divided or multiplied the wrong way | 1.50 J each second; the car 750 kN; the e-bike 1.92 kN | P = Fv: the work done in one second, force × distance per second |
| EFF-UPSIDE | Efficiency upside down: input ÷ useful output, more than 100 % | The winch 153 % | The power flow: the useful band is narrower than the input band |
| EFF-WASTED | The wasted share given as the efficiency | The winch 34.6 % | The power flow: heating bends away, useful goes on to the load |
| EFF-DIRECTION | Multiplying by the efficiency where the input is wanted, or dividing where the output is | The motor 589 J; the e-bike 37.5 N or 46.9 N | Input is always the biggest number: useful = efficiency × input |

## 12e. Misconception bank — Fluids

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| D-UPSIDE | ρ = m ÷ V turned the wrong way round | The steel block 6080 m³ (m × ρ) or 1.00 × 10⁴ m³ (ρ ÷ m); the classroom's air 120 kg or 0.00833 kg | The displacement can: 0.78 kg of steel pushes out only 100 cm³ |
| D-UNITS | g cm⁻³ mixed with kg and m³, or 1 kg m⁻³ for water | The block 0.100 m³; the boat 0.780 m³ | The density card: 1 g cm⁻³ = 1000 kg m⁻³, 1 cm³ = 10⁻⁶ m³ |
| U-BODY | The body's own weight or density used for the upthrust | The block 7.65 N; the balloon 0.0212 N (helium) | The overflow in the cylinder: the upthrust is the weight of that water |
| U-MASS | The mass of the fluid displaced given as the upthrust | The block 0.100 N; the balloon 0.0144 N | 100 cm³ of water is 0.100 kg, weighing 0.981 N |
| U-DEPTH | A body fully under the surface gets more upthrust the deeper it goes | "the reading keeps falling" | Explore: the depth slider; once the block is under, no more water comes out and the reading stays 6.67 N |
| F-VOLUME | A floating body (or its load) displaces its own volume, not its own weight of fluid | The block on board: 100 cm³; the level "rises 0.20 cm" | The boat sits lower by 780 cm³: it must hold up 0.78 kg more |
| F-SAME | The same things are in the tank, so the level stays the same | The puzzle: "it stays the same" | The drop played by the model: the boat rises, the level falls 1.36 cm |
| F-FULL | Upthrust = weight means a floating body is fully under the surface | The ice 1.00 × 10⁻³ m³ | The boat: most of it stands above the water once the block is off |
| W-READING | The reading in water used as the body's weight | The stone 1500 kg m⁻³ | The newtonmeter: 7.65 N in air, 6.67 N in water; the difference is the upthrust |
| V-SIZE-LINEAR | Twice as wide, twice as fast (or twice as heavy) | The big ball 2.02 cm s⁻¹; "twice as heavy" | The two balls magnified: volume ∝ r³, 8 times the weight |
| V-DRAG-SIZE | The drag at a given speed does not depend on the size of the ball | The big ball 8.09 cm s⁻¹ | F = 6πηrv: twice the r, twice the drag at the same speed, so 4 times the speed is enough |
| V-NO-UPTHRUST | The upthrust left out of the balance at terminal velocity | η 1.68 Pa s; the glass bead 0.324 cm s⁻¹; castor oil 1.13 Pa s | The magnified ball: U and F stacked, together as long as W |
| V-DIAMETER | The diameter put in for r | η 0.705 Pa s; castor oil 3.95 Pa s | The Stokes' law card: r is the radius |
| V-UNITS | cm s⁻¹ or mm left unconverted | η 0.0141 Pa s | v = 0.100 m ÷ 9.89 s |
| V-ANY | Stokes' law used for any body at any speed | A 2.0 cm ball in water | The flow figure: in water the ball leaves eddies behind it |
| V-FIXED | Viscosity is fixed for a liquid, or warming makes it thicker | "No change at 30 °C" | Explore: the temperature slider, η 3.90 → 0.284 Pa s, the ball speeds up |
| V-DRAG-UP | Drag always acts upwards | The rising bubble: W = U + F | The drag acts against the motion: down on a rising bubble |

## 12f. Misconception bank — Materials

| Id | Misconception | How it shows up | Scene that breaks it |
| --- | --- | --- | --- |
| H-LENGTH | The length used for Δx instead of the extension | k 18.8 N m⁻¹ (3.0 ÷ 0.160); the launcher 20.0 N; two readings 22.2 N m⁻¹ | The ruler: the dashed line where the end was with no load, Δx from there |
| H-CM | Δx left in cm, so k comes out 100 times too small (or F too big) | k 0.500 N m⁻¹; the launcher 1200 N | The law card: k in N m⁻¹, Δx in metres |
| H-UPSIDE | k = Δx ÷ F | k 0.0200 N m⁻¹ | The graph: k is the gradient, force per metre |
| H-ONE-LOAD | One load ÷ the change in length, instead of ΔF ÷ ΔL | Two readings 66.7 N m⁻¹ | ΔF = kΔx: both changes |
| H-MATERIAL | Stiffness belongs to the material: the same steel, the same k | The half "50 N m⁻¹"; P and Q "equally stiff" | The paint mark: each half carries 3.0 N and stretches 3.0 cm |
| H-SHARE | The load is shared along a hanging spring, each half carries half | The pull 1.5 N; the half stretches 1.5 cm | The bottom half and the weight at rest: T = W = 3.0 N |
| H-SOFTER | A shorter spring is less stiff (or stretches more) | The half 25.0 N m⁻¹ or 12.0 cm; line D | Line B: twice as steep as C |
| Y-RADIUS | The diameter put in for the radius in A = πr² | Stress in A 7.64 × 10⁷ Pa; the lab wire 5.09 × 10¹⁰ Pa | The cross-section to scale: d across, r = d ÷ 2 |
| Y-PI | The π forgotten in the area | Stress 9.60 × 10⁸ Pa | A = πd² ÷ 4 under the cross-sections |
| Y-MM | mm² (or MPa) left unconverted | 306 Pa; the lab 2.04 × 10⁵ Pa; 3.57 μm; E 2.10 × 10⁵ Pa | 1 mm² = 10⁻⁶ m², 1 MPa = 10⁶ Pa |
| Y-STRAIN-DX | Strain is the extension, or mixes mm with m, or is turned upside down | 2.18 × 10⁻³; 1.46; 687 | The strain card: ε = Δx ÷ L, every metre stretches 1.46 mm |
| Y-INVERT | E turned upside down or multiplied | 4.76 × 10⁻¹² Pa; 4.45 × 10⁵ Pa; the rod 1.43 × 10⁻¹¹ Pa | The stress–strain graph: E is the gradient, stress per strain |
| Y-WIDTH | Width and length cancel, or only one of them counts | B "the same" (2.18 mm); B 4.37 mm (length only); 0.55 mm | The cross-sections to scale: twice as wide, 4 times the area |
| Y-MATERIAL-K | The stiffness k belongs to the material, or E changes with the size | The cut wire: "the extension and k stay the same"; explore "k" | The stress–strain graph gradient is E; k = EA ÷ L changes with the wire |
| Y-LONG-THIN | A long thin wire has a smaller E, or needs no strain measurement | The lab question | The rig: Δx = FL ÷ (AE), a long thin wire stretches more per newton |
| Y-NO-LENGTH | The length left out of FL ÷ (AE), or of E = kL ÷ A, or divided | The lab 1.27 × 10¹¹ Pa; the rod 2.38 mm or 1.59 mm | The force–extension plot: k = EA ÷ L |
| Y-D-SQUARED | A diameter error counts once, not twice, in E | 2 % too small instead of 4 % | A ∝ d² |
| Y-UNIT | E in N m⁻¹ (or N) | The rod 7.00 × 10¹⁰ N m⁻¹ | σ = F ÷ A in N m⁻² = Pa; strain has no unit |
| G-RETURN | Past the elastic limit the wire still springs back to its original length | The puzzle: "none left"; the explore | The unloading line ends on the axis at the permanent strain, not at 0 |
| G-RETRACE | The wire comes back along the same curve | The explore: "back along the same curve" | The dashed unloading line, parallel to the straight part, slope E |
| G-WHOLE | All the strain stays, or the springy part is the permanent part | 5.0 × 10⁻³ or 2.0 × 10⁻³ left; 7.50 mm or 3.00 mm longer; the Skill check 8.0 mm or 5.0 mm | The brackets under the axis: σ ÷ E springs back, the rest stays |
| G-LP-EL | The limit of proportionality and the elastic limit are the same point, or the yield point is the elastic limit | Tap P or Y for the elastic limit | P: the line stops being straight; E: the last point it springs back from; Y: the wire gives |
| G-UTS-BREAK | The ultimate tensile stress is the breaking point, or the stress where it yields | Tap B or Y for the greatest stress | The stress peaks at U and falls before B |
| G-BRITTLE-WEAK | Brittle means weak, or "breaks soon after the elastic limit" is ductile | The Skill check ductile question; curve C tapped as brittle | Curve B: straight almost to the break, no plastic region |
| G-FORCE-STRESS | The breaking force is the same for a thicker wire of the same material | P 170 N, Q "170 N" | The same breaking stress, 4 times the area: 680 N |
| G-MM-SLIP | d for r, no π, or mm² unconverted in the largest load | 684 N; 218 N; 1.71 × 10⁸ N | A = πd² ÷ 4, in m² |
| S-LINEAR | Stored energy grows in step with the extension | The launcher at 6.0 cm: "twice as much", 0.36 J; the second 2.0 cm "the same" | The explore: the triangle twice as wide and twice as tall |
| S-NO-HALF | The full force times the extension, as if the force were F all the way | 0.36 J; 1.4 J; the wire 0.13 J | The force grows from 0: the area is a triangle, ½FΔx |
| S-CM | Δx left in cm or mm | 18 J; 900 J; the wire 66 J | The energy card: Δx in metres |
| S-NO-SQUARE | ½kΔx with the extension not squared | The 50 N m⁻¹ spring 1.5 J | ½kΔx² = ½FΔx with F = kΔx |
| S-FINAL | The energy added by a stretch is the energy at its end, or the same for every centimetre | The second 2.0 cm "4 times" or "the same" | Energy ∝ Δx²: 4 − 1 = 3 |
| S-STIFF-MORE | The stiffer spring always stores more | Same 12 N on A and B: "B" | Two triangles: B half as wide, A stores 0.18 J against 0.090 J |
| S-TRIANGLE-ANY | ½FΔx used for a curved graph, or the gradient taken for the energy | The rubber band | The shaded area under the curve on squared paper |

## 12g. Shared mistakes, and tagging the wrong answers

These slips turn up in many topics, so they have one id everywhere (that is how the memory model sees a pattern across lessons). Sign slips use K-SIGN-CONV and mass-for-weight uses F-MASS-WEIGHT in every topic, for the same reason.

| Id | Misconception | How it shows up |
| --- | --- | --- |
| X-TRIG | sin for cos, or the angle taken from the wrong line | A component, a moment arm, work at an angle |
| X-RADIUS | Diameter for radius, or the other way round | A = πr², Stokes’ law, a lap's diameter |
| X-UNITS | A prefix or unit left unconverted | cm or mm as m, grams as kg, MPa as Pa |
| X-HALF | The ½ forgotten | ½mv², ½FΔx |
| X-ROOT | A square or a square root missed | v² given as v |
| F-PAIR | A third-law pair mixed up with two balanced forces | The floor's push and your weight "are a pair" |

**Every new lesson:** add a line per question to `src/content/mistakes.ts` for the wrong answers that plainly show a mistake from these banks, and a name in `MISTAKE_NAMES` (`src/practice/memory.ts`) for any new id. `memory.test.ts` checks every line.
