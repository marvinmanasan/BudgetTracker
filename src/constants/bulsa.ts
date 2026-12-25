// Bulsa's two looks, each with a light and a dark color set. Every set has the same names, so
// screens ask for a color by its job and never check which look is on.
import type { ThemeStyle } from '../lib/preferences';
import type { DisplayFont } from './type';

const StitchedLight = {
  background: '#F3EADD', surface: '#FFFCF7', text: '#26150E', muted: '#5F493E', accent: '#8A3C1B',
  onAccent: '#FFFFFF', warning: '#A92F1E', income: '#25633F', summary: '#5F2816', onSummary: '#FFF8EF',
  summaryMuted: '#F6DEC9', selected: '#F9DDB4', soft: '#F4E6D3', track: '#E6D6C2', outline: '#8C6E59',
  primary: '#8F3F1D', onPrimary: '#FFFFFF', ring: '#DFCCB5', thread: '#F6BE73', excluded: '#EFE4D6',
  switchThumb: '#FFFFFF', button: '#FFFCF7', groove: '#DAC6AD', segment: '#FFFCF7', primaryTop: '#A34C26',
  progress: '#A34C26', shadow: 'rgba(84, 46, 22, 0.16)',
  tag: '#F6BE73', onTag: '#2B1A13', tagIcon: '#6A3112', message: '#26150E', onMessage: '#FFFFFF', messageMuted: '#E3DCD6', oneChoice: false,
};

// tag: the small button on the pocket. message: messages that float over a screen, dark on a light
// screen and light on a dark one.
// font: the look's title font, once it is loaded (see type.ts).
// oneChoice: a chosen chip takes the look's own color, not the hue of its icon.
export type BulsaColors = typeof StitchedLight & { font?: DisplayFont };
const StitchedDark: BulsaColors = {
  background: '#170E0A', surface: '#281A14', text: '#FBF0E5', muted: '#D2BAAA', accent: '#F2AE7C',
  onAccent: '#2A1409', warning: '#FF9F8D', income: '#93D3A6', summary: '#74311B', onSummary: '#FFF8EF',
  summaryMuted: '#FBE8D8', selected: '#5B3A22', soft: '#3A2820', track: '#4A362B', outline: '#A5866F',
  primary: '#EDA26C', onPrimary: '#2A1409', ring: '#3D2B21', thread: '#FBCB85', excluded: '#281A14',
  switchThumb: '#FBF0E5', button: '#33221A', groove: '#0E0805', segment: '#54392B', primaryTop: '#F8BC8D',
  progress: '#F2AE7C', shadow: 'rgba(0, 0, 0, 0.5)',
  tag: '#FBCB85', onTag: '#2B1A13', tagIcon: '#6A3112', message: '#F4EEE6', onMessage: '#1D1612', messageMuted: '#54463D', oneChoice: false,
};
// Denim is blue all through. Orange is only for what is sewn: the thread, the rivets and the icons on
// the pocket.
const DenimLight: BulsaColors = {
  background: '#E8EEF6', surface: '#FCFDFF', text: '#12203A', muted: '#46566F', accent: '#22467E',
  onAccent: '#FFFFFF', warning: '#AC2F19', income: '#1F6244', summary: '#274A80', onSummary: '#FFFFFF',
  summaryMuted: '#EFF4FC', selected: '#D3E2F6', soft: '#E7EEF7', track: '#D3DDEA', outline: '#667892',
  primary: '#22467E', onPrimary: '#FFFFFF', ring: '#C8D5E4', thread: '#F7AC5C', excluded: '#DFE7F1',
  switchThumb: '#FFFFFF', button: '#FCFDFF', groove: '#C0CEDF', segment: '#FCFDFF', primaryTop: '#2F5B9C',
  progress: '#2F5B9C', shadow: 'rgba(24, 48, 88, 0.16)',
  tag: '#DCE8F8', onTag: '#12203A', tagIcon: '#22467E', message: '#12203A', onMessage: '#FFFFFF', messageMuted: '#D3DDEA', oneChoice: true,
};
const DenimDark: BulsaColors = {
  background: '#0A1220', surface: '#172236', text: '#F0F5FD', muted: '#B2BFD5', accent: '#A5C5F5',
  onAccent: '#0F1E38', warning: '#FFA08A', income: '#8DD6B0', summary: '#2F5491', onSummary: '#FFFFFF',
  summaryMuted: '#EFF4FC', selected: '#2B4674', soft: '#24324C', track: '#324160', outline: '#8092B1',
  primary: '#3863A8', onPrimary: '#FFFFFF', ring: '#2A3850', thread: '#FBBB75', excluded: '#172236',
  switchThumb: '#F0F5FD', button: '#202E47', groove: '#050A13', segment: '#364868', primaryTop: '#4474BE',
  progress: '#8DB4EE', shadow: 'rgba(0, 0, 0, 0.5)',
  tag: '#DCE8F8', onTag: '#12203A', tagIcon: '#22467E', message: '#EAF0F9', onMessage: '#12203A', messageMuted: '#46566F', oneChoice: true,
};

export const THEME_COLORS: Record<ThemeStyle, { light: BulsaColors; dark: BulsaColors }> = {
  stitched: { light: StitchedLight, dark: StitchedDark },
  denim: { light: DenimLight, dark: DenimDark },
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

// The default look, for the crash screen and anything drawn before the settings are read.
export const LightColors = StitchedLight;
export const DarkColors = StitchedDark;
// The colors on screen now. Only the crash screen reads them, because it cannot ask the theme.
export const lastLook: { colors: BulsaColors } = { colors: StitchedLight };
