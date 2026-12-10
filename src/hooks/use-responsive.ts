import { useWindowDimensions } from 'react-native';
import { COMPACT_WIDTH, contentWidth, screenPadding } from '../lib/responsive';

/** Current window size, the phone's font scale, and the screen-size values derived from them. */
export function useResponsive() {
  const { width, fontScale } = useWindowDimensions();
  const scale = fontScale || 1;
  return {
    width,
    fontScale: scale,
    compact: width < COMPACT_WIDTH,
    screenPadding: screenPadding(width),
    contentWidth: contentWidth(width),
  };
}
