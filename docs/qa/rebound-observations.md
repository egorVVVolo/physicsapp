# Momentum: compare a stop with a full rebound

On the way through **Momentum**, use Bounce speed to read the two ends of the same experiment before opening its question. Select either a stop at 0 m/s or a full rebound at 1.5 m/s first. Selecting the other end unlocks **Go to question**. The first reading is not checked off simply because the slider initially rests at zero. You can tap the endpoint, use Home/End on a keyboard, or use the slider's accessibility action.

Take the motion towards the wall as positive. The 0.80 kg trolley arrives at 1.5 m/s, so its initial momentum is +1.20 kg m s⁻¹. A stop gives Δp = −1.20 kg m s⁻¹. A full rebound takes it to −1.20 kg m s⁻¹, so Δp = −2.40 kg m s⁻¹. Both change arrows point away from the wall. Through the intermediate settings, the moving trolley and signed arrow still show the actual experiment; the exact Δp number is not printed or spoken. The next estimate, using the original 1.0 m/s rebound, remains a separate calculation rather than a number to copy.

- On ordinary 320×568 and 390×844, see the rig, slider, cue and Go control together. Force enlarged text and check any explicit parts remain readable and tappable without arbitrary scrolling. Repeat with reduced motion and keyboard input.
- At a single 0.1 m/s adjustment, Go must remain disabled. Visit both ends in each order; at intermediate 1.0 m/s neither the renderer nor its accessible description should expose the next answer. After both reads, inspect the model again and return to the question without losing the comparison or marking the lesson.
- Reach the next estimate by finishing the original comparison question. No true Δp is exposed by that estimate before Check. Submitting −2.0 kg m s⁻¹ gives the existing outcome; hard reload and the next step preserve it. Passing a pre-existing stored checkpoint beyond the comparison does not require redoing it.
- A complete learner journey should also leave the original final questions, Practice and the separate ungraded follow-up unchanged.

Run against a loopback web export using Playwright:

```sh
node scripts/qa/rebound-observations.mjs http://127.0.0.1:8648/
QA_FILTER=momentum QA_DEPTH=1 node scripts/qa/lab-manipulation.mjs http://127.0.0.1:8648/
```
