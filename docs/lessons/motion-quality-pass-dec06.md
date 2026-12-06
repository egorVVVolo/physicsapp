# Motion QA handoff · 6 December 2026

Branch: `kent/motion-position-graphs`. This is a local branch for review, not a merge or release. The main worktree and the separate velocity-graphs worktree were not used for edits.

## What to review

| Lesson | Pedagogical check | Regression to try |
| --- | --- | --- |
| [Constant acceleration](constant-acceleration-motion.md) | Predict the tug's finish, then see the missing triangle before deriving three equations. Use a fresh sign problem to confirm transfer. | Complete old 6.9 m/s gate and new westbound −7.5 m/s gate independently; old success must not pass the new check. |
| [Free fall / CP1](free-fall-practical-motion.md) | Contrast velocity and acceleration at and around the apex. In the practical, square time, fit the chosen readings, then obtain the gradient before finding g. | Select 0.20, 0.50 and 0.80 s; B stays within the selected time-squared range. Try the wrong gradient/unit first. The beam stops at the leading edge. |
| [Vectors](vector-motion.md) | Translate an arrow without rotating it, change reference axes without changing the physical force, then make an independent scale drawing. | Wrong point A then correct B; try the correct 4.6 cm and wrong 41° in the drawing and expect 1/2, including after reload. |
| [Projectile motion](projectile-motion.md) | Compare two trajectories at the same clock reading, then with equal and different landing heights. Solve a fresh moving-tray problem. | The tray uses 0.335 s and 0.804 m; time is asked to 3 sf, and the unrounded intermediate should be used for range. |
| [Workout](motion-workout.md) | Use the height and area of one unfamiliar graph for different questions. Linearise raw CP1 data and identify a systematic timing error. | 3 s/3 s earns 1/2 and the same graph with both fields appears in Revise → Your mistakes. A complete run with one lost mark shows 10/11 both at completion and in results. |

## Existing progress and replay

- Harbour: both animations measure dock to jetty. The 12 m and 20 m travel distances lead to the same 12 m east displacement.
- Train: “Replay in this view” shows motion from inside the carriage while preserving the viewpoint and the ability to continue.
- Ordinary numeric feedback and drafts, written drafts before and after comparison, locked wrong choices, and Spot the error retries survive resuming. Story choice hints are restored with the remaining retry. An interrupted final numeric miss cannot create a fresh attempt. Completed six-question Workout runs retain their earned badges.
- Graphs, tables and separately graded fields required by a question now accompany those questions when they return in Revise. Mixed practice labels its numerical subtotal “Marks on scored items.”
- Reviewed lesson flow and physics independently of implementation. Reproduced the five main lesson paths and the harbour at narrow web widths, plus reload/revisit for mistakes and draft states. Also checked the Workout graph and partial-credit summary in the dark web theme. Native export is not the same as a native interaction test: touch, dynamic type, haptics, screen reader and OS reduced-motion behavior still need a device check. No learner-study outcomes claimed.

On the Mac, the preview is `http://localhost:8086/motion` while the review server is up. To restart in this branch, run `npm run web -- --port 8086`.
