// Bulsa's three looks, each with a light and a dark color set. Every set has the same names, so
// screens ask for a color by its job and never check which look is on.
import type { ThemeStyle } from '../lib/preferences';
import type { DisplayFont } from './type';

const StitchedLight = {
  background: '#F3EADD', surface: '#FFFCF7', text: '#26150E', muted: '#5F493E', accent: '#8A3C1B',
  onAccent: '#FFFFFF', warning: '#A92F1E', income: '#25633F', summary: '#5F2816', onSummary: '#FFF8EF',
  summaryMuted: '#F6DEC9', selected: '#F9DDB4', soft: '#F4E6D3', track: '#E6D6C2', outline: '#8C6E59',
  primary: '#8F3F1D', onPrimary: '#FFFFFF', ring: '#DFCCB5', thread: '#F6BE73', excluded: '#EFE4D6',
  button: '#FFFCF7', groove: '#DAC6AD', segment: '#FFFCF7', primaryTop: '#A34C26',
  progress: '#A34C26', shadow: 'rgba(84, 46, 22, 0.16)',
  tag: '#F6BE73', onTag: '#2B1A13', tagIcon: '#6A3112', message: '#26150E', onMessage: '#FFFFFF', messageMuted: '#E3DCD6', oneChoice: false, paleTiles: false,
};

// tag: the small button on the pocket. message: messages that float over a screen, dark on a light
// screen and light on a dark one.
// font: the look's title font, once it is loaded (see type.ts).
// oneChoice: a chosen chip takes the look's own color, not the hue of its icon.
// paleTiles: icons are dark on a pale tile, not cream on a strong one (see tileColors).
export type BulsaColors = typeof StitchedLight & { font?: DisplayFont };
// Lighter than most dark looks, so the grain of the leather can be seen.
const StitchedDark: BulsaColors = {
  background: '#261912', surface: '#3A281E', text: '#FBF0E5', muted: '#D2BAAA', accent: '#F2AE7C',
  onAccent: '#2A1409', warning: '#FF9F8D', income: '#93D3A6', summary: '#74311B', onSummary: '#FFF8EF',
  summaryMuted: '#FBE8D8', selected: '#5F3F28', soft: '#493327', track: '#5E4637', outline: '#A5866F',
  primary: '#EDA26C', onPrimary: '#2A1409', ring: '#523B2E', thread: '#FBCB85', excluded: '#3A281E',
  button: '#493327', groove: '#1B110C', segment: '#5F3F28', primaryTop: '#F8BC8D',
  progress: '#F2AE7C', shadow: 'rgba(0, 0, 0, 0.5)',
  tag: '#FBCB85', onTag: '#2B1A13', tagIcon: '#6A3112', message: '#F4EEE6', onMessage: '#1D1612', messageMuted: '#54463D', oneChoice: false, paleTiles: false,
};
// Denim is blue all through. Orange is only for what is sewn: the thread, the rivets and the icons on
// the pocket.
const DenimLight: BulsaColors = {
  background: '#E8EEF6', surface: '#FCFDFF', text: '#12203A', muted: '#46566F', accent: '#22467E',
  onAccent: '#FFFFFF', warning: '#AC2F19', income: '#1F6244', summary: '#274A80', onSummary: '#FFFFFF',
  summaryMuted: '#EFF4FC', selected: '#D3E2F6', soft: '#E7EEF7', track: '#D3DDEA', outline: '#667892',
  primary: '#22467E', onPrimary: '#FFFFFF', ring: '#C8D5E4', thread: '#F7AC5C', excluded: '#DFE7F1',
  button: '#FCFDFF', groove: '#C0CEDF', segment: '#FCFDFF', primaryTop: '#2F5B9C',
  progress: '#2F5B9C', shadow: 'rgba(24, 48, 88, 0.16)',
  tag: '#DCE8F8', onTag: '#12203A', tagIcon: '#22467E', message: '#12203A', onMessage: '#FFFFFF', messageMuted: '#D3DDEA', oneChoice: true, paleTiles: false,
};
const DenimDark: BulsaColors = {
  background: '#0A1220', surface: '#172236', text: '#F0F5FD', muted: '#B2BFD5', accent: '#A5C5F5',
  onAccent: '#0F1E38', warning: '#FFA08A', income: '#8DD6B0', summary: '#2F5491', onSummary: '#FFFFFF',
  summaryMuted: '#EFF4FC', selected: '#2B4674', soft: '#24324C', track: '#324160', outline: '#8092B1',
  primary: '#3863A8', onPrimary: '#FFFFFF', ring: '#2A3850', thread: '#FBBB75', excluded: '#172236',
  button: '#202E47', groove: '#050A13', segment: '#364868', primaryTop: '#4474BE',
  progress: '#8DB4EE', shadow: 'rgba(0, 0, 0, 0.5)',
  tag: '#DCE8F8', onTag: '#12203A', tagIcon: '#22467E', message: '#EAF0F9', onMessage: '#12203A', messageMuted: '#46566F', oneChoice: true, paleTiles: false,
};
// Capiz is the shell of old Filipino windows: pale, thin and a little see-through, on deep sea green.
const CapizLight: BulsaColors = {
  background: '#E9EFED', surface: '#FFFFFF', text: '#0D201E', muted: '#4A5E5B', accent: '#0A5F57', onAccent: '#FFFFFF',
  warning: '#A2371F', income: '#1B6844', summary: '#0B2E2B', onSummary: '#F6FBF8', summaryMuted: '#D3E6E0', selected: '#DCEBE7',
  soft: '#EFF4F2', track: '#D5E1DE', outline: '#647975', primary: '#0D3B37', onPrimary: '#F4FBF8', ring: '#DDE6E3',
  thread: '#94E0D0', excluded: '#E1E9E7', button: '#FFFFFF', groove: '#C5D4D0', segment: '#FFFFFF', primaryTop: '#0D3B37',
  progress: '#0A5F57',
  shadow: 'rgba(13, 40, 37, 0.12)',
  tag: '#DDF3EC', onTag: '#0A2421', tagIcon: '#0A5F57', message: '#0D201E', onMessage: '#FFFFFF', messageMuted: '#D5E1DE', oneChoice: true, paleTiles: true,
};
const CapizDark: BulsaColors = {
  background: '#060808', surface: '#131717', text: '#F0F6F3', muted: '#A2B1AD', accent: '#94E0D0', onAccent: '#0A2421',
  warning: '#FF9E86', income: '#8EDDB1', summary: '#0B2E2B', onSummary: '#F6FBF8', summaryMuted: '#D3E6E0', selected: '#1E2C2A',
  soft: '#1C2221', track: '#2A3433', outline: '#7C8E8A', primary: '#DDF3EC', onPrimary: '#0A2421', ring: '#232A29',
  thread: '#94E0D0', excluded: '#131717', button: '#1C2221', groove: '#0D1010', segment: '#1E2C2A', primaryTop: '#DDF3EC',
  progress: '#94E0D0',
  shadow: 'rgba(0, 0, 0, 0.5)',
  tag: '#DDF3EC', onTag: '#0A2421', tagIcon: '#0A5F57', message: '#F0F6F3', onMessage: '#0D201E', messageMuted: '#4A5E5B', oneChoice: true, paleTiles: true,
};

