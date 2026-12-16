# Mixed Review on a short phone

Open Mixed Review from Practice and keep the normal Method and Solve steps. With ordinary text, the original question remains together whenever it fits. When the case and question will not fit together, use **Case readings** and **Question** to switch between the original setup and the answer controls. If a section itself needs more space, the same rail moves between its measured parts. After checking, **Feedback** returns to the real hint or verdict. Revisiting the case does not choose, check or clear an answer.

At 320×568 and 390×844, check ordinary text and enlarged 24/29 px type. There should be no stray vertical scroll on supported profiles, hidden keyboard-selectable answer, clipped reading, or former target that becomes another action when the page settles. There should be no extra step on the ordinary profiles where all controls fit. Figures, tables, original questions, feedback, and answer labels keep their content and sizes.

Choose a real distractor, visit the readings, hard reload, and verify that the same selection returns. Check it, visit the readings from the real hint, and retry. The excluded option and original values should still be there. Check a different answer, open and close **Why?**, then advance one real part; none of the reading, paging, or Why actions should change either attempt store. Repeat with actual prior saved attempts and keyboard navigation. At the end, verify the original Mixed result and independent Fresh draft.

Run against a loopback [web export](first-pilot.md):

```sh
node scripts/qa/mixed-phone-parts.cjs http://127.0.0.1:8240/
node scripts/qa/mixed-review.cjs http://127.0.0.1:8240/
node scripts/qa/practice-continuity.cjs http://127.0.0.1:8240/
```

The first test uses real center-hit touches without Playwright scrolling. Its disposable fixtures grant two eligible lessons; all selections, assessments, retries, and advances are real browser actions. Forced browser type and viewport emulation do not constitute an iOS or Android device test.
