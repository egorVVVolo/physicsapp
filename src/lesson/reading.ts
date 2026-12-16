import { Platform, StyleSheet, useWindowDimensions } from 'react-native';

// A laptop has room for a longer reading line as well as larger type.
// Only lesson content opts in; never scale the canvas, diagram or tap coordinates.
export const wideLesson = (width: number) => Platform.OS === 'web' && width >= 880;
export const READING_MAX = 680;

const desktop = StyleSheet.create({
  title: { fontSize: 36, lineHeight: 43 },
  prompt: { fontSize: 26, lineHeight: 33 },
  body: { fontSize: 21, lineHeight: 30 },
  answer: { fontSize: 19, lineHeight: 26 },
  cue: { fontSize: 18, lineHeight: 24 },
  term: { fontSize: 28, lineHeight: 35 },
});

export function useLessonType() {
  const { width } = useWindowDimensions();
  return wideLesson(width) ? desktop : undefined;
}
