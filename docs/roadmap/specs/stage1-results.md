# Stage 1 · Evidence audit, 28 December 2026

**Decision.** Keep main as the application baseline. Continue with lesson authoring. Keep automatic shortening and any new learner claims disabled. The audit runs on demand, has no app entry point and writes no learner data. The separate opt-in rebound practice remains behind its existing switch. D01 remains open for importing the complete I52 application. D03 remains open for real learner thresholds.

[Task list](../stages/01.md) · [Action table](stage1-actions.tsv) · [Catalogue](../../../src/session/knowledge/catalogue.ts) · [Reader](../../../src/session/knowledge/shadow.ts) · [Replay](../../../scripts/qa/knowledge/stage1.mjs)

## 1.01–1.03 · Versions

| Source | Result |
|---|---|
| Common ancestor `c80b889` | Course reference for both lines. The older local `c033343` with 435 checkpoints is not the baseline. |
| Main `86cf955` → `6a9e64e0` | I54 overlay, optional rebound practice and Me dismissal handling. Course order and marking contract unchanged. |
| Local branch `qa/stage1-i52` at `d94e3ffdcc65e1564bcbd67766c141e62a3371ef` | 70 commits over the common ancestor, 158 files. Includes Starting Point, adaptive lessons, Tutor, figures and QA. No dependency manifest changes. Isolated checkout, no merge. |

The [frozen contract](../../../scripts/qa/knowledge/i52-contract.json) matches main byte for byte. The independent [step inventory](inventory.md) comparison produced zero additions, removals, phase changes, type changes or ID changes. Checks cover 463 steps, 28 lesson routes and 6 aliases. The export comparison used 102 isolated Chromium visits at 390 × 844. All route paths and visible action names matched, and no visit created diagnostic data. An initial early sample saw only the Close button on one page. Waiting for fonts and the hydrated controls resolved the mismatch.

The I52 suite passed 2,043 tests. With both flags off the invitation stayed hidden and the guarded URL created no record. With full/both the check survived incorrect input, reload, correction, skipped questions, retake, full mode and forget. A future record stayed unchanged. Average speed passed at 320, 390 and 1250 px. Velocity graph scored 5/6 in standard, guided and choice paths. The 320 px guided run with enlarged text required an actionability check after layout moved the first button. The cold fast-check entry also passed. All browser fixtures were local. No native performance or learning-effect claim follows.

## 1.04–1.09 · Scope

The [generated TSV](stage1-actions.tsv) has 483 rows, including separate rows for exam parts. Each row gives the checkpoint, role, action, prerequisite and allowed inference. Each assessment anchor has one primary skill. The 63 stable operations have 124 graded part bindings and 84 non-starter Fresh bindings. Seven self-assessments and the linked rebound explanation are excluded. Story steps, predictions, transitions, challenges and the starter never provide solo evidence. For the three pilots the separate operations include reading velocity, finding a slope, accumulating signed area, comparing distance, converting momentum units and choosing signs. A named chip can prompt a question. An ambiguous miss asks which step to check.

Required edges are acyclic. Related skills offer context and never transfer a mark or close a route. The dictionary preserves the I54 and I52 pilot aliases. Shared workout problems point back to their primary operation. Tennis, the trolley and the retry belong to one rebound family. The inverse vertical task and mv-rewind share an inverse family. A different story or number alone cannot demonstrate breadth.

### Coverage gaps for the next authoring pass

The lists overlap. A task may test selection or substitution without testing a numerical application. No coverage percentage is shown to learners.

**No numerical application (24)**

`distance-direction.path`, `distance-direction.class`, `position-graph.turn`, `velocity-graph.direction`, `velocity-graph.slope`, `velocity-graph.legs`, `constant-acceleration.sign`, `motion-workout.timing`, `free-body.system`, `f-ma.inertia`, `f-ma.tension`, `normal-reaction.pairs`, `momentum.signed`, `balance.reaction`, `work.unit`, `power.rate`, `density-upthrust.buoyancy`, `viscosity.steady`, `viscosity.stokes`, `hooke.scale`, `young.stress`, `young.limits`, `material-graphs.elastic`, `strain-energy.transfer`.

