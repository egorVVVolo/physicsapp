> Historical I53 design. For I54 see ../decisions/engineering/I54.md. Build now writes Physicsapp-I54.html.

# I53 · Knowledge pilot

Overlay from the project root on 86cf955. All paths are new. No dependency or storage changes.
Run on Node 24 with `node --test src/session/knowledge/pilot.test.ts`. Build the standalone local exercise with `node scripts/qa/knowledge-demo.mjs`. Its in-memory history lasts until reload.

## Product decisions

- A learner can retry immediately without reading an explanation. A known wrong option gives a targeted cue. An ambiguous wrong number leads to a prerequisite probe where available. Neither path changes course access.
- A learner returning after a break keeps the achieved level. Display a separate review reminder when a memory card is due.
- Practice uses mental arithmetic and fixed units beside numeric answers. All steps work without paper. A correct answer with help does not demonstrate independent mastery.

## Proposed implementation for evaluation

Call `await readKnowledge(AsyncStorage, Date.now())` from src/session/knowledge/read.ts after writes settle. Keep the last valid projection on incomplete reads. The pilot has no app entry point yet. No writes, telemetry, migrations, purchases, navigation, grades or completion changes. Two matching snapshots detect ordinary concurrent changes but cannot guarantee atomicity.

Nine skills map to ten existing graded parts and ten Fresh items. The graph guides follow-up questions only. Historical receipts may include five runs at most. When exposure is uncertain, withhold credit for novelty. Existing evidence can disappear after truncation. Before production, persist first exposure and confirmed levels through eviction, honour resets, and test migrations on device.

One new independent calculation establishes independent application. Two different families including application can suggest a shorter route for that skill. A further independent family at least seven days later supports retention. These thresholds are hypotheses. No probability appears in a profile. shadowEstimate requires explicit parameters and must be validated on held-out attempts before any product use.

Use nextProblem with the current check and all previously encountered families. Only pass trusted graded attempts. It requests medium then harder work, with at most six responses. A targeted mistake can end a check early. A successful check needs two or more distinct unassisted applications covering every target. No available example means insufficient material, never a pass or a student error. The bank provides two clean runs per lesson. Probes consume examples too. Difficulty labels describe intent. The current selector takes the first unused item per skill, without calibrated difficulty ordering.

## Release gate

Verify the full Expo typecheck and suite, review overlap across old and new task families, add reserve probes, validate diagnostic cues and timing with learners, then connect a feature-flagged screen. Compare against full lessons using delayed independent performance, false shortcuts and abandonment. Do not infer retention or commercial uplift from automated tests.
