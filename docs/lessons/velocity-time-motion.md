# Velocity–time graphs

Fourth Motion lesson. Open **Motion → What a velocity graph tells you**. Learners start with signed velocity and the ability to read a slope. They connect the height, slope and area of one velocity trace to three different properties of motion.

| Moment | What the learner does | What it teaches |
|---|---|---|
| One second of motion | Send a puck along the air track for one second. See the first strip, then predict the distance covered in two more seconds. | +2 m/s stays constant. One second gives 2 m and two more seconds give another 4 m. Multiplying the width in seconds and the height in metres per second gives metres. |
| Read the graph | Follow the height, the slope triangle and the growing blue area on the same trace. | The height at 3 s is +2 m/s. Over 2–4 s the slope is −2 m/s². The outward triangle gives 8 m of displacement. |
| Build the trace | Plot a shuttle’s velocity at 4 s and 6 s from its initial velocity and acceleration. Then identify the reversal. | From −2 m/s, four seconds at +1 m/s² gives +2 m/s. Zero acceleration then gives a flat line. The line crosses zero at 2 s. |
| Where is it at 8 s? | Predict the finish, not the earlier stop at 4 s, then watch the areas fill as it moves. Compare the sizes of the two triangular regions before comparing distance and displacement. | The outgoing region is 8 m and the return region is 4 m. The final displacement is +4 m and the distance is 12 m. |
| Tap the wrong line | Check a learner’s claim that a faster peak on the return puts the vehicle west of its starting point. | A rectangle and a triangle above zero give +6 m. The taller return triangle gives −6 m. The two areas cancel. |
| Hoist | Choose a trace for a rising load slowing to rest, then descending. | A single downward slope crosses zero. A bounce back above zero would mean another upward journey. |
| Carriage | Decide whether a rising line below zero means speeding up. | Velocity changes from −6 to −2 m/s over 2 s: acceleration is +2 m/s², while speed falls. The strobe frames are a check after submission. |
| Exam practice | Read a greenhouse cart trace. Find its acceleration at 2–8 s, read the two area magnitudes over 0–8 s and place them in the supplied signed displacement expression, then find total distance over 0–10 s. | −1 m/s², 6 m east minus 8 m west, and 22 m travelled. The three parts are worth 1, 2 and 1 mark. The displacement part gives one mark per correctly placed area; the numerical displacement appears after checking and is not an independent mark. |
| Challenge | Choose a width, decide how a negative strip counts, then enter the displacement from four one-second trapezia without choices. Predict whether the two-second estimate is too negative or not negative enough. | The four marked strips estimate −6 m; the two wider ones estimate −8 m. Both errors point the same way, even though the graph crosses zero. |

The lesson practises the velocity-graph portion of WPH11 specification points 2–3. The distance question uses the area-reading demand of January 2025 Q8 with an original negative leg, diagram and data. [Pearson specification, p. 16](https://qualifications.pearson.com/content/dam/pdf/International%20Advanced%20Level/Physics/2018/Specification%20and%20Sample%20Assessment/9781446957783_IAL_Physics_Iss3.pdf#page=20) · [January 2025 Q8, p. 6](https://dynamicpapers.com/paper/2025/04/WPH11-Jan25-QP/)

Target time is around eight minutes for the main route. The Challenge is optional. Revision 6 resumes revision 5 at the matching screen and retains its grades. Earlier unfinished versions open from the start.

Mobile polish: the puck and ruler are larger; the negative region is hatched and a missed sketch point is marked with an X. The audit’s graph has a textual description and stays with the answer lines.

## Why the curved trace needs a calculation

The warm-up models one rectangle. The sketch reverses direction even while velocity rises. The two journeys then dismantle different shortcuts: equal durations need not cancel, and a taller peak need not win. The exam’s ready-made area boxes check signs and magnitudes but do not prove that the learner can estimate a curved area independently. The optional challenge therefore asks for the estimate before showing either worked total.

For authors, the trace is $v=4-t^2$ with t in seconds. From 0 to 4 s the recorded velocities are +4, +3, 0, −5 and −12 m/s. One-second trapezia give +3.5, +1.5, −2.5 and −8.5 m. The outward contribution is +5 m and the return is −11 m, so the estimate is −6 m. The corresponding distance estimate is 16 m. A response near −5.33 m describes the curved area itself, not the specified four-strip sum. With two-second strips, the outward area is too small and the negative area too large in magnitude; adding the signed areas does not cancel those errors.

A method hint gives the rule without the total. After an attempt, **Why?** shows the signed contributions and **Try again** retains the original entry. Skipping remains possible, and this calculation never adds marks or changes revision 6. The difficulty judgement is editorial; it is not based on learner completion times. Use `scripts/qa/velocity-strip-bias.mjs` and `velocity-adaptive-routes.mjs` to check the optional calculation and the separate ordinary/assisted routes in a local web export. `scripts/qa/motion-graph-verdicts.mjs` checks the reversal graph choices and the marked error-spotting notes, including an assisted answer and a full reveal.
