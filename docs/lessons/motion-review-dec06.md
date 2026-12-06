# Motion review handoff — 6 December 2026

Branch: kent/motion-position-graphs. Base at the start of this batch: 283e019 (origin/main). This branch also includes the earlier position-graph commit 274ad45. The original checkout and the other agent’s worktree were not used for edits. This branch is local, not pushed or merged.

## Work completed

| # | Task | Result or evidence |
|---|---|---|
| 1 | Check the current Motion sequence and prior progress | Continue from the existing velocity lesson into relative motion; preserve lesson IDs. |
| 2 | Enlarge the puck | 20% larger body; the reference pointer and underlying position are unchanged. |
| 3 | Improve the air-track scale | Larger ruler and clock type. |
| 4 | Improve the velocity graph’s labels | Larger axis labels and a stronger zero baseline. |
| 5 | Distinguish signed areas without relying on colour | The return region is hatched; the outward region stays solid. |
| 6 | Show a wrong plot point without relying on colour | Cross mark and an explicit accessible error label. |
| 7 | Put the audit graph beside the disputed working | An accessible plot uses the same trip as the three statements. |
| 8 | Strengthen the carriage assessment | The learner has to distinguish acceleration from change in speed; misconception-specific distractors and tests. |
| 9 | Model the same journey in both frames | One clock, one train speed and one signed walking velocity. |
| 10 | Verify frame invariants and world readings | Pure model tests cover both views, the stationary case and the reverse conversion. |
| 11 | Give the train lesson a clear first action | A single one-second playback, with a large diagram and an east-positive axis. |
| 12 | Synchronise the train, passenger and lamp | Their positions update together from the same model. |
| 13 | Move the camera without restarting time | Both readouts show the same instant, in different frames. |
| 14 | Show what the camera changed | Signed readings for both passenger and lamp; the explanation refers to the current view. |
| 15 | Break the new rule into two steps | Worked platform displacement followed by changing observer. |
| 16 | Turn the stationary-passenger task into an experiment | Try three walking speeds; feedback distinguishes eastward and westward drift. |
| 17 | Make the reverse-frame challenge answerable | A signed, checked number with a hint and a skip, followed by worked feedback. |
| 18 | Strengthen the relative-motion checks | Signed numerical questions and a clarified self-mark point; saved draft and outcome compatibility tested. |
| 19 | Exercise the changed routes in the running web app | At 320 and 390 px: camera switch, both experiment misses and recovery, signed input, skill check and finish. At 320 px: velocity sketch miss/retry, signed area, audit graph and signed-speed feedback. |
| 20 | Run integrated checks and record limitations | TypeScript and all 640 tests passed; the changed UI’s mechanical design check and git diff check passed. |

## For the reviewer

Start with Motion from another seat. Check that the carriage breaks neither the east-positive convention nor the shared 1 s timestamp. On the second scene try 2, 5 and 4 m/s in that order. On Velocity–time graphs, look at the striped return leg and try the correct acceleration with the wrong speed change. Physical phone, touch feel and an independently timed lesson run were not tested. No changes were made to the later Constant acceleration lesson.
