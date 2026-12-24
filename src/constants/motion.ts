import { Easing } from 'react-native-reanimated';

// Shared motion settings for Bulsa: short, calm and interruptible.
// Reanimated timing animations follow the system Reduce Motion setting by default
// (with it on, they jump straight to the end value), so callers need no extra check.
export const Motion = {
  /** Pressed look of a tab, shown on touch-down (matches the app's pressed buttons). */
  press: { scale: 0.96, opacity: 0.75 },
  /** Pressed look of wide buttons: the same idea, with a smaller scale because they are larger. */
  pressWide: { look: { opacity: 0.75, transform: [{ scale: 0.98 }] } },
  /** Bars and the segment highlight moving to a new value. */
  value: { duration: 220, easing: Easing.out(Easing.cubic) },
  /** Selected tab highlight fading and growing in (plan target 120–180 ms). */
  tabIndicator: { duration: 160, easing: Easing.out(Easing.cubic) },
  /** A selected mark fading in or out. */
  selection: { duration: 160, easing: Easing.out(Easing.cubic) },
} as const;
