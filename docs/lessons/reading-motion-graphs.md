# Lesson spec — "Reading motion graphs"

16 Nov 2026 · status: **built 16 Nov** (`src/content/reading-motion-graphs.ts`, every screen checked in the web at 375×667, light theme; dark theme not looked at yet); not yet played on a phone, **not yet reviewed by the owner** (built at the owner's request "decide yourself and go") · format: story + Skill check (`docs/LESSON_FRAMEWORK.md`, 1b)

- **id:** `motion-graphs` · level 1 "Motion" (blue) · WPH11 points **2** (s–t, v–t, a–t graphs) and **3** (gradients and areas, non-uniform cases) · ~12 min
- **Idea:** a motion graph is not a picture of the road. Gradient of s–t = velocity, gradient of v–t = acceleration, area under v–t = displacement (negative below the axis).
- **Misconceptions:** K-GRAPH-PICTURE (crossing v–t lines = "they meet"; a flat v–t line = "at rest"), K-SLOPE-HEIGHT (fastest where the s–t line is highest), K-AREA-SIGN (area below the axis counted as positive), K-POINT-INTERVAL (final v × t), K-SUVAT-ANY (suvat on a curved v–t).
- **The puzzle:** car A drives past car B at a steady 10.0 m s⁻¹; at that instant car B sets off after it at 2.5 m s⁻². Their v–t lines cross at 4.0 s. What is happening then?
- **The "oh, interesting" moment:** at the crossing car B is not level with car A: it is **20.0 m behind, the farthest behind it will ever be**. They are level at 8.0 s, when the areas are equal (80.0 m), and on the graph that is two equal triangles on either side of the crossing. On the s–t graph the same instant is where the tangent to B's curve is parallel to A's line.

All numbers from `src/physics/kinematics.ts` (a `Trip` = phases of constant acceleration: `tripVelocity`, `tripPosition`, `tripDisplacement`…), re-checked by a test.

| Quantity | Value |
|---|---|
| v–t lines cross (10.0 = 2.5t) | 4.0 s |
| At 4.0 s: car A / car B / gap | 40.0 m / 20.0 m / **20.0 m** |
| Level (10.0t = ½ × 2.5t²) | **8.0 s**, both at 80.0 m; car B then does 20.0 m s⁻¹ |
| Ball on a ramp: v from +6.0 to −4.0 m s⁻¹ in 5.0 s | +9.0 m and −4.0 m → displacement **+5.0 m**, distance 13.0 m |

## Story (16 screens)

| # | id | Kind | What happens | Figure |
|---|---|---|---|---|
| 1 | intro | intro | car A passes car B at a steady 10.0 m s⁻¹; car B sets off at 2.5 m s⁻² | road: both cars at the 0 m line |
| 2 | hook | predict | "The lines cross at 4.0 s. What is happening?" catches / still behind / already ahead / not sure | v–t, both lines, crossing ringed |
| 3 | not-a-picture | text | a graph is not a picture; height on v–t = how fast, nothing else | — |
| 4 | same-v | choice | what do the cars share at the crossing → **the same velocity** | v–t |
| 5 | gradient | text + fig | gradient of v–t = acceleration (rise ÷ run triangle on B) | v–t with triangle |
| 6 | flat | choice | car A's line is flat → **acceleration is zero** (not "it is at rest") | v–t |
| 7 | area-a | text + fig | steady v: s = vt = height × width = the area under the line (40.0 m) | v–t, rectangle shaded |
| 8 | area-b | choice | area under any v–t = displacement; car B by 4.0 s → **20.0 m** (40.0: forgot ½ · 10.0: read the height) | v–t, triangle shaded |
| 9 | hook-again | choice (revisit) | where is car B at 4.0 s → **20.0 m behind** (level · 40.0 m behind · 20.0 m ahead) | v–t, both areas |
| 10 | road | text + fig | the road, played to 4.0 s: the gap grows while A is faster, 20.0 m at the end | road, plays |
| 11 | scrub | explore | slider = time; both areas grow with readouts. "When is car B level?" → 8.0 s | v–t with cursor |
| 12 | equal-areas | text + fig | level = equal areas: the triangle lost before 4.0 s is won back by 8.0 s | v–t, two triangles of 20.0 m |
| 13 | st | text + fig | s–t: height is position, so here crossing does mean side by side | s–t, both lines |
| 14 | tangent | choice | tangent to B's curve at 4.0 s is parallel to A's line → **same velocity then** | s–t with tangent |
| 15 | rules | text + card | a curve: draw the tangent; card with the four rules (incl. a–t area = change in v) | — |
| 16 | ramp | choice | v–t dips below the axis (ball on a ramp) → displacement **+5.0 m** (13.0: distance · +9.0 · −4.0) | v–t with + and − areas |

## Skill check (4 questions, one try, no hints)

| id | Question | Answer |
|---|---|---|
| tram | v–t of a tram between two stops (0→8.0 in 4.0 s, steady 6.0 s, to rest in 2.0 s): how far apart are the stops? | **72.0 m** (48.0: steady part only · 96.0: top speed × total time) |
| fastest | s–t graph in four lettered parts: tap the part where the object moves fastest | **the steepest part**, not the highest |
| lift | v–t of a goods lift: +2.0 m s⁻¹ for 4.0 s, then −2.0 m s⁻¹ for 6.0 s: where does it end? | **4.0 m below the start** (20.0 m above: areas added · 4.0 m above · 8.0 m above) |
| sprinter | curved v–t: how to find the distance in the first 4.0 s? | **estimate the area under the curve** (not suvat, not final v × t, not a tangent) |

**You can now:** read velocity and acceleration from gradients · find displacement from the area under a v–t graph, with its sign · say what crossing lines mean on a v–t graph and on an s–t graph.

**Recap:** the whole chase on the road, played to 8.0 s: "The lines cross at 4.0 s, but the cars are level at 8.0 s, when the areas are equal: 80.0 m each."

**Notebook card:** `s = area under v–t` — "Gradient of s–t is v, gradient of v–t is a. Crossing v–t lines mean equal speeds, not side by side."

## What was built

1. Physics: `Trip` (phases of constant acceleration) with velocity, position, acceleration, displacement and distance between two times.
2. Figure "graph" (`src/figures/GraphFigure.tsx`): s–t, v–t or a–t of one or two trips drawn from the model; shaded areas with their values (negative ones hatched), the region between two lines, a gradient triangle, a tangent, a ring at a point, a time cursor for the explore screen with live areas, lettered parts as tap targets.
3. Figure "chase" (`src/figures/ChaseFigure.tsx`): the road of lesson 3 with two cars that each have their own acceleration; plays to a given time and shows the gap.
4. Content + test, `ready: true` on the map.

## Open for the owner

- Level and physics: is the chase the right puzzle, and is the ramp question (areas of opposite sign) enough on negative areas?
- The a–t graph only appears on the rules card (area = change in velocity). If the exam needs more, it gets its own screens.
- Car B's s–t line is drawn to 9 s, a little past the 100 m mark of the axis.

## v3 changes (24 Nov)

Task D2. The puzzle (lines cross at 4.0 s, car B is 20.0 m behind, level at 8.0 s) and its recap are unchanged. 15 screens + 4 Skill check; chapters *The puzzle* → *Gradient and area* → *Back to the cars*; cast: Dana (in the exam card).

| Was | Now |
|---|---|
| — | **graphPick** `pick-b` right after the intro: which v–t graph is car B's (flat A, a falling line, the right rising line) |
| choice "same position / velocity / acceleration" and choice "A's line is flat" | removed (the graph pick and the gradient text carry them) |
| text "Car A keeps a steady v…" | removed; the definition of area sits in the prompt of `area-b` |
| — | **build** `strip`: `s = ½ × (u + v) × t` for car B between 4.0 s and 8.0 s, 60.0 m (a trapezoid) |
| — | **order** `why-not`: four steps from "the lines cross" to "car B is 20.0 m behind" |
| explore question "When is B level?" | explore question "What happens to the gap after 4.0 s?" (shrinks); the level time moved to an **estimate** `level` (answer 8.0 s, tolerance 1.0 s, the truth shows the two equal regions) |
| text "On the road…", choice ramp | removed (below-axis areas moved to the Skill check) |

Skill check: **graphPick** (a car braking to a stop), **build** (`s = ½ × t × v`, 80.0 m), **choice** on what the area below the axis means (options differ by idea), **exam card** on a tram: (a) Describe the motion between 4 s and 10 s [1], (b) Calculate the distance in the first 10 s [2], a trapezoid `½ × (long + short) × height` = 64.0 m.

## v3.1 changes (28 Nov)

Polish (V3 task L2; checklist in `docs/archive/V3_TASKS.md`). The puzzle and its answer are unchanged. 12 screens + 4 Skill check.

| Was | Now | Why |
|---|---|---|
| text `not-a-picture` straight after the prediction | removed; "height is how fast, never where" moved into the area question's explanation | something to do right after the prediction |
| text `gradient` + text `rules` with the card | one sentence on the gradient sheet; the card is the notebook card at the end | less reading |
| build of the strip: the equation given | the learner picks it first (½(u + v)t, (u + v)t, ½vt); a same-unit wrong chip 22.5 m s⁻¹ (read at the edge of the graph) | no answering by units, the equation is a choice |
| s–t screens after the puzzle, with both cars | before it, car B alone: the s–t height and the tangent's gradient as tools | the puzzle comes back on screen 9 of 12, and the s–t graph with car A would give it away |
| order `why-not`, text `equal-areas` | removed: the reasoning is in the return's explanation, the equal areas are drawn after the estimate | at most 3 screens after the puzzle returns |
| the story ended on text `rules` | a transfer sort: which statements mean a bus and a cyclist are side by side again | the idea in a new situation, no numbers |
| Skill check builds: one chip per unit | same-unit wrong chips: 4.0 s (half speed) for the braking car, 4.0 m s⁻¹ (average while speeding up) for the tram | no answering by units |

Course-wide, found here: build chips were shown in the order they are written, right ones first and in box order. They are now shuffled (`shuffledChips`), and the right chip of the first box never leads the row. A graph line named A or B keeps its body's tone when drawn alone.
