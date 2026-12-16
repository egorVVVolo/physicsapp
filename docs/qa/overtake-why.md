# The rear of the train has to pass the cyclist

In **Another seat**, the 60 m train moves at 15 m/s and the cyclist moves in the same direction at 5 m/s. At the start, the train's front is level with the cyclist. In the cyclist's view, east is positive, the cyclist stays at zero, and the train moves 10 m each second. Its rear starts at −60 m, so the complete pass is at 6 s.

For a checked wrong answer such as **4 s**, **Why?** shows where the train really was at that time: its rear was still 20 m behind. **Rear level** shows the completion at 6 s on the same axis. At 3 s the rear is 30 m behind; at 10 s it is already 40 m ahead. Checking an accepted answer shows only the true alignment, even if a rounded response was within the original marking tolerance.

- In Learn and in the matching Practice question, the snapshots must not appear while entering an answer. Missing or wrong units, times outside the illustrated 0–12 s range, and old results with no recorded value keep the original text-only explanation. Invalid entries are handled by the same input validation as before.
- Check **Why?** in normal and reduced motion at 320×568 and 390×844, including enlarged text and keyboard input. Switching frames must not move the axis, change a score, spend an attempt or advance the lesson. Reopen an earlier checked result and verify the grade is unchanged.
- Complete the whole lesson after an actual miss and try the linked **ungraded** question about a 24 m tram and jogger. That question has its own different speeds and an answer of 4 s. Trying it must not change the original result.

Run the fixture-driven browser regression on a local web export:

```sh
node scripts/qa/overtake-why.mjs http://127.0.0.1:8648/
```
