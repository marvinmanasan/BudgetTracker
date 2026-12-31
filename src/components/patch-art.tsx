import { memo } from 'react';
import Svg, { Circle, Defs, Ellipse, G, Path, Pattern, Rect } from 'react-native-svg';
import type { PatchId } from '../types/daily';

// The embroidered patches, drawn in a box of 88. Each one is painted once and then only moved.

type Shape = { d?: string; circle?: readonly [number, number, number]; ellipse?: readonly [number, number, number, number]; fill?: string; stroke?: string; width?: number; dash?: readonly number[] };
type Art = { face: string; edge: string; shapes: readonly Shape[]; /** Thin lines, while the patch is not earned. */ lines: readonly Shape[] };

const CREAM = '#F3E7CE', RUST = '#B4552F', BAMBOO = '#D9B46E', GOLD = '#F2D27A', WOOD = '#4A3412';
const STAR = 'M44.0 24.0L48.4 34.9L60.2 35.7L51.1 43.3L54.0 54.8L44.0 48.5L34.0 54.8L36.9 43.3L27.8 35.7L39.6 34.9Z';
const TAILS = 'M34 56L30 65M34 56L36 66M54 56L52 66M54 56L58 65';
const UMBRELLA = 'M27 43Q30 27 44 27Q58 27 61 43Q56 39 52.5 43Q48 39 44 43Q40 39 35.5 43Q32 39 27 43Z';
const PESO = 'M40 53V36h5.5a4.5 4.5 0 0 1 0 9h-5.5M36.5 39h15M36.5 42.5h15';

const SEWN_STAR = 'M44 28V60M28 44H60M32.7 32.7L55.3 55.3M55.3 32.7L32.7 55.3';

const ART: Record<PatchId, Art> = {
  'streak-7': {
    face: '#7F9BAE', edge: '#3E5568',
    shapes: [{ d: 'M32 27H56V61H32Z', fill: CREAM, stroke: '#3E5568' }, { d: 'M38 36H51M38 43H51M38 50H46', stroke: '#3E5568' }, { d: 'M29 32H35M29 40H35M29 48H35M29 56H35', stroke: RUST }],
    lines: [{ d: 'M32 27H56V61H32Z' }, { d: 'M38 36H51M38 43H51M38 50H46M29 32H35M29 40H35M29 48H35M29 56H35' }],
  },
  'saved-10000': {
    face: '#7E9670', edge: '#3F5636',
    shapes: [{ d: 'M35 33H53V60Q44 64 35 60Z', fill: BAMBOO, stroke: WOOD }, { ellipse: [44, 33, 9, 3.5], fill: '#EBCF95', stroke: WOOD }, { d: 'M35 47Q44 51 53 47M41 33H47', stroke: WOOD }, { circle: [44, 22, 4.5], fill: GOLD, stroke: WOOD, width: 2 }],
    lines: [{ d: 'M35 33V60Q44 64 53 60V33' }, { ellipse: [44, 33, 9, 3.5] }, { d: 'M35 47Q44 51 53 47' }, { circle: [44, 22, 4.5] }],
  },
  'no-spend-3': {
    face: '#A98BA3', edge: '#5B3B53',
    shapes: [{ circle: [44, 44, 15], fill: CREAM, stroke: '#5B3B53' }, { d: PESO, stroke: '#5B3B53', width: 2 }, { d: 'M32 56L56 32', stroke: RUST, width: 3 }],
    lines: [{ circle: [44, 44, 15] }, { d: `${PESO}M32 56L56 32` }],
  },
  'within-budget-7': {
    face: '#A0778C', edge: '#54283F',
    shapes: [{ d: SEWN_STAR, stroke: '#54283F', width: 8 }, { d: SEWN_STAR, stroke: GOLD, width: 4.5 }, { circle: [44, 44, 4.5], fill: CREAM, stroke: '#54283F', width: 2 }],
    lines: [{ d: SEWN_STAR }, { circle: [44, 44, 4.5] }],
  },
  'alkansya-full': {
    face: '#6E9A97', edge: '#2C5354',
    shapes: [
      { circle: [36.5, 27, 4.5], fill: GOLD, stroke: WOOD, width: 2 }, { circle: [51.5, 27, 4.5], fill: GOLD, stroke: WOOD, width: 2 }, { circle: [44, 23, 5], fill: GOLD, stroke: WOOD, width: 2 },
      { d: 'M32 32H56V62Q44 66 32 62Z', fill: BAMBOO, stroke: WOOD }, { d: 'M32 43Q44 47 56 43M32 54Q44 58 56 54', stroke: WOOD, width: 2 }, { d: 'M44 38V58', stroke: WOOD, width: 9 },
      { d: 'M42 38.5H46M42 43.2H46M42 47.9H46M42 52.6H46M42 57.3H46', stroke: GOLD, width: 3 },
    ],
    lines: [{ circle: [36, 25.5, 4] }, { circle: [52, 25.5, 4] }, { circle: [44, 22, 4] }, { d: 'M32 33H56V62Q44 66 32 62Z' }, { d: 'M44 39a4 4 0 0 1 4 4V54a4 4 0 0 1 -8 0V43a4 4 0 0 1 4 -4Z' }, { d: 'M32 48H40M48 48H56' }],
  },
  'under-limit': {
    face: '#BE9040', edge: '#6E4A15',
    shapes: [
      { d: 'M29 29H59V62H29Z', fill: CREAM, stroke: '#5A3A16' }, { d: 'M29 29H59V36H29Z', fill: RUST, stroke: '#5A3A16' }, { d: 'M37 25V31M51 25V31', stroke: '#5A3A16' },
      { d: 'M34 43H54', stroke: RUST, dash: [3, 4.08] }, { d: 'M37 56V54M44 56V50M51 56V52', stroke: '#3F6B4C', width: 4 },
    ],
    lines: [{ d: 'M29 29H59V62H29Z' }, { d: 'M29 36H59M37 25V31M51 25V31M34 43H38M42 43H46M50 43H54M37 56V54M44 56V50M51 56V52' }],
  },
  parol: {
    face: '#B4695C', edge: '#64271F',
    shapes: [{ d: TAILS, stroke: CREAM, width: 3 }, { d: STAR, fill: GOLD, stroke: '#64271F' }, { d: 'M44 24V41.5M60.2 35.7L44 41.5M54 54.8L44 41.5M34 54.8L44 41.5M27.8 35.7L44 41.5', stroke: RUST, width: 1.5 }, { circle: [44, 41.5, 3.5], fill: CREAM, stroke: '#64271F', width: 2 }],
    lines: [{ d: STAR }, { d: TAILS }],
  },
  saranggola: {
    face: '#C98F5F', edge: '#74421C',
    shapes: [{ d: 'M44 57Q48 62 44 66', stroke: '#74421C' }, { d: 'M44 23L57 38H44Z', fill: '#3E6E8E' }, { d: 'M44 23L31 38H44Z', fill: CREAM }, { d: 'M31 38H44V57Z', fill: '#3E6E8E' }, { d: 'M57 38H44V57Z', fill: CREAM }, { d: 'M44 23L57 38L44 57L31 38ZM44 23V57M31 38H57', stroke: '#74421C' }],
    lines: [{ d: 'M44 23L57 38L44 57L31 38Z' }, { d: 'M44 23V57M31 38H57M44 57Q48 62 44 66' }],
  },
  'tag-ulan': {
    face: '#8089AB', edge: '#3A4064',
    shapes: [{ d: 'M44 43V58Q44 62 40 62Q37 62 37 59', stroke: '#3A4064', width: 3 }, { d: UMBRELLA, fill: '#D9A441', stroke: '#3A4064' }, { d: 'M35.5 43Q36 31 44 27Q52 31 52.5 43', stroke: '#3A4064', width: 2 }, { d: 'M31 50L30 54M52 50L51 54M59 50L58 54M55 58L54 62', stroke: CREAM, width: 2.5 }],
    lines: [{ d: UMBRELLA }, { d: 'M44 43V58Q44 62 40 62Q37 62 37 59' }],
  },
};

