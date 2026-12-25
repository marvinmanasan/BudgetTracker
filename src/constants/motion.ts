import { Easing } from 'react-native-reanimated';

// Fast start and a long, soft landing: used by everything that is made of cloth or paper.
const settle = Easing.bezier(0.16, 1, 0.3, 1);
const lift = Easing.bezier(0.3, 0.7, 0.3, 1);

// Shared motion settings for Bulsa: short, calm and interruptible.
// Reanimated timing animations follow the system Reduce Motion setting by default
// (with it on, they jump straight to the end value), so callers need no extra check.
export const Motion = {
  /** Pressed look of a tab, shown on touch-down (matches the app's pressed buttons). */
  press: { scale: 0.96, opacity: 0.75 },
  /** Pressed look of wide buttons, cards and rows: pushed in a little, as on the drawings. */
  pressWide: { look: { transform: [{ scale: 0.97 }] } },
  /** The main and second buttons move into and out of that look. It starts on touch-down. */
  pushIn: { duration: 120, easing: Easing.out(Easing.quad) },
  /** A message coming up from below: it moves, and fades faster than it moves. */
  message: { move: { duration: 240, easing: settle }, fade: { duration: 160, easing: Easing.out(Easing.quad) }, from: 12 },
  /** A tile or button of Overview going in a little, and coming back. */
  pressIn: { duration: 120, easing: Easing.bezier(0, 0, 0.58, 1) },
  /** Bars and the segment highlight moving to a new value. */
  value: { duration: 220, easing: Easing.out(Easing.cubic) },
  /** Selected tab highlight fading and growing in (plan target 120–180 ms). */
  tabIndicator: { duration: 160, easing: Easing.out(Easing.cubic) },
  /** A selected mark fading in or out. */
  selection: { duration: 160, easing: Easing.out(Easing.cubic) },
  /** Pocket: a bill leaving or arriving after a saved record. */
  bill: { expense: { duration: 560, easing: lift }, income: { duration: 640, easing: lift } },
  /** Pocket: the bills tucking in when amounts are hidden, one after another. */
  tuck: { duration: 280, easing: settle },
  tuckStagger: 50,
  /** Pocket: the find paper. It waits for the bill to pass. */
  paper: { duration: 460, easing: settle },
  paperWait: 260,
  /** An amount counting to its new value. */
  count: { duration: 480, easing: Easing.out(Easing.cubic) },
  /** One stitch or star being sewn. */
  sew: { duration: 420, easing: settle },
  sewWait: 200,
  /** One stitch of a progress bar. It comes after the bill has left. */
  sewBar: { duration: 320, easing: settle },
  sewBarWait: 260,
  /** The message with Undo coming up over the tab bar. */
  message: { duration: 240, easing: settle },
  /** A message or a card fading out. */
  fade: { duration: 160, easing: Easing.bezier(0, 0, 0.58, 1) },
} as const;
