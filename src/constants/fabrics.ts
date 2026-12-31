// What a pocket is made of. The fabric picks the face, the text on it and the picture; the theme
// keeps its own stitching (leather: one line, denim: two lines and rivets) on every fabric.
// checks/pocket-ui.cjs reads the pictures and proves that every text passes 4.5 to 1.
import type { ImageSourcePropType } from 'react-native';
import type { ThemeStyle } from '../lib/preferences';
import type { PocketFabric } from '../types/daily';
import { THEME_COLORS } from './bulsa';

export type PocketLook = {
  style: ThemeStyle; dark: boolean; fabric: PocketFabric; name: string;
  /** One flat color under the picture, so the light stays even and the pocket shows before the picture loads. */
  face: string;
  /** null: the look draws its own face, without a repeating picture (Capiz). */
  image: ImageSourcePropType | null; imageSize: number; imageOpacity: number;
  /** Amounts, the smaller cents (the same color, see-through), and labels. */
  text: string; centsOpacity: number; muted: string;
  /** Small drawings on the face, such as the eye. */
  icon: string;
  thread: string; threadLight: string;
  /** Sewn mark of a day marked as ₱0. */
  star: string;
  /** Soft shadow the pocket throws on the screen. */
  shadow: string;
  metal: readonly [string, string, string];
};

const leather = require('../../assets/images/grain-leather.png') as ImageSourcePropType;
const denim = require('../../assets/images/grain-denim.png') as ImageSourcePropType;
const canvas = require('../../assets/images/fabric-canvas.png') as ImageSourcePropType;
const banig = require('../../assets/images/fabric-banig.png') as ImageSourcePropType;

type Cloth = Omit<PocketLook, 'style' | 'dark' | 'fabric' | 'shadow' | 'metal' | 'thread' | 'threadLight' | 'star'>;

const BRASS = ['#FFE9B8', '#D79B3E', '#7A4A12'] as const;
const COPPER = ['#FFDCC2', '#C97A46', '#6E3514'] as const;

function themeCloth(style: ThemeStyle, dark: boolean): Cloth {
  const colors = THEME_COLORS[style][dark ? 'dark' : 'light'];
  const ink = { face: colors.summary, text: colors.onSummary, muted: colors.summaryMuted, icon: colors.thread, imageSize: 100 };
  // The cents are a little stronger in dark mode, where the faces are lighter: 0.8 is below 4.5 to 1 there.
  if (style === 'capiz') return { name: 'Capiz', ...ink, image: null, imageOpacity: 0, centsOpacity: 0.9 };
  return style === 'denim'
    ? { name: 'Blue denim', image: denim, imageOpacity: 0.8, centsOpacity: dark ? 0.9 : 0.8, ...ink }
    : { name: 'Leather', image: leather, imageOpacity: dark ? 0.85 : 1, centsOpacity: dark ? 0.85 : 0.8, ...ink };
}

const CLOTHS: Record<Exclude<PocketFabric, 'theme'>, Cloth> = {
  // The only light fabric, so its text is dark.
  canvas: { name: 'Canvas', face: '#AA9875', image: canvas, imageSize: 100, imageOpacity: 1, text: '#24140C', centsOpacity: 0.9, muted: '#2E1D15', icon: '#4A1C0C' },
  'black-denim': { name: 'Black denim', face: '#202328', image: denim, imageSize: 100, imageOpacity: 0.92, text: '#FFF8EF', centsOpacity: 0.8, muted: '#F6DEC9', icon: '#F6BE73' },
  // The gold strips are deeper than in the drawing (#C8A661): no text color can be read on both that
  // gold and the red. White on this gold is just over 4.5 to 1, so every text is plain white.
  banig: { name: 'Banig', face: '#907230', image: banig, imageSize: 96, imageOpacity: 1, text: '#FFFFFF', centsOpacity: 1, muted: '#FFFFFF', icon: '#FFE0AE' },
};

function buildLook(fabric: PocketFabric, style: ThemeStyle, dark: boolean): PocketLook {
  const isDenim = style === 'denim';
  return {
    style, dark, fabric,
    ...(fabric === 'theme' ? themeCloth(style, dark) : CLOTHS[fabric]),
    // Capiz has no stitches of its own, so another fabric is sewn as on Leather.
    thread: THEME_COLORS[style === 'capiz' && fabric !== 'theme' ? 'stitched' : style][dark ? 'dark' : 'light'].thread,
    threadLight: isDenim ? (dark ? '#FFE0B8' : '#FFD6A3') : dark ? '#FFE9C4' : '#FFE0AE',
    star: '#BDDFA3',
    shadow: dark ? 'rgba(0,0,0,0.5)' : isDenim ? 'rgba(24,48,88,0.16)' : style === 'capiz' ? 'rgba(13,40,37,0.16)' : 'rgba(84,46,22,0.16)',
    metal: isDenim ? COPPER : BRASS,
  };
}

const looks = new Map<string, PocketLook>();
/** The same object every time for the same choice, so a memoized pocket face never redraws for nothing. */
export function pocketLook(fabric: PocketFabric, style: ThemeStyle, dark: boolean): PocketLook {
  const key = `${fabric}|${style}|${dark}`;
  let look = looks.get(key);
  if (!look) { look = buildLook(fabric, style, dark); looks.set(key, look); }
  return look;
}

/** Fill of a sewn progress bar on a plain card. Its empty stitches use the theme's `track` color. */
export const STITCH_FILL: Record<ThemeStyle, { light: string; dark: string }> = {
  stitched: { light: '#A34C26', dark: '#F2AE7C' },
  denim: { light: '#2F5B9C', dark: '#8DB4EE' },
  capiz: { light: '#0A5F57', dark: '#94E0D0' },
};
