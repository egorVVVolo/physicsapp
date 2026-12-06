# Answer feedback: design evidence and release checks

The existing live branch was the reference, not a study prototype. In Chromium at 320 × 680, the Motion Workout CP1 mark appeared at y649–672 under a scroll viewport ending at y598; the method started at y680. Position Graph showed `Correct!` but hid why behind a second button. Velocity used one generic cue for the wrong first-second and whole-trip options. Sound and haptics were off in these isolated profiles.

## Design decisions

- Put verdict, marks where applicable, one authored reason or next move and an explicit Continue/Retry in the part of the current screen that remains visible. Keep long working available on demand; do not score before the existing rules do or reveal a retry's answer.
- When the diagram can show the evidence, change it rather than add encouragement. Velocity marks the 1–3 s interval after a distractor and verifies the 2→6 m track motion with the same 4 m area. Distinguish the one-second answer from the whole-trip answer. No hint or retry is counted as independent success.
- The collision sort now states level surfaces and distinguishes balanced external forces from zero external force. The classic vector exercise's `1.5 m s⁻¹` explanation uses tip-to-tail addition and identifies why adding magnitudes is invalid in that case. No marks or identifiers changed in either.
- Expose the result through a polite status update as well as color, text and optional sound. Test the browser accessibility representation without claiming a full screen-reader or mobile assistive-technology audit.

## References and limits

- [Shute, *Focus on Formative Feedback*](https://doi.org/10.3102/0034654307313795) supports specific task-level explanation in manageable pieces instead of simple verification or praise. [EEF teacher feedback guidance](https://educationendowmentfoundation.org.uk/education-evidence/guidance-reports/feedback) emphasizes timing and planning how the learner will use feedback. Classroom guidance informs choices; it does not demonstrate a learning gain in this app.
- [W3C WCAG 2.2, Status Messages](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html) explains why visible results and errors also need a programmatic signal without forcing focus.
- Product references are observations, not efficacy evidence: [Brilliant Circuits](https://brilliant.org/courses/circuits/?from_llp=science) for a public exercise progression; [Brilliant's account-free practice](https://brilliant.org/practice/kindergarten/counting/count-with-tenframes/) for feedback tied to the task; [Mathigon's graph chapter](https://mathigon.org/course/graph-theory/introduction) for concrete diagrams and gated steps instead of an uninterrupted text block. No paid course content or screenshots were reused.

## Acceptance coverage

Test the activated routes at 320 × 680 dark and reduced-motion and 390 × 844 light/default motion: exact CP1 result/optional workings, Position Graph reason before any optional action, Velocity distinct misses/marked interval/verified animation, review 1/1 vs 0/1 and saved memory outcomes, Build equation confirmation before entering values, a unit-only hint without revealing the value, and the collision and classic vector tasks. Code checks also evaluated 292 direct authored explanation strings and verified that all 26 numerical displayed references are accepted by the unchanged grading function. These source-level checks are not a manual visual pass of every lesson or exam variant.