**No dedicated Fresh item (21)**

`distance-direction.path`, `distance-direction.class`, `velocity-graph.slope`, `another-seat.relative`, `measuring-g.fit`, `measuring-g.fall`, `adding-vectors.component`, `adding-vectors.sum`, `one-clock.flight`, `one-clock.range`, `motion-workout.intersection`, `motion-workout.timing`, `f-ma.inertia`, `f-ma.tension`, `normal-reaction.pairs`, `balance.reaction`, `work.unit`, `viscosity.steady`, `young.stress`, `young.limits`, `strain-energy.transfer`.

**Fresh only (9)**

`average-speed.pause`, `distance-direction.net`, `position-graph.mean`, `velocity-graph.legs`, `constant-acceleration.sign`, `density-upthrust.density`, `viscosity.speed`, `hooke.scale`, `material-graphs.elastic`.

## 1.10–1.19 · Ownership and interpretation

| Source | Writer and boundary | Read rule |
|---|---|---|
| finished/v1 and runs/v1/{lesson} | Lesson finish through session/storage, five runs at most | The run is the receipt. Registration by itself earns nothing. Historical check IDs come from runSkillCheckIds. Unversioned runs have completion time only. Explicit incompatible revisions, missing marks for exam parts and unknown first exposures cannot prove novelty. |
| progress/v2/{lesson} | Lesson player saves a draft and revision at checkpoints | Only the old progress reader restores it. No grading from a draft. The replay compares exact positions, marks and assistance. |
| progress/fresh/v1 | Fresh store reserves a family at entry and records checked answers at finish | Validate first and final answers against the bank. Include checked parts of interrupted sets, exclude untouched parts. A reserved family remains unavailable. Do not repair a pending credit. |
| memory/v1 | Lesson finish and later practice through storage | Calendar due dates and safeguards only. No additional attempt. The legacy review queue cannot create solo credit. |
| progress/starting-point/wph11/v1 | I52 form and optional store, schema 1 | Pass the I52 parser and diagnostic signals explicitly. Only a recent applied miss may offer an explanation on an unobserved skill. Full, ignored, expired and forgotten diagnostics give no such suggestion. No diagnostic grade. |
| progress/wph11/rebound/v1 | Optional practice, serialized study writer | Replay the saved actions. Help and answer reveal are distinct. Neither start nor reopening creates an observation. |
| progress/second-look/v1 and Me | Second look owns its records. Me presents the original result | Dismissal, navigation and mirrored scores never count as a new independent attempt. |

Reset removes progress, runs, registration and memory via the current storage owner. Forget changes only the diagnostic. The projection has no saved cache to erase. The caller must pass one isolated device namespace per profile. Each ID combines profile, source, source attempt and part. Exact duplicates collapse. A conflicting ID, future date, corrupt required source or changing snapshot withholds the result. Partial evidence disables shortening. Denied diagnostic access leaves the lesson readable. A newer read or cancel invalidates older work. Off performs zero reads. There is no network or new permission.

Policy v1 groups simultaneous events and tracks previously exposed families. Recognition alone cannot establish application. At least one application and two families support a tentative shorter presentation. An unresolved miss suspends that suggestion until a new application. A week is seven elapsed days from confirmation to the earliest defensible time of the new application. A task opened early and finished late cannot pass. A legacy completion alone cannot establish this interval. A due card changes the suggested action while preserving previous achievement. Explanations include evidence references, the task, a proposed next item from the available set or an ordinary fallback. The existing Practice selector owns actual ordering. The two-minute estimate is provisional.

## 1.20–1.24 · Results

All 463 current positions and 265 supported legacy positions restored identically with both readers. Seven checked fixtures also preserved marks and the saved location. Clean and revision-2 Average speed histories produced the same sequence after reloading each step. The first receipt stayed at 1/2 even when a separate replay scored 2/2.

