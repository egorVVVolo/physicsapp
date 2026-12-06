# From acceleration to motion · pilot

**Skill:** recover velocity from the signed area under an acceleration–time trace, starting from a nonzero initial velocity. The reversal and the sign of velocity are checked independently. The learner's supporting sketch stays on paper and is not automatically marked. Covers part of WPH11 [points 2–3](../WPH11_AUDIT.md#карта-по-пунктам-pearson), not all of them.

**Entry:** after *What a velocity graph tells you*, open *View results → Preview acceleration graphs*; or open `/pilot/acceleration-graph` directly. This is optional and not a new progression requirement. Its clock, prediction, answer drafts and results use one local, isolated progress key; no course completion, streak, notebook, badge or review writes. Exit and resume from the same entry.

| Step | What the learner does | What to look for |
| --- | --- | --- |
| Predict | Pick the cart's direction one second after it starts. | A light, ungraded starting question lets the learner commit to an idea before seeing the run. |
| Inspect the shared clock | Advance through three frames, comparing rail position, velocity and acceleration at one shared instant. | At 1 s the cart moves east and slows, at 2 s it stops for an instant at 4 m, at 3 s it moves west. Acceleration is −2 m/s² throughout. Hatching grows from the origin to the time cursor, and the same instant caps the velocity trace. |
| Trace the calculation | Read each new signed area and add it to +4 m/s. | We're calculating Δv, not displacement or final velocity directly. One step shows the nonzero starting value explicitly; the reversals are a consequence, not another rule to memorise. |
| Try an unfamiliar graph | Read an early positive pulse followed by zero acceleration. What does the trolley do during the flat zero part? | The quick wrong options separate zero acceleration from zero velocity, forgetting initial velocity, and ignoring the pulse. Each gives a different reason. |
| Apply without cues | Sketch v(t) for a three-phase graph and determine reversal time. Then calculate a different shuttle's final signed velocity with two areas. | +1 → +5 → +5 → −1 m/s, turn at 6.5 s. In the other context, +2 − 6 + 2 = −2 m/s. No computed areas, shaded areas or velocity values are supplied in either question's graph. |
| Optional extension | Draw x(t) for the original cart on paper and explain the shape at 2 s. | Flat tangent at the maximum, still negative curvature. The two equal positions are 3 m at 1 and 3 s, despite opposite velocities. |

**Before expanding:** aim for roughly eight minutes with no mandatory waiting. Observe a learner answering without spoken guidance, check that they can both sketch and explain the graph, and time the ordinary route separately from the optional extension. Verify actual touch targets, system text size and VoiceOver/TalkBack on a phone. Keep those observations separate from code and desktop-browser checks.

## First verification

- `npm run check`: TypeScript and 726 tests pass. Static web export produces the preview route.
- 320 × 680, dark with reduced motion: tried a wrong prediction, verified the three frames, reloaded at 2 s, used and recovered from a specific practice hint, reloaded a drafted answer, then reloaded the checked miss and confirmed that no fresh attempt appeared. The next response earned one mark; the summary kept 1/2 after reload. Local storage changed only in the pilot's namespace.
- 390 × 844, light: started at a seeded last challenge of the existing Velocity lesson, completed it with the app controls, opened the pilot from its results and returned to the same results. No horizontal overflow in either viewport. Verified the two graph axis titles no longer touch the axis strokes.
- Physical phone, system text size, screen reader and learner timing have not been verified. The baseline Orbit launch logs an invalid SVG coordinate at web startup outside the pilot; no changes to launch in this branch.
