import { Platform } from 'react-native';

// Each parent image supplies one complete, spoken description. Svg forwards
// unknown props to a DOM node, unlike View, so keep the native-only flag off web.
export const decorativeSvg = Platform.OS === 'web'
  ? { 'aria-hidden': true } as const
  : { 'aria-hidden': true, accessibilityElementsHidden: true } as const;