| Event | Independent families | Evidence | Review due |
|---|---:|---|---|
| Incorrect check | 0 | Practising | No |
| Hint, restart and correction | 0 | Assisted | No |
| Correct replay of that check | 0 | Familiar | No |
| Cumulative lap clock | 1 | Independent | No |
| Speed switch | 2 | Consistent | No |
| Missing distance seven days later | 3 | Retained | Yes |

The [19 fixed cases](../../../scripts/qa/knowledge/oracle.json) were labelled from the existing policy before running the new reader. Zero mismatches or false solo promotions on this set. This is a specification check by the implementer. A separate human blind rating has not been conducted. Unknown revisions, timestamps, ambiguous numbers, denied reads, duplicates and truncation also have regression tests. No estimate of real learner accuracy is available.

**Shadow comparison.** On the same three initial misses, Me offered three Fresh questions for Average speed and Velocity graph and a different rebound for Momentum. The shadow recommendation asked for clarification and identified pace-turn, area-belt or mv-rewind respectively. After a successful familiar replay all three Me views suggested the formula card. The shadow still requested a new attempt in all three. After a new application each had one independent family. At day seven Average speed and Velocity graph had two families. Momentum stayed at one because another inverse question was familiar. The application still serves its original actions.

| Section | Replayed lesson | Final model outcome after a week | Guard exercised |
|---|---|---|---|
| Motion | Average speed, Velocity graph | Consistent | Second family is not a third delayed success |
| Forces | F = ma | Retained | A new calculation follows earlier evidence |
| Momentum and moments | Momentum | Independent | No credit twice for a reversal or inverse family |
| Energy | Conservation | Retained | Changed unknown in a new setting |
| Fluids | Density and upthrust | Consistent | A displaced-volume question cannot confirm a separate force balance |
| Materials | Hooke | Retained | A different spring arrangement after the interval |

The scenarios use real content, synthetic receipts and the Fresh writer with a selected test item. They check the original mark, reopen the reader, disable it without writing and clear the simulated namespace. The original handset workflow and unprompted return after seven real days remain unmeasured.

**Timing.** Apple M4, Node 26.15.1, in-memory IO including two reads, 10 warmups and 100 measured projections. Empty history (2 bytes) took 0.023 ms median and 0.034 ms p95. Long history (140 runs, 49,123 bytes) took 1.027 ms median and 1.249 ms p95. These are local samples, not device latency bounds.

## Reproduction

Run from the root. The optional argument is an isolated I52 checkout. Omitting it still runs the six-section simulation. The table is generated only when explicitly requested.

```sh
npm run check
node --test prototypes/wph11/scene.test.mjs
STAGE1_TABLE=/tmp/stage1-actions.tsv node scripts/qa/knowledge/stage1.mjs "$I52"
cmp docs/roadmap/specs/stage1-actions.tsv /tmp/stage1-actions.tsv
```

Export main normally. In I52, run each export from its root and serve each output on its own localhost port with extensionless HTML routes. Use the same Expo dependencies and a local Playwright installation.

```sh
env -u EXPO_PUBLIC_STARTING_CHECK -u EXPO_PUBLIC_ADAPTIVE_LESSONS npx expo export --platform web --output-dir /tmp/stage1-off
EXPO_PUBLIC_STARTING_CHECK=full EXPO_PUBLIC_ADAPTIVE_LESSONS=both npx expo export --platform web --output-dir /tmp/stage1-both
```

From main run `node scripts/qa/knowledge/routes.mjs "$MAIN_URL" "$OFF_URL" "$BOTH_URL"` with trailing slashes. The I52 scripts are adaptation-integration/off.mjs, adaptation/browser-check.mjs, adaptation-recovery.cjs, adaptation/state-oracle.mjs, adaptive-clock-course.mjs and adaptive-velocity-course.mjs under scripts/qa. Before any learner-facing expansion, validate family equivalence, the missing numerical tasks and the observed recommendation differences with learners.
