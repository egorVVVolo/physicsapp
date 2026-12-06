# Me: what opens when you tap a level

The course columns, their colours and the transition are unchanged. Instead of duplicating Learn’s long lesson list, the selected level opens a short record of the learner’s latest answers. The list, map link and level practice are still available under **Browse lessons**.

- Each current question in the practice bank of a finished lesson in this level counts once. Later practice replaces the earlier outcome instead of adding another question. Retired, unsupported and other-level keys are ignored.
- “Help or partial credit” includes a partially correct independent response. “Shown or unanswered” honours older saved lessons that did not distinguish those cases. This is not a predicted A Level grade, mastery score or record of every exercise.
- The suggested lesson has the most questions last recorded as needing another attempt, breaking ties by shown/unanswered count, recency and course order. “Revisit” opens that lesson; it does not claim to target an individual question. With no such lesson, practice is the next action.
- Empty and locked levels have honest next steps. Completion without recorded answers is not treated as failure. No migrations, writes, scores, streaks or scheduling changes.

**Verification:** `npm run check`. Browser walkthrough: start at Home, open Me, select a column, expand the lesson list and follow its next action. Check fresh and locked levels, seeded past attempts and retired questions, a finished level without question history, and a long lesson title. Mobile web viewports 320 and 390 CSS pixels; light and dark, plus reduced motion and a simulated text-only scale on the narrow viewport. Native Dynamic Type, VoiceOver and TalkBack still need device checks.
