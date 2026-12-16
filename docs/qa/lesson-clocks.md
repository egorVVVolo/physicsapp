# What the clock measures

## Average speed

In the first race both carts cover 36 m. A's finish reading appears at 8 s, when A is on the line and B is at 30 m. B's 9 s reading only appears when B also finishes. The position and each arrival stamp read the same clock, including on Replay. Show result and reduced motion jump directly to the shared final frame.

In the 18 m time trial, **Check time** plays a measured run. While it plays, the figure says it is running rather than giving the destination. The final drawn position and its reading should agree: 3 s → 9 m, 7 s → 24 m, 9 s or more → 36 m. Editing the time cancels a trial and resets the cart, so a previous result cannot interrupt a new one. The student's 6 s solution, hints, worked route and saved marks are unchanged.

After the time trial, **Add the faster legs** opens the two bars. The **Compare metres / Compare seconds** switch sits under those bars instead of on a later page. The time view keeps total bar lengths in the ratio 8:9. The distance view puts both carts on the same 36 m scale: A divides it into 12 m and 24 m, B into two 18 m legs. Changing view does not change the trial, marks or lesson step.

After the race, follow **Use the race data → Test a delayed run**. Predict how a four-second wait affects Cart A's average speed. Choose **Run with the wait**. Watch the clock and the delayed cart, then compare the same journey with and without a stop.

| Elapsed time | Original cart | Cart with wait |
| --- | ---: | ---: |
| 0 s | 0 m | 0 m |
| 4 s | 12 m | 12 m |
| 6 s | 24 m | 12 m |
| 8 s | 36 m | 12 m |
| 12 s | 36 m | 36 m |

The first 12 m take 4 s at 3 m/s, the last 24 m take 4 s at 6 m/s. Waiting adds time, not distance. The original finishes at 8 s, so its average is 4.5 m/s. The delayed cart averages 3 m/s. With reduced motion, choose **Replay** and step through the readings. The later drone question uses a different ratio: doubling distance and tripling time multiplies average speed by 2/3.

## One clock

A horizontal launch at 4 m/s crosses a camera line at 1.60 m. At 0.30 s the tracker is 0.40 m short. At 0.55 s it is 0.60 m past the line. On the useful exposure, 0.40 s, the dropped ball has fallen 0.80 m from a 1.80 m shelf (here g = 10 m/s²). The question asks for the other ball's height **above the floor**. Both have 1.00 m left to fall: no initial vertical velocity, the same starting height and the same gravity. Both reach the floor at 0.60 s. The horizontal launch has travelled 2.40 m.

In the later 30° and 60° comparison, both launches are at 12 m/s and use g = 9.81 m/s². Predict before looking at either solution. Watch the first landing, then the second. Choose **Replay the flight** or inspect the three snapshots. At equal launch and landing heights the ranges are both 12.71 m, but the times are 1.22 s and 2.12 s. With a 4 m drop the ranges are 17.69 m and 14.71 m; the times are 1.70 s and 2.45 s. The first ball stays where it lands. Comparing with level ground must not change the verdict on the original prediction.

## Verification

These experiments use the existing lesson steps and earn no marks. Reloading a checkpoint restores the lesson step and the learner's recorded answers. It does not award an observation that did not happen.

Run against a local web export with disposable profiles and the Playwright setup in [First pilot](first-pilot.md):

```sh
for file in average-race-arrivals.cjs average-race-comparison.cjs motion-trial-revisions.mjs first-lesson-from-home.cjs pilot-preflight.cjs flight-reasoning.mjs projectile-extra-drop.mjs; do
  node "scripts/qa/$file" http://127.0.0.1:8586/ || exit 1
done
```

The probes compare actual moving SVG positions to the two independent calculations, exercise normal and reduced motion, pause/resume, misses and corrected answers, and verify progression and saved marks on narrow and regular phone viewports. On a physical phone, also cover the lesson during playback, switch apps, and check that the run resumes at the same point.