export const THEME_COLORS: Record<ThemeStyle, { light: BulsaColors; dark: BulsaColors }> = {
  stitched: { light: StitchedLight, dark: StitchedDark },
  denim: { light: DenimLight, dark: DenimDark },
  capiz: { light: CapizLight, dark: CapizDark },
};
// One color per kind of category or wallet, behind a cream icon. The light and dark sets differ so
// the tiles stay calm on both.
export const TILE_ICON = '#FFF9F1';
export const TILE_COLORS = {
  red: { light: '#B23A20', dark: '#B5432A' }, blue: { light: '#2A5F9E', dark: '#386CAD' },
  gold: { light: '#855800', dark: '#94660A' }, plum: { light: '#8E3A6E', dark: '#9C467C' },
  green: { light: '#2C6A46', dark: '#2F7A4A' }, teal: { light: '#176468', dark: '#1C787B' },
  slate: { light: '#50536F', dark: '#5F6389' }, orange: { light: '#A34A08', dark: '#AF5311' },
} as const;
export type TileHue = keyof typeof TILE_COLORS;
// Capiz: the same kinds, as a pale tile with a dark mark, and the other way around in the dark.
const PALE_TILES: Record<TileHue, { light: readonly [string, string]; dark: readonly [string, string] }> = {
  red: { light: ['#F7DDD3', '#8C3420'], dark: ['#3A211B', '#FFB9A3'] }, blue: { light: ['#D3E4F3', '#1F4F7E'], dark: ['#172938', '#A9D0F2'] },
  gold: { light: ['#F3E6C4', '#6E4A06'], dark: ['#33290F', '#F0D28A'] }, plum: { light: ['#E8DCEE', '#663A78'], dark: ['#2C2033', '#DBB9EA'] },
  green: { light: ['#D5EBDD', '#1F5E3C'], dark: ['#17301F', '#A5DFBB'] }, teal: { light: ['#D2EBE6', '#0A5F57'], dark: ['#142F2B', '#94E0D0'] },
  slate: { light: ['#E0E3EA', '#434A63'], dark: ['#23262F', '#C3C9DC'] }, orange: { light: ['#F8E0CC', '#7D3A0C'], dark: ['#382415', '#FFC79A'] },
};
/** The face and the mark of an icon tile. Without a hue it is a piece of the pocket. */
export function tileColors(C: BulsaColors, dark: boolean, hue?: TileHue): { face: string; ink: string } {
  const mode = dark ? 'dark' : 'light';
  if (C.paleTiles) { const [face, ink] = PALE_TILES[hue ?? 'teal'][mode]; return { face, ink }; }
  return hue ? { face: TILE_COLORS[hue][mode], ink: TILE_ICON } : { face: C.summary, ink: C.thread };
}

// The default look, for the crash screen and anything drawn before the settings are read.
export const LightColors = StitchedLight;
export const DarkColors = StitchedDark;
// The colors on screen now. Only the crash screen reads them, because it cannot ask the theme.
export const lastLook: { colors: BulsaColors } = { colors: StitchedLight };
