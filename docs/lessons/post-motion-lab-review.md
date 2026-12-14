# Inside the lab: WPH11 after Motion

This is a release check for the lessons after Motion. The reference build is `4a42c26`. A cover, a new colour or a different title would not pass this review. The evidence below starts **inside** a lesson.

## What changes on a phone

The apparatus is the main illustration. A learner changes one physical quantity and sees what moves and what stays fixed. The same apparatus appears again when they have to reason without the slider. Short clips settle; one stationary control pauses, resumes and replays them. A reduced-motion learner gets the evidence without having to catch a moving frame. Graph tabs preview the actual traces at a shared scale. They never colour an option as correct before Check.

Two kinds of work have different consequences:

- **Transfer:** a new written answer, with a value and unit, before the existing Skill check. It has its own Practice key. No past mark is reassigned to it.
- **Trial:** a new, interactive task within a reading. The pupil can retry and see the reasoning. Momentum has a second set of numbers at each station. Fluids uses separate observations and predictions. These do not change scores.

### What to look for in each lesson

The first column gives the lesson and [WPH11 specification points](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Physics/2018/Specification%20and%20Sample%20Assessment/9781446957783_IAL_Physics_Iss3.pdf#page=20) (Issue 3, printed pp. 16–18). The second gives an observed **screen ID → next screen ID**, after answering. The final column is the size of the live diagram in CSS pixels, rounded, on 320 × 568 dark and 390 × 844 light web screens, respectively. It excludes the slider, question and footer.

| Lesson · spec | Action and explanation | Independent calculation or decision | SVG at 320 / 390 |
|---|---|---|---|
| free-body · 8 | `steeper → sign-cables`: raise the rope. A vertical component reduces the support force while weight stays fixed. Isolate the sign next. | Transfer: each cable supplies 42 N upwards. Its rise is 0.60 of its length, so tension is **70 N**. | 300×203 / 370×250 |
| f-ma · 9, 10 | `pull → mars-lift`: compare equal-time marks around the 100 N friction threshold. A moving crate with zero resultant keeps going. The new pulley readings distinguish the coupled system from one object. | Transfer: use the rock to find local g, then lift the whole box. 22.5/5 − 11.1/3 = **0.80 m/s²**. | 300×203 / 370×250 |
| normal-reaction · 8–10, 12 | `slider → what-scales-read`: vary lift acceleration. The scale responds to the floor’s push. The rider can be moving down and accelerating up. | Transfer `lift-log`: acceleration = 565.5/50 − 9.81 = 1.5 m/s². Stopping from 3.0 m/s takes **2 s**. | 300×238 / 370×294 |
| terminal-velocity · 9 | `speeding → why-steady`: move the time cursor. The gap between force arrows closes as the speed trace flattens. Opening the canopy changes the drag law’s constant. | Transfer `drag-load`: balance weight with quadratic drag in both falls. 8√(9/4) = **12 m/s**. | 300×203 / 370×250 |
| momentum · 13 | `bounce → hook-again`: the wall reverses the cart. The before and after points on one signed axis show why reversing can change momentum more than stopping. | Trial `change`: tune final velocity to the stated change. The two setups need **−1.0, −0.5 m/s**. | 300×203 / 370×250 |
| collisions · 14 | `heavier → method`: increase the second mass and compare pair speed with total momentum. The two gate readings then test whether the system received an external push. | Trial `method`: after minus before is **−0.30, +0.40 kg m s⁻¹**. A shared speed alone does not prove conservation. | 300×203 / 370×250 |
| moments · 15 | `angle → pole-x`: rotate the force towards the handle. The contact point stays put, but the perpendicular distance vanishes. | Trial `sense`: include the existing anticlockwise turn before dividing by the right arm. **22 N, 8 N**. | 300×203 / 370×250 |
| balance · 16 | `seesaw → box`: move Bruno while looking at both lever arms. The subsequent bridge problem needs vertical equilibrium as well as zero total moment. | Trial `two-rules`: reserve half the plank’s weight at the right support. Safe limit at either end; crate centres: **3.0 m, 1.5 m** from the left. | 300×152 / 370×187 |
| work · 17 | `turn-pull → mover`: swing the pull through 90°. The component along the floor changes sign even though the suitcase continues right. | Transfer `return-tug`: sum the work by rope and friction. (50 cos 60° − 35) × 6 = **−60 J**. | 300×203 / 370×250 |
| ke-gpe · 18, 19 | `test-track → ke10`: change the car’s speed and compare the area of its energy square. Halving speed leaves a quarter of the kinetic energy. | Transfer `motor-boost`: include the initial 3 m/s. √(3² + 2 × 1600/200) = **5 m/s**. | 300×203 / 370×250 |
| conservation · 20 | `drop-bench → drop`: stop the stone mid-fall. One store rises as the other falls. A rough strip later transfers energy out of the mechanical stores. | Transfer `buffer-strip`: ½ × 5 × 2² + 5 × 9.81 × 2 − 4 × 3 = **96.1 J**. | 300×203 / 370×250 |
| power · 21, 22 | `gate-pair → per-second`: move the road marker by changing steady speed. Work per second links force and speed; comparing transfers over one interval links energy and power efficiency. | Transfer `pump-audit`: both losses matter. (7500 − 1200 − 300)/7500 = **80%**. | 300×203 / 370×250 |
| density-upthrust · 23, 24 | `deeper → floating`: lower the suspended block into an overflow can. Once submerged, additional depth displaces no more liquid. Contrast this with a floating box taking cargo. | Trials `density`, `upthrust`, `floating`: 32 g in 40 cm³ is **800 kg/m³**; 2 cm of block spills **40 cm³**; 180 g on a 240 cm³ box means **¾ submerged** in water. | 300×203 / 370×250 |
| viscosity · 25, 26 | `warm → check-intro`: change the temperature and read the five-second mark. Earlier trials use relative motion, a non-crossing flow field and slow, small spheres. Inspect competing traces at 1, 3 and 6 ms. | Trials `viscosity`, `flow`, `stokes`: a faster downward current exerts drag **down** on the bead. **B** gives two directions at one point. Use a radius of 0.8 mm for **67.9 μN**. | 300×203 / 370×250 |
| hooke · 27 | `zero-mark → stiffness`: load the spring against its unloaded mark. Read the change rather than the whole ruler length, then use compression instead of extension. | Transfer `bumper-test`: 9 N more for 15 mm. A further 10 mm needs 6 N more, or **21 N** in total. | 300×203 / 370×250 |
| young · 28, 31 | `press → young`: double area at a fixed 150 N. Stress halves. Go from a sample’s stiffness to the modulus of its material using measured diameter. | Transfer `micrometer`: mean diameter 0.50 mm. 19 600 N/m × 2.00 m divided by π(0.00025 m)² gives **200 GPa** to the nearest GPa. | 300×203 / 370×250 |
| material-graphs · 29, 30 | `unload-samples → elastic-sort`: load fresh strips separately, then compare what remains after release. Distinguish the maximum load from the load at fracture. | Transfer `failure-stress`: divide **150 N** at fracture by the original 0.60 mm², giving **250 MPa**. The peak is 210 N. | 300×203 / 370×250 |
| strain-energy · 32 | `mean-push → energy`: compress the spring. The rising line shows why the final force is twice the mean here. A curved graph requires a different area estimate. | Transfer `strip-estimate`: sum the three trapezia, 0.02 × (1.5 + 4 + 5.5) = **0.220 J**. | 300×203 / 370×250 |

## Progress, Practice and evidence

The change keeps existing answer IDs, choice meanings, marks and order of earlier questions. In Forces, Energy and Materials, each lesson has an explicit mapping from a v2 save with no revision to revision 1. This covers the old story, Skill check intro, every question and completion index. Momentum and Fluids retain their existing indices. A learner whose old save lands after a transfer must not receive a fictitious reveal, mistake or Memory lapse for it. A new attempt at that transfer is counted normally. The score for the original Skill check stays comparable.

The question data used to recognise a saved Practice tab is deliberately stable. `learnerScreen` selects the new question, explanation and diagram before the daily Practice ID is added. Reusing the same visible object across renders keeps an ordinary redraw from restarting a lab. The reader, review and Practice use the same projection. An identity check on Motion guards against accidentally rewording it.

### How to reproduce

Run from the candidate checkout. Use a matching local Expo web export served at `$ORIGIN`, a checkout of `4a42c26` at `$BASE`, and Playwright Chromium. Set `PLAYWRIGHT_MODULE` or `PLAYWRIGHT_CHROMIUM` if installed outside the project. Set `QA_SHOTS` to an external directory to keep the screenshots; no build output is needed in the repository.

```sh
npm run check
node --test prototypes/wph11/scene.test.mjs
node scripts/qa/grade-contract.mjs "$BASE" .
node scripts/qa/lesson-bank-compat.mjs "$BASE" .
node scripts/qa/lab-manipulation.mjs "$ORIGIN"
node scripts/qa/lab-graph-controls.mjs "$ORIGIN"
node scripts/qa/lab-replay.mjs "$ORIGIN"
```

- **Saved work:** `src/session/unversioned-resume.test.ts` replays every original index plus 18 finished states through the device reader, including earlier outcomes and part marks. The separate bank comparison round-trips 197 existing standalone questions and 39 parts across 19 exam cards. It rejects a changed fingerprint, lost step or blocked tab. The twelve additional keys are the transfers above.
- **Manipulation:** restore one story checkpoint per lesson, change the slider with Home or End, compare the non-text SVG geometry, and confirm the next screen. For an Explore step, also try a wrong choice, correct it and continue. The balance estimate instead checks the submitted position. The 36 captures cover reduced-motion desktop Chromium using phone viewport sizes; the scripted endpoint is a stress case, not necessarily the setting the prompt asks for.
- **Graph controls:** inspect each of the 11 post-Motion graph pickers at both widths, change options and check the feedback. Check the viscosity cursor separately from the answer selection.
- **Playback:** exercise 20 scene families with normal motion at 390 and reduced motion at 320. Where a demonstration is intentionally revealed after an answer, the fixture restores a checked response. Check for a moving pause frame, a jump after the endpoint, a shifted replay target or a change to the pupil’s progress.

These are browser checks, not a physical-device performance measurement. One separate navigation edge case remains: after a hard reload and Leave, the Energy map can focus its first lesson. Selecting the lesson again restores its saved step and answers.
