# Physicsapp I54

Apply this overlay once to the project root at 86cf955. All pilot files from I53 are included. Keep a copy of any locally modified pilot files before applying it.

From the project root on Node 24, run

```sh
node --test 'src/session/knowledge/*.test.ts'
node scripts/qa/knowledge-demo.mjs
node scripts/qa/check-study.mjs
```

Open Physicsapp-I54.html in a browser. Select Explore a sample profile and then Mean speed. The third problem asks about a return journey. Enter 4 to see the delayed review change the level. Returning to the personal profile discards sample history. File storage availability varies by browser.

The smoke script runs JavaScript handlers with a minimal document stub. It does not check CSS or browser rendering. See ../decisions/engineering/I54.md for test boundaries.
