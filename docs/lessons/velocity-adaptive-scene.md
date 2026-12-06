# Motion · compact signed-area explanation

This change depends on the standalone signed-area pilot at `f651b50`. It connects that pilot's original independent calculation to one optional presentation choice inside the existing Velocity lesson; it does not add another route or another lesson.

## Where and what changes

On the live transition from *Build the trace* to *Where will it stop?*, a learner with three verified, unassisted values from the separate pilot sees **Skip the worked areas**. Using it is optional. They still predict where the puck will finish, watch the same run and compare the two totals: `8 − 4 = +4 m` displacement, `8 + 4 = 12 m` distance. Only the repeated substitution for each triangle is omitted. **Show the worked areas** restores it before leaving the scene. The full route is the default even when evidence exists.

Evidence is revalidated from the pilot's stored checkpoint, entries and hint bit. No timing, course results, self-rating, or subsequent supported retry qualifies. Missing, invalid or hinted evidence keeps the full route. A wrong in-scene prediction also cancels the shortcut for that visit. Reopening or reloading a saved *Where will it stop?* always restores the ordinary scene, so reload cannot clear an in-scene hint and regain the option.

## Compatibility and checks

The original ungraded `turn` lab, its position at index 3, and the next graded `area-reasoning` SpotError all keep their IDs and content. Both versions use the same explicit **Check the reasoning** action with the ordinary `next` transition. The branch does not write pilot evidence, awards, marks, review or history. Progress revisions 5 and 6 can still resume at the same turn; normal time accounting applies.

Check on narrow screens: ordinary and compact paths, reversing the choice, a wrong local prediction and reload, a hinted or malformed pilot snapshot, continued access to both totals, and unchanged other storage after the same official next step. This offers less repetition for someone with evidence already on the device. It is not a measured reduction in total study time; physical devices, VoiceOver/TalkBack and learner effectiveness still need separate checks.
