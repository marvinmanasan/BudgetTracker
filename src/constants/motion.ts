import { Easing } from 'react-native-reanimated';

// Shared motion settings for Bulsa: short, calm and interruptible.
// Reanimated timing animations follow the system Reduce Motion setting by default
// (with it on, they jump straight to the end value), so callers need no extra check.
export const Motion = {
  /** Pressed look of a tab, shown on touch-down (matches the app's pressed buttons). */
  press: { scale: 0.96, opacity: 0.75 },
  /** Selected tab highlight fading and growing in (plan target 120–180 ms). */
  tabIndicator: { duration: 160, easing: Easing.out(Easing.cubic) },
} as const;
