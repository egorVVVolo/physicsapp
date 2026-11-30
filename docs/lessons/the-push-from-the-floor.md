# The push from the floor (`normal-reaction`)

The reference lesson of the project: the scales in a lift say 60.0 kg at home and 69.2 kg when the lift starts up (N = m(g + a), the scales show N ÷ g). WPH11 points 8, 9, 10, 12 (and 3 in the Skill check). Its content is in `src/content/normal-reaction.ts` and its test next to it; the rules it follows are in `docs/LESSON_FRAMEWORK.md`.

## v3 changes (24 Nov)

Task D5. The puzzle and its recap are unchanged. 15 screens + 4 Skill check; chapters *The puzzle* → *Weight and the push* → *Back to the lift*; cast: Imran.

| Was | Now |
|---|---|
| text "the scales push back up: N" | folded into the prompt of `at-rest` (the lesson had three text screens in a row) |
| choice "steady speed" | removed (the slider and the slowing-lift tap carry it) |
| choice "N for the 80 kg friend" | **build** `N = m × (g + a)`; the sign of a is a chip (`+1.2` right, `−1.2` wrong), 881 N |
| — | **estimate** `reading`: the number the scales show as the lift starts up (69.2 kg, tolerance 1.5 kg; scale 40–90 so the slider does not start near the answer) |
| choice "what number do the scales show now" | choice **by idea**: why the scales show more (the floor pushes harder, not more mass or stronger gravity) |
| tapFig "third-law partner of N" | **sort** `pair-sort`: third-law pair / balanced forces (five pairs) |

Skill check: **build** (the person going down and slowing, `+2.0 m s⁻²`, 886 N), **sort** (forces on the person / on the scales), **choice** (free fall: 0 N, kept), **exam card** on a passenger in a lift starting down at 1.0 m s⁻²: (a) State the direction of the resultant force [1] (down), (b) Calculate the normal reaction [2] (485 N). The trip graph and the book questions were dropped.

## v3.1 changes (28 Nov)

Polish (V3 task L5). The puzzle and its answer are unchanged. 14 screens + 4 Skill check.

| Was | Now | Why |
|---|---|---|
| texts `weight` and `fbd` straight after the prediction | "at rest, how does N compare with W" comes first; the free-body dot is explained in its answer; `fbd` removed | something to do right after the prediction |
| four texts close together (weight, spring, what scales read, second law) | the slider and the "slowing down" tap sit between them | less reading in a row |
| text `second-law` gave N = m(g + a) | it stops at N − W = ma; the build asks the learner to pick N = m(g + a) (against m(g − a) and mg) | two steps, the equation is a choice |
| builds: one chip in kg | the scales' reading N ÷ g in kg (76.4 kg for Imran, and the same mistake on the Skill check and the exam card) | no answering by units |
| chapters 2 and 3 started at `weight` and `slider` | at `at-rest` and `reading` | the chapters follow the new order |

## Story (30 Nov)

Bo, a 60 kg panda, is moving house and takes the bathroom scales into the lift. Bo's cousin Momo (80 kg) is the one in the calculation.
Figures `lift`, `scales`, `pairs`, `liftPair` are drawn in the story style (`docs/DESIGN.md`, section 14); the physics, numbers,
question ids and mistake tags are unchanged. Bo is squeezed or goes light only where the push is already on the sheet.
The exam card stays a plain exam-style passenger on purpose.
