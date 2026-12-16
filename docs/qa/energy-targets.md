# Calibrate the rig before the question

Start **Where the energy goes** or the **Power** lesson from Learn. Follow the normal lesson until its calibration. The apparatus responds to each setting, but the question stays closed until a reading fits the brief.

- **Slide:** The rider needs to leave at 2–3 m/s, including the endpoints. 6.0 m gives 3.06 m/s, 6.1 m gives 2.95 m/s, 6.8 m gives 2.03 m/s and 6.9 m gives 1.85 m/s. The screen keeps the direction to try next visible. The question changes the friction to 70 N and retains the rider's mass and the GPE lost, not the new exit speed.
- **Timing gate:** At 7 m/s the rider comes up short, at 9 m/s they pass the gate. At 8 m/s they reach it at the end of one second against 16 N of drag. With motion on, wait for the real endpoint; with reduced motion, check the equivalent still. The question changes the trip to 16 m at the same speed. It shows the observed baseline, not the new work or power.

Try starting off-target, passing through the right setting, going too far, and returning with touch and with arrow keys. Pause or replay the timed ride; its last frame, not the wall clock, controls whether the run is ready. On a wrong prediction, go back to the model and verify the setting is there. After a solved comparison, inspect a different setting and return: **Why?** should still report the original reading. Reopen an older lesson save at this experiment and at its next step. Slider use, tests and comparisons must never create a mark or a draft.

Using the [local export setup](first-pilot.md):

```sh
QA_FILTER='conservation/longer|power/gate-pair' node scripts/qa/energy-comparisons.mjs http://127.0.0.1:8586/
QA_FILTER=power node scripts/qa/lab-manipulation.mjs http://127.0.0.1:8586/
QA_FILTER='conservation|power' QA_DEPTH=1 node scripts/qa/lab-manipulation.mjs http://127.0.0.1:8586/
```
