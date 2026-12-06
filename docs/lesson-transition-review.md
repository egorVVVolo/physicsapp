# Lesson and course handoffs

A page enters once. A new task, its first statement and its real controls share the player's movement; the figure and every text block no longer run a second entrance on top of it. When a figure is carried across steps it stays put (or returns from the previous scroll position) while only the new text moves. Later additions still appear on the learner's action. The footer has no timer: a task may disable its own Check until an answer is complete, but animation never hides or enables it.

The course-to-map and return transitions use the same short travel in opposite directions and don't blank the screen. Reduced motion starts at the final geometry, including the first frame; navigation respects the preference rather than forcing its tab fade. Physics playback, answer evaluation, saved IDs and progress logic are unchanged.

## How to verify

1. From Home choose Learn, open the course map, and return to Courses. At 390 px, watch the **Courses** heading on the return trip; interrupt with the next navigation to check responsiveness.
2. Open **Average speed**, pick Cart A, show the result and continue. Choosing the cart does not award a grade. Go to the ordering task via **Try the steps**. The first statement should be available on arrival; **Check** should remain disabled until all rows are populated. On the way there, text added by the race-data button should not move the existing heading.
3. Close the lesson, keep going, close again, then leave. The map and the saved lesson step should still be there.
4. Repeat with reduced motion. Rapidly switch Revise → Learn → map. Ignore how long the map takes to load: once a control appears, it should already be at its final position and opacity.

## Observations

In matching Chromium phone viewports, frame samples from the same semantic navigation compared the previous build with this change. These individual, rounded measurements illustrate interaction pacing, not a latency or frame-rate guarantee.

| Route, measured element | Previous | Updated |
| --- | ---: | ---: |
| 390 px, Courses → map, back control horizontal travel | 36 px | 16 px |
| 390 px, map → Courses, title settled | ~278 ms | ~178 ms |
| 320 px, Average speed → ordering task, first statement settled | ~578 ms | ~155 ms |
| 320 px, same statement's initial vertical offset | 24 px | 12 px |

On a 320 px reduced-motion run the map's back control appeared at full opacity in its final location. Initial map layout can still take a few frames. Warmed navigation, keyboard activation, average-speed progress (index 1, no prediction grade), and close/stay/leave were exercised. An existing static web hydration warning can occur on dark first load. No physical phone or native simulator was measured.
