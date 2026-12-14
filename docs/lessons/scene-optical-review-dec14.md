# Legible motion instruments

The point of the artwork is to read a state and act on it. Do not spend the added space on a border, a card title, or another copy of a value. Give the trace, object and evidence the space first.

## Measure at the phone, not in the viewBox

- At a 320 px viewport the main quantity or comparison should be at least **18 rendered px**. Aim for 22–25 viewBox units for text in a 340–360-wide figure that paints into 262–300 px. Measure the actual transform: for ordinary uniformly scaled SVG text, `rendered font size = computed font size × hypot(getScreenCTM().a, getScreenCTM().b)`. Width alone overestimates the font size when a height cap letterboxes the artwork.
- Put the number and unit beside its referent. In a tightly spaced model, move a measurement to a distinct row rather than shrinking it. Ruler ticks, landmarks and the sign convention can stay quieter; a tick that supplies the answer's input is a measurement, not decoration.
- Thicken the line and head of a vector together without inventing motion. Preserve lengths and the common origin when arrows encode magnitude; keep sign and an identifiable head. A zero value is a dot or an explicit zero, not a short nonzero arrow.
- Clear room **above and below** large letters. When the label is larger, inspect its drawn bounding box, not just its baselines. Make the model/plot the biggest item, but keep the slider and its given/units together. On a compact phone use a natural next part if the evidence genuinely needs one, not a new gesture or a shrunken chart.
- No changes to the learner's marks, hit boxes, gesture states or reveal timing just to change optical size. A pre-answer diagram still shows givens rather than the result. A comparison uses one measurement scale unless it is explicitly marked as a separate close-up or not to scale.

## Motion evidence at 320 px

Representative principal readings measured in the web render, rounded to one decimal. The visual patch keeps the underlying motions and physics unchanged.

| Apparatus | Before | Revised |
|---|---:|---:|
| Average-speed photo frame ruler, actual P/Q/R positions | 12.7 px | 18.6 px |
| Displacement inspection, signed waypoint coordinates | 11.6 px | 18.2 px |
| Position carrier timestamp | 13.6 px | 19.2 px |
| Tangent graph, quantity and unit titles | 16.1 px | 20.5 px |
| Velocity trace titles | 14.4 px | 18.4 px |
| Station train camera, 18 and 12 m/s | 12.3 px | 20.2 px |
| Braking rail, 4 and 8 m/s | 14.4 px | 19.2 px |
| Drop fit, both coordinates and the axis units | 14.2 px | 18.4 px |
| Vector resolution, principal force and angle | 16.8 px | 22.8 / 21.8 px |
| Shared-clock shelf launch speed | 14.4 px | 19.5 px |
| Tray transfer, speed and four dimensions | 10.9 px | 19.3 px |
| Runway wall, release speed | 16.7 px with clipping | 20.2 px |
| Core-practical trigger, timer | 15.8 px | 23.7 px |

The tray now has separate vertical height sides and two horizontal measurement rows. The train view marks travel from the common post on the same metre scale. The two-angle launcher uses a large direct label beside each launch direction rather than repeating the legend before the flights run. The signed axes and graphed paths are measured in the same coordinates as before. Plot hit targets still use their original coordinates, with the larger type placed around them.

Verify light and dark screenshots at 320 and 390 widths, and exercise an inspected figure through replay, a wrong try and a reload where relevant. These are emulated web sizes; native export is not a physical-device readability test.
