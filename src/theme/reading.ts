// Reading roles, not a global zoom. Apply to authored words and action labels;
// a graph, progress rail or tab label has its own sizing and hit targets.
export const readingType = {
  compact: {
    heading: { fontSize: 32, lineHeight: 38 },
    subsection: { fontSize: 21, lineHeight: 27 },
    answer: { fontSize: 18, lineHeight: 25 },
    context: { fontSize: 16, lineHeight: 22 },
    action: { fontSize: 17, lineHeight: 23 },
  },
  wide: {
    heading: { fontSize: 42, lineHeight: 48 },
    subsection: { fontSize: 26, lineHeight: 33 },
    answer: { fontSize: 20, lineHeight: 28 },
    context: { fontSize: 18, lineHeight: 24 },
    action: { fontSize: 20, lineHeight: 26 },
  },
} as const;
