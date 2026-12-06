# Force and acceleration: from the forces to the direction of motion

**Goal.** Read the forces *on one cart*, determine the signed horizontal resultant and acceleration, then use the initial velocity to tell which way it is moving later. WPH11 [coverage map](../WPH11_AUDIT.md), especially point 9. This is not the pulley calculation (a two-body system) or another acceleration-graph lesson. Here the given quantities are **forces**, not acceleration, and the same cart's force diagram stays visible at all three times.

1. Choose right as positive. Two controlled cables keep opposing tensions of 2 N right, 6 N left on a 2 kg cart. The track is smooth and level; normal reaction and weight balance. Choose the signed horizontal resultant. After checking, the same diagram supports ΣF = −4 N and a = −2 m/s².
2. Predict the direction at 0.5 s, then compare snapshots at 0.5, 1.5 and 2.5 s. The position marker is at 1.25, 2.25, then 1.25 m. At the two visits to 1.25 m the velocities are +2 and −2 m/s respectively. At the 2.25 m turn the velocity is zero, but both pulls and the acceleration persist. The arrows on the cart show forces, not velocity; the separate black arrow on the ruler shows motion, and the live text describes the same numbers.
3. Independent transfer changes initial direction, mass, pulls and timing. A 4 kg cart starts at −3.75 m/s, with 12 N to the right and 6 N to the left. Ask for signed acceleration, signed velocity at 2 s and reversal time. The answer is +1.5 m/s², −0.75 m/s and 2.5 s. Each incorrect field gets feedback about the needed physical step rather than the number; a full explanation requires an attempted answer and an explicit second action. Accept Unicode or keyboard minus and decimal comma. Malformed input gets a format cue, not a physics verdict.

**Scope and compatibility.** This is an optional ungraded finish to the existing lesson (still labelled ~12 minutes; no elapsed-time claim for the new task). The original story, questions, IDs, graded marks, badge, lesson gate and review scheduling are unchanged. The optional draft saves only its own stage and answers; a legacy finished lesson stays completed. The old final graded checkpoint still opens the old card, while a saved optional page is described accordingly at the cover.

**Verified.** TypeScript and 726 tests. A 390 px light Chromium run entered through the usual Home/lesson cover using a fixture with preceding lessons complete; then exercised the saved challenge through wrong resultant, wrong direction, reload at the turn, fresh answer with wrong sign, reload, correction, and finish. Independent critique on 320 px dark/reduced-motion Chromium verified keyboard-only all the way, visible invalid-input feedback, no early model answer and exact conservation of existing partial marks through completion; a separate 390 px flow tested choosing the worked answer. No horizontal overflow or page error in the checked paths; older launch-geometry console noise on the untouched base is handled on a separate Orbit branch. No physical phone, hardware screen reader, classroom efficacy or timing test yet.

## Progressive disclosure pass

The map entry, optional challenge checkpoint, physics, draft schema and marking are unchanged. The diagram is now first. Early stages ask one question at a time; the result of a prediction appears beside the relevant snapshot. A named `Show the calculation` control exposes the signed force equation and, in a snapshot, the signed velocity and position. Earlier snapshots remain available without repeating the three navigation buttons. The image has a complete accessible description instead of a duplicate paragraph visible under the diagram.

The unseen transfer still supplies the smooth rail, steady cable forces, initial velocity and sign convention. It hides the worked solution until an attempt. A wrong or malformed response now gets a cue at the relevant field. On completion the form gives way to the finding or explicitly requested solution; no line is printed a character at a time and there is no timed disclosure.

At matched 320 × 680 browser size, the turning screen went from 90 to 13 words of heading, ordinary copy and formulas before disclosure (excluding figure labels, controls and screen-reader-only text). The original view cut off the lower explanation behind the sticky action at first paint. The comparison uses the same scene and checkpoint, not a smaller font or different problem.

Independent dark/reduced-motion Chromium measurements at 320 × 680 (visible non-control wording, excluding SVG labels and accessible-only descriptions):

| Stage | Words before → after | Scroll needed before → after |
| --- | ---: | ---: |
| Resultant | 63 → 13 | 132 → 0 px |
| Direction prediction | 64 → 17 | 74 → 0 px |
| Turning instant | 84 → 13 (14 → 4 wrapped lines) | 248 → 0 px |
| Fresh calculation | 97 → 23 | 440 → 26 px |

This second word count uses a different, matched DOM selector from the manual count above. The statically exported web build was also tested with a 320 × 680 simulated iPhone touch profile in Chromium: open and close the calculation, move backwards, reload the turning stage, get both invalid-input and sign feedback on the transfer, reload the response, correct and finish without changing prior marks. This is not a run on iOS hardware or a native screen reader.
