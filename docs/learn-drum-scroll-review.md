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
