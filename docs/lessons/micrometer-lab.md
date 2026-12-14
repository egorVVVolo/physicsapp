# Can three matching readings all be wrong?

Optional follow-up to [Stress, strain, Young modulus](stress-strain-young.md), Materials. Choose **Try the micrometer lab** on the completed lesson's breakdown. The lesson's usual Next lesson action is unchanged. Direct route: `/lab/micrometer`.

**Goal.** Separate repeatability from accuracy in [WPH11 points 28 and 31, Core Practical 3](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Physics/2018/Specification%20and%20Sample%20Assessment/9781446957783_IAL_Physics_Iss3.pdf#page=22). A learner who knows circular area and the initial force–extension gradient should be able to correct a signed zero error, then predict the direction of the bias in their modulus estimate.

1. Three diameters at one position agree. Remove the wire and close the jaws. The display settles above zero. The measured gap is visibly gone.
2. Choose a corrected diameter. A repeat cannot remove the fixed offset. The opposite correction compounds it.
3. Compare two end-on drawings of the same wire, first as measured, then corrected. Predict how the estimate changes before seeing either modulus. The material itself has not changed.
4. Repeat with a different wire and a different gauge. This time the closed jaws read below zero. The sign of both effects reverses.
5. Review the two signed calculations. On a real wire, repeat at several positions and orientations to check uniformity.

## Independent check

Original simulated data, with a constant zero offset as the only instrument error. Both wires are uniform and circular. Each has original length 1.50 m. The force–extension slope stays fixed **within** a test. Take a 1.00 mm elastic extension: strain is 0.001/1.50. Divide stress, F/(πr²), by that strain.

| Gauge | Wire shown | Closed jaws | Corrected | Force for 1 mm | Estimated E before → after |
| --- | --- | --- | --- | --- | --- |
| A | 0.62 mm | +0.02 mm | 0.60 mm | 37.7 N | 187 → 200 GPa |
| B | 0.38 mm | −0.02 mm | 0.40 mm | 5.8 N | 77 → 69 GPa |

The ratio of the corrected and original estimates is (shown diameter / corrected diameter)². Calculations retain the full area until the final rounding. The micrometer's gap is enlarged for visibility; the two profiles in a comparison share one scale.

## Behaviour and verification

An incorrect answer gets a specific cue and one retry. A second distinct miss shows the answer without claiming success. **Why?** reveals the calculation. Replay clears both trials. The lab writes no lesson state, score, or Practice record. Close and Finish return to the existing breakdown, or to Materials on direct entry with no history.

- `node --test src/physics/micrometer.test.ts src/lesson/materials/micrometer-lab.test.ts`
- `node scripts/qa/micrometer-lab.mjs http://127.0.0.1:8585` against a local Expo web export. Uses isolated Playwright contexts, including a real completion from a restored last exam card with partial marks.
