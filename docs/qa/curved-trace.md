# A curved velocity trace is not a straight line

In **Constant acceleration**, open the written final check about assuming constant acceleration. The observed trace starts at 6 m/s and ends at 0 m/s three seconds later. The graph is evidence for the written answer, not the answer itself. Before the learner completes the existing self-assessment, there is no straight-line estimate, shading or numerical displacement on either the visible graph or its accessible description.

After a self-mark, open **Why?** and compare **Observed curve** with **Straight line**. They have the same endpoints but different areas: 6 m under the recorded curve and 9 m under the straight shortcut. A straight line assumes one constant slope even though the recorded slope changes. It adds 3 m in this case. The later ungraded check deliberately presents the opposite situation: its curve sits above the line, so the straight-line estimate is too small.

The QA model is v(t) = 6(1 − t/3)² for 0 ≤ t ≤ 3 s. The straight estimate is v(t) = 6 − 2t. Their accelerations differ, and both velocities stay non-negative, so the displayed signed areas are 6 m and 9 m. The learner can compare the shaded regions without using calculus.

- At 320×568 and 390×844, see the graph, type a response, reopen before the self-mark and verify the saved lesson draft. Compare with the existing mark point. Both choices still produce the same marks and next lesson step.
- Open Why, switch between the two areas, and close. Nothing in that interaction updates a grade. Use keyboard input and test enlarged text. At normal phone size, the initial trace and writing field should be visible together.
- In Practice, the same written question uses the same graph. The existing privacy rule still applies: an unfinished written answer is not persisted to a practice tab. The ungraded check after a missed lesson item remains a distinct question.

Run the fixture-driven browser regression on a local web export:

```sh
node scripts/qa/curved-trace.mjs http://127.0.0.1:8648/
```
