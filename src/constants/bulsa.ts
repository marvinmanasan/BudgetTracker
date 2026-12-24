// Bulsa's two looks, each with a light and a dark color set. Every set has the same names, so
// screens ask for a color by its job and never check which look is on.
import type { ThemeStyle } from '../lib/preferences';
import type { DisplayFont } from './type';

const StitchedLight = {
  background: '#F3EADD', surface: '#FFFCF7', text: '#26150E', muted: '#5F493E', accent: '#8A3C1B',
  onAccent: '#FFFFFF', warning: '#A92F1E', income: '#25633F', summary: '#5F2816', onSummary: '#FFF8EF',
  summaryMuted: '#F6DEC9', selected: '#F9DDB4', soft: '#F4E6D3', track: '#E6D6C2', outline: '#8C6E59',
  primary: '#8F3F1D', onPrimary: '#FFFFFF', ring: '#DFCCB5', thread: '#F6BE73', excluded: '#EFE4D6',
  switchThumb: '#FFFFFF',
};

// font: the look's title font, once it is loaded (see type.ts).
export type BulsaColors = typeof StitchedLight & { font?: DisplayFont };
const StitchedDark: BulsaColors = {
  background: '#170E0A', surface: '#281A14', text: '#FBF0E5', muted: '#D2BAAA', accent: '#F2AE7C',
  onAccent: '#2A1409', warning: '#FF9F8D', income: '#93D3A6', summary: '#74311B', onSummary: '#FFF8EF',
  summaryMuted: '#FBE8D8', selected: '#5B3A22', soft: '#3A2820', track: '#4A362B', outline: '#A5866F',
  primary: '#EDA26C', onPrimary: '#2A1409', ring: '#3D2B21', thread: '#FBCB85', excluded: '#281A14',
  switchThumb: '#FBF0E5',
};
const DenimLight: BulsaColors = {
  background: '#E8EEF6', surface: '#FCFDFF', text: '#12203A', muted: '#46566F', accent: '#22467E',
  onAccent: '#FFFFFF', warning: '#AC2F19', income: '#1F6244', summary: '#274A80', onSummary: '#FFFFFF',
  summaryMuted: '#EFF4FC', selected: '#F8DDBB', soft: '#E7EEF7', track: '#D3DDEA', outline: '#667892',
  primary: '#924719', onPrimary: '#FFFFFF', ring: '#C8D5E4', thread: '#F7AC5C', excluded: '#DFE7F1',
  switchThumb: '#FFFFFF',
};
const DenimDark: BulsaColors = {
  background: '#0A1220', surface: '#172236', text: '#F0F5FD', muted: '#B2BFD5', accent: '#A5C5F5',
  onAccent: '#0F1E38', warning: '#FFA08A', income: '#8DD6B0', summary: '#2F5491', onSummary: '#FFFFFF',
  summaryMuted: '#EFF4FC', selected: '#54391F', soft: '#24324C', track: '#324160', outline: '#8092B1',
  primary: '#E89A55', onPrimary: '#2B1405', ring: '#2A3850', thread: '#FBBB75', excluded: '#172236',
  switchThumb: '#F0F5FD',
};

export const THEME_COLORS: Record<ThemeStyle, { light: BulsaColors; dark: BulsaColors }> = {
  stitched: { light: StitchedLight, dark: StitchedDark },
  denim: { light: DenimLight, dark: DenimDark },
};
// The default look, for the crash screen and anything drawn before the settings are read.
export const LightColors = StitchedLight;
export const DarkColors = StitchedDark;
