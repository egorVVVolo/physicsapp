// A lesson's own drawing, still, on the drawing paper at the top of Home's card. The paper is as tall as it is told
// to be, whatever the drawing's shape: the drawing stands in the middle of it. It is a picture, not content:
// no taps, and screen readers pass over it (the card's title says which lesson it is).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Fig } from '@/content/types';
import { Sheet } from '@/figures/Sheet';
import { useTheme } from '@/theme/ThemeContext';

const GRID = 20; // points between the paper's grid lines
const PAD = 8;

export function LessonPicture({ fig, height }: { fig: Fig; height: number }) {
  const { soft } = useTheme();
  const [width, setWidth] = useState(0);
  let grid = '';
  for (let x = GRID; x < width; x += GRID) grid += `M${x} 0 V${height} `;
  for (let y = GRID; y < height; y += GRID) grid += `M0 ${y} H${width} `;
  return (
    <View
      style={[styles.paper, { height, backgroundColor: soft.paper, borderBottomColor: soft.border }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      pointerEvents="none"
      aria-hidden
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 && (
        <>
          <Svg style={StyleSheet.absoluteFill} width={width} height={height}>
            <Path d={grid} stroke={soft.grid} strokeWidth={1} fill="none" />
          </Svg>
          <Sheet fig={fig} n={1} bare={height - 2 * PAD} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  paper: { borderBottomWidth: 1, justifyContent: 'center', overflow: 'hidden' },
});
