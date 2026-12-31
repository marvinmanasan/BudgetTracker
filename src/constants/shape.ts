/** Corners of the shared parts, the same in every look. Buttons and segments are round at both ends. */
export const SHAPE = {
  card: 24, tile: 22, /** Main and second buttons, 54 high. */ button: 27, /** Buttons, chips and fields of 44 to 48. */ pill: 24, /** The groove around segments. */ groove: 28,
  /** Choices with an icon above their name. */ chip: 20, /** A sheet that comes up from below. */ sheet: 32,
} as const;
/** Room inside a card. */
export const CARD_PADDING = 18;
