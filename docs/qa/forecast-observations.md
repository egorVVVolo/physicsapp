# Does the experiment answer the prediction?

## The lift

Open **The push from the floor**. Choose **Inspect the scale**. The close-up should still read 60.0 kg. It should not state how the two forces compare: that is the first scored question. Make a prediction, change it, then choose **Run the lift**. The passenger's mass stays the same. The reading rises above the starting mark as the cabin speeds up. Look for the important overlap: the cabin is still moving upwards when the reading returns to the starting mark.

For a physical check, the cabin starts at rest, accelerates at 1.5 m/s² for one second, then coasts for 0.94 s. It covers 0.75 m while accelerating and 1.41 m at steady speed. The indicator is qualitative. Its short settling movement is distinct from the cabin's motion. Neither the exact raised reading nor the force equation belongs in this trial.

## The boat

Start the density lesson and predict that the water will rise. Choose **Let's find out**. Compare the solid waterline to the dashed start mark. Watch the boat rise as the steel is taken off the deck. After the block enters the water the line rises slightly from its lowest point, but settles **below the original mark**.

For QA only: a floating boat must displace enough water to support the extra 0.78 kg. A submerged steel block of that mass occupies only 100 cm³. The 680 cm³ difference across a 500 cm² base changes the height by 1.36 cm. Expect 14.00 cm before, 12.44 cm with the block held above the water, 12.64 cm after. Contact and displaced volume are sampled from the tank model. The hand-off and immersion are staged to make the change visible, not a drag or wave simulation. The learner works out the quantities later.

## Hands-on checks

- On compact screens open the full apparatus first. Close it without losing the radio selection. Inspecting, selecting or restoring a choice must not run the trial. Reopen while in a trial: the forecast should be selected but not yet replaying.
- Compare normal playback to all three reduced-motion stills, including the intermediate state. Check that returning from the leave dialog resumes the same physical time. Try replay, the final state and an intentional early exit.
- The diagram and main action should not jump. When large text needs more than one part, keep the apparatus on the initial part and the action on each part. Test the page arrows in both directions.
- Verify that observation, replay and changing the prediction never create a grade. **Check at rest** and **Continue to overflow** lead to the original next question. Test first-try success, a miss, reloading and correcting the miss. Saved outcomes, lesson indices, runs and Practice tags must still mean the same thing.

Using the [local export setup](first-pilot.md):

```sh
node scripts/qa/forecast-observations.mjs http://127.0.0.1:8586/
node scripts/qa/prediction-evidence.mjs http://127.0.0.1:8586/
node scripts/qa/lab-replay.mjs http://127.0.0.1:8586/
```

The first script checks the drawings, reduced-motion stills, replay movement, unchanged saved choices and absence of early answer values in the rendered and spoken text. The second covers progress through all eighteen forecasts. The third checks the original lab illustrations, including the expanded apparatus on small screens. Use `QA_SHOTS` for optional local screenshots.
