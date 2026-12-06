# Learn drum scroll review

## Behavior

- On web, the browser owns the wheel, drag, keyboard scroll and inertia. After 64 ms without new motion, one short finish lands at the existing nearest disk. It stops as soon as the learner scrolls again. The finishing animation does not trigger another one.
- Picking a disk, returning from its lesson, and using the next-lesson button target the same existing stops. Reduced motion uses a single position change after the browser stops. Native ScrollView keeps its original system motion and offsets.
- Course progress, what unlocks, and what the Dock starts are unchanged.

## Before and after

Matched production web builds in Chromium on the same Mac, viewport 390 × 844. Values are the median of three runs per input, from the last browser wheel event or simulated touch release to the final change in scroll position.

| Input | Before | After |
| --- | ---: | ---: |
| One wheel pulse | 482 ms | 231 ms |
| Six-pulse wheel burst | 465 ms | 198 ms |
| Reverse during the finish | 364 ms | 215 ms |
| Slow simulated touch release | 425 ms | 223 ms |

The first wheel movement still took 1 ms in both builds. The first, second and fourth inputs all came to rest at the same Distance disk (376 px); reversal returned to Average speed (0 px). An independent Chromium check also caught a fast swipe, a second drag during the finish, and a 320 px reduced-motion run that opened the selected lesson and returned to the exact same disk.

These are scroll-settling measurements, not frame-rate results or evidence from a physical touch device. The native Expo/iPhone gesture still needs a device pass. The existing next-lesson floating button can overlap the left edge of a long disk title at 320 px; this change does not rearrange that layout.

## Second pass: precision trackpad input

The first timings above ended at the last browser wheel event, which misses the long momentum tail of a precision trackpad. The user also reproduced a small deliberate flick rebounding to the same disk because it traveled less than half a row.

- The web drum now takes only unmodified, cancelable vertical wheel input on its own surface. Position follows the active stroke. A pulse with enough movement, or a sustained series of smaller movements, can reach a neighboring lesson before half a disk. Small drift can still move a few pixels without advancing. A long active stroke can cross several lessons.
- Once a burst clearly decays, one un-sprung finish takes the focus to its exact disk. Continued decay does not counteract it; a reversal or a new acceleration takes over. The browser has no portable momentum bit; the distinction uses direction, travel and event cadence, with continuation across delayed small packets.
- Keyboard scrolling, touch/regrab, reduced motion, modifier zoom and nested scroll keep their separate behavior. Nothing about lesson routes, lock state or native scrolling was changed.

On identical paced Chromium input at 390 × 844, an independent run measured about 130 ms from the last strong packet to the Distance disk even though small wheel events continued for another ~120 ms. The previous drum could wait until after all of those events and return to Average speed instead. Tests also cover slower 48–62 ms packet cadence, a 12 px creep that stays on the same lesson, exact reversal, a renewed same-way stroke and opening/closing the selected lesson. The experiment uses paced browser wheel events, not hardware trackpad or iPhone recordings.
