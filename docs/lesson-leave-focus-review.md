# Leaving a lesson with a keyboard

The web sheet has the existing visuals and two existing actions, but opens as one named browser dialog. Its title and saved-progress explanation describe the dialog. **Keep going** is focused immediately; Tab and Shift+Tab cycle between **Keep going** and **Leave**. Escape, the Keep going button, and a pointer press on the scrim all keep going. Keyboard, pointer, and accessibility focus cannot reach the lesson behind the dialog, including during the exit animation. Dismissing it restores focus to the particular × that opened it. With reduced motion the sheet closes without waiting for an exit animation. Native keeps the existing view and Android Back behavior.

## Check the real lesson

1. Open **Average speed** and advance to **Put the steps in order**. Leave the rows empty. Focus the lesson's **Close the lesson** control and press Enter. The safe **Keep going** control should now be focused.
2. Press Shift+Tab twice, then Tab twice. Focus should go to **Leave**, **Keep going**, **Leave**, and **Keep going**; never to an ordering statement. The background exercise should not appear in the browser accessibility tree while open.
3. Press Escape, and confirm the focus returns to × and the lesson is at the same scroll position. Open again, dismiss by pressing the dark scrim, and then repeat with Enter on **Keep going**. The backdrop stays pointer-clickable but is not a redundant keyboard stop.
4. Open again and activate **Leave**. Reopen Average speed from the map: the same lesson step appears without a new attempt or marks. Repeat in reduced motion and from the Skill check splash, where focus should return to that splash's own ×.

Baseline Chromium let Tab visit the order statements behind the prompt. After the change the full order sequence and the saved progress payload stayed unchanged in 320 × 680 (dark/reduced) and 390 × 844 (light/normal). Chromium's actual accessibility tree showed the labelled dialog and description but not the hidden background actions. Web, iOS and Android production exports passed; no physical phone was used.
