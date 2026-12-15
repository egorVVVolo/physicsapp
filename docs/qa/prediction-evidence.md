# Prediction and apparatus on one screen

## The phone task

From Learn, start **Collisions**, then press **Make a prediction**. On a short phone, A's 0.80 kg and +1.5 m/s must be visible with C's 1.20 kg and −1.0 m/s when choosing a direction. Neither the collision nor the answer is shown yet. Expand the apparatus, return, and change the choice. The original IDs and order stay fixed. A prediction does not earn or lose a mark.

Other checks against the experiment:

- **Momentum**: the same incoming velocity for both trolleys must be clear even after resuming a reduced-motion still. Left is negative when the wall is to the right.
- **Moments**: both pulls are 40 N. Priya pulls 30 cm from the nut at 30° to the handle; Tom pulls 20 cm from it at 90°. The arrows show force, not torque.
- **Conservation**: equal starting speed and height, three different directions. A starts at +45°, not at a different height.
- **Viscosity**: the steel balls fall in the same glycerol. The two diameters and only the smaller ball's terminal speed should be given.
- **Young modulus**: show the length and diameter of each wire; do not draw the relative stretches before the choice.

## Scope

Only the current eighteen opening forecasts after Motion use the compact comparison. Use the lesson ID, hook and figure kind together. The full-size view remains available under **View full apparatus**; **Back to prediction** restores the choice. A wider, taller phone normally shows the original full apparatus. Shorter wording and labels are display projections, never edits to the question bank, revisions or scores. A compact action uses the same label before and after selection to avoid shifting the last row. The F=ma action tests the first pull of 150 N.

Two of these forecasts lead to [an immediate observation](forecast-observations.md). Choosing a radio alone never starts it. In the lift, **Run the lift** is now the commitment and **Check at rest** follows the observation. In the tank, **Let's find out** runs the drop; **Continue to overflow** opens the original volume check.

## Checks

Use an exported build on loopback, with the Playwright setup in [First pilot](first-pilot.md):

```sh
node scripts/qa/lesson-openings.mjs http://127.0.0.1:8586/
node scripts/qa/prediction-evidence.mjs http://127.0.0.1:8586/
```

The second script opens all eighteen lessons on 320 × 568, 360 × 640 and 390 × 844 web viewports. It checks the real radio labels and order, diagram size, full apparatus, selection, exit from the apparatus by button or Escape, reload and progress into the next step. Set `QA_SHOTS` to an empty directory for captures.

Also repeat a tap over the expand, dismiss and forward controls. A rapid second tap must not dismiss the new view or skip the first part of the next task. With larger type, paging is fine, but every label and option must remain reachable and the chosen answer must survive reopening. Check the incoming and restored frames in Momentum: a change in available column width must not bump the title or diagram vertically.
