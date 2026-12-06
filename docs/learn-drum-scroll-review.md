# Learn drum scroll review

## Current browser behavior: follow, then catch

Small wheel packets still move the map directly. A coarse packet moves it at once, then spreads the remaining movement across the next few frames. The catch takes over at the speed the drum is already showing, softens to rest at the selected disk, and does not add a spring or a second correction. A new stroke can interrupt either phase. Heavy decelerating packets still belong to the same stroke across short event-delivery delays; small momentum packets cannot pull the chosen lesson along.

Matched production Chromium, a single 75 px CDP wheel packet, median of three runs (previous soft finish → follow and catch):

| Viewport | First movement | Gap to next movement | Peak visible puck travel per frame | Exact rest after input |
| --- | ---: | ---: | ---: | ---: |
| 320 × 680 dark | 75 → 24 px | 82 → 15 ms | 35 → 22 px | 233 → 316 ms (310 px) |
| 390 × 844 light | 75 → 24 px | 82 → 15 ms | 40 → 25 px | 267 → 366 ms (376 px) |

Initial motion appeared in about 1 ms in both builds. At 390 px, the largest adjacent-frame change in estimated scroll velocity after this first movement fell from about 75 to 8 px per 16.7 ms; the adjacent-frame opacity change of the incoming puck's row fell from 4.9 to 3.1 percentage points. The longer travel is visible, rather than an extra wait. Browser fixtures also cover a paced wheel decay, an 850 px stroke with delayed heavy packets, reversal, separate repeated gestures, small creep, and emulated touch. A real precision trackpad and native Expo/iPhone motion were not measured.

## Third pass: soften the finish

An ordinary vertical wheel stroke moves the map directly. When a deliberate stroke ends, the drum eases into the selected disk rather than jumping most of the remaining distance in its first two frames. If momentum is still decaying, the finish begins at a bounded estimate of that speed; after a pause it starts from rest. It reaches the anchor without a spring, overshoot, or second correction. A new stroke interrupts it at the visible position. Two distinct deliberate strokes can select two lessons even if the second begins before the first landing reaches its midpoint; a few incidental pixels cannot buy a second lesson.

Matched production Chromium traces at 390 × 844 (median of three, simulated wheel, previous firm finish → soft finish):

| Input | First autonomous frame | Peak per 16.7 ms | Last active packet to exact stop |
| --- | ---: | ---: | ---: |
| Single 75 px stroke | 70 → 2 px | 98 → 41 px | 183 → 267 ms |
| 90 px stroke followed by decay | 95 → 11 px | 95 → 35 px | 167 → 234 ms |

Both still landed at 376 px. The 75 px stroke itself painted in about 2 ms in both builds. The extra time is spent moving, not waiting for the operating system's momentum to end. These measurements describe the local browser fixture, not a physical trackpad or iPhone.

## First pass: browser-owned scroll

- On web, the browser owns the wheel, drag, keyboard scroll and inertia. After 64 ms without new motion, one short finish lands at the existing nearest disk. It stops as soon as the learner scrolls again. The finishing animation does not trigger another one.
- Picking a disk, returning from its lesson, and using the next-lesson button target the same existing stops. Reduced motion uses a single position change after the browser stops. Native ScrollView keeps its original system motion and offsets.
- Course progress, what unlocks, and what the Dock starts are unchanged.

### First-pass timings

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