const round = { strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
function Drawn({ shape, stroke, width }: { shape: Shape; stroke?: string; width: number }) {
  const look = { ...round, fill: shape.fill ?? 'none', stroke: shape.stroke ?? stroke, strokeWidth: shape.width ?? width };
  if (shape.circle) return <Circle {...look} cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} />;
  if (shape.ellipse) return <Ellipse {...look} cx={shape.ellipse[0]} cy={shape.ellipse[1]} rx={shape.ellipse[2]} ry={shape.ellipse[3]} />;
  return <Path {...look} d={shape.d} strokeDasharray={shape.dash as number[] | undefined} />;
}

/** The patch itself, without the thread that holds it. */
export const PatchCloth = memo(function PatchCloth({ id, size }: { id: PatchId; size: number }) {
  const { face, edge, shapes } = ART[id];
  return <Svg width={size} height={size} viewBox="0 0 88 88">
    <Defs><Pattern id={`twill-${id}`} width={3} height={3} patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><Rect width={1} height={3} fill="#000000" fillOpacity={0.1} /></Pattern></Defs>
    <Circle cx={44} cy={44} r={37} fill={face} />
    <Circle cx={44} cy={44} r={37} fill={`url(#twill-${id})`} />
    <Circle cx={44} cy={44} r={37} fill="none" stroke={edge} strokeWidth={6} />
    <Circle cx={44} cy={44} r={37} fill="none" stroke="#FFFFFF" strokeOpacity={0.16} strokeWidth={6} strokeDasharray={[1, 1.5]} />
    {shapes.map((shape, at) => <Drawn key={at} shape={shape} width={2.5} />)}
  </Svg>;
});

/** The stitches around a sewn patch. */
export const PatchStitches = memo(function PatchStitches({ size }: { size: number }) {
  return <Svg width={size} height={size} viewBox="0 0 88 88">
    <Circle cx={44} cy={44} r={30.5} fill="none" stroke="#F7D9A0" strokeWidth={2} strokeLinecap="round" strokeDasharray={[4.8, 3.185]} />
  </Svg>;
});

/** The empty place of a patch that is not earned yet. face: its own round of cloth, for a plain card. */
export const PatchPlace = memo(function PatchPlace({ id, size, color, face }: { id: PatchId; size: number; color: string; face?: string }) {
  return <Svg width={size} height={size} viewBox="0 0 88 88">
    {face && <Circle cx={44} cy={44} r={44} fill={face} />}
    <Circle cx={44} cy={44} r={38} fill={color < '#8' ? '#FFFFFF' : '#000000'} fillOpacity={face ? 0 : color < '#8' ? 0.5 : 0.16} stroke={color} strokeOpacity={0.75} strokeWidth={face ? 2.25 : 1.5} strokeLinecap="round" strokeDasharray={[5, 4.948]} />
    <G strokeOpacity={face ? 1 : 0.75}>{ART[id].lines.map((shape, at) => <Drawn key={at} shape={shape} stroke={color} width={face ? 3 : 2} />)}</G>
  </Svg>;
});
