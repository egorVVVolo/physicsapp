# Returning to practice

After completing two eligible lessons, open **Practice → Mixed review**. Select a wrong answer and check it so **Retry** is available. Close the review, return Home, reload, and open Practice again. **Resume Mixed review** should now be the first action and reopen the same retry without grading it again. Opening an untouched mix and closing it should not change the order.

**New questions** shows the existing Fresh options without starting a set. You can pick a topic and start a set yourself, or go back to the mix. Once a Fresh set starts, **Continue practice** comes first; Mixed review is still reachable and retains the original work. Finishing an entire mix, an invalid old record, and a mix made from still-locked lessons must not displace a usable Fresh offer.

When the course is complete and no Fresh sets remain, Home still offers **Open practice** if Mixed review is available. This does not start, replace or score a review. A new learner still sees First Flight, and Home continues to resume the current unfinished lesson when there is one.

Run against a loopback [web export](first-pilot.md) at 320×568 and 390×844:

```sh
node scripts/qa/practice-continuity.cjs http://127.0.0.1:8240/
node scripts/qa/home-return.cjs http://127.0.0.1:8240/
node scripts/qa/mixed-review.cjs http://127.0.0.1:8240/
```

The first script sets just the eligibility/exhaustion inputs in disposable browser contexts, then takes the real Home and Practice actions. It checks center-hit touch targets, the saved retry and active Fresh set, and byte equality of the records on read-only screens. It does not claim that a real learner finished all 28 lessons or exhausted the bank during the test. The broad Mixed review script still exercises the original questions, feedback, results, Fresh isolation and explicit save repair.
