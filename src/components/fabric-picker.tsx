import { memo, useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, G, Image, Path, Pattern, Rect } from 'react-native-svg';
import { Motion } from '../constants/motion';
import { pocketLook, type PocketLook } from '../constants/fabrics';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { BANIG_PATCHES } from '../lib/patches';
import { columnWidth, estimateTextWidth, fitColumns } from '../lib/responsive';
import { interactionSound } from '../services/feedback';
import { POCKET_FABRICS, type PocketFabric } from '../types/daily';
import { useUI } from './bulsa-form';
import { FABRIC_FADE } from './chosen-pocket';
import { SewIn } from './stitches';

// A square of cloth cut with zigzag scissors, in a box of 72.
const TIPS = Array.from({ length: 9 }, (_, at) => at * 8);
const EDGE = `M0 0${TIPS.map(x => `L${x + 4} 4L${x + 8} 0`).join('')}${TIPS.map(y => `L68 ${y + 4}L72 ${y + 8}`).join('')}${TIPS.map(x => `L${68 - x} 68L${64 - x} 72`).join('')}${TIPS.map(y => `L4 ${68 - y}L0 ${64 - y}`).join('')}Z`;
const LOCK = 'M220-80q-24.75 0-42.37-17.63Q160-115.25 160-140v-434q0-24.75 17.63-42.38Q195.25-634 220-634h70v-96q0-78.85 55.61-134.42Q401.21-920 480.11-920q78.89 0 134.39 55.58Q670-808.85 670-730v96h70q24.75 0 42.38 17.62Q800-598.75 800-574v434q0 24.75-17.62 42.37Q764.75-80 740-80H220Zm314.5-222.03Q557-324.06 557-355q0-30-22.67-54.5t-54.5-24.5q-31.83 0-54.33 24.5t-22.5 55q0 30.5 22.67 52.5t54.5 22q31.83 0 54.33-22.03ZM350-634h260v-96q0-54.17-37.88-92.08-37.88-37.92-92-37.92T388-822.08q-38 37.91-38 92.08v96Z';

// The samples carry no text, so they keep the bright colors of the drawing. On the pocket the cloth
// is a little darker, and Banig's gold much deeper, or its text could not be read.
const WEAVE = 'M0 3H12M0 6H12M0 9H12M12 15H24M12 18H24M12 21H24M15 0V12M18 0V12M21 0V12M3 12V24M6 12V24M9 12V24';
function SampleCloth({ id, look }: { id: string; look: PocketLook }) {
  if (look.fabric === 'canvas') return <Pattern id={id} width={4} height={4} patternUnits="userSpaceOnUse"><Rect width={4} height={4} fill="#B9A57F" /><Rect width={2} height={2} fill="#C9B793" /><Rect x={2} y={2} width={2} height={2} fill="#A8946D" /></Pattern>;
  if (look.fabric === 'banig') return <Pattern id={id} width={24} height={24} patternUnits="userSpaceOnUse"><Rect width={24} height={24} fill="#D9B469" /><Rect width={12} height={12} fill="#A33B2B" /><Rect x={12} y={12} width={12} height={12} fill="#2F6B57" /><Path d={WEAVE} fill="none" stroke="#000000" strokeOpacity={0.16} strokeWidth={1} /></Pattern>;
  if (!look.image) return <Pattern id={id} width={36} height={36} patternUnits="userSpaceOnUse">{['#F8DCCF', '#D6EFE4', '#CCE2F1', '#F4EACB'].map((color, at) => <Rect key={color} x={at % 2 * 18} y={at > 1 ? 18 : 0} width={17} height={17} fill={color} />)}</Pattern>;
  return <Pattern id={id} width={look.imageSize} height={look.imageSize} patternUnits="userSpaceOnUse"><Image href={look.image} width={look.imageSize} height={look.imageSize} preserveAspectRatio="none" /></Pattern>;
}

/** A mark that fades in or out over the cloth. The first time it is just there. */
function Mark({ shown, motion, size, children }: { shown: boolean; motion: { duration: number }; size: number; children: ReactNode }) {
  const seen = useSharedValue(shown ? 1 : 0);
  useEffect(() => { seen.set(withTiming(shown ? 1 : 0, motion)); }, [shown, motion, seen]);
  const fade = useAnimatedStyle(() => ({ opacity: seen.get() }));
  return <Animated.View style={[StyleSheet.absoluteFill, fade]}><Svg width={size} height={size} viewBox="0 0 72 72">{children}</Svg></Animated.View>;
}

const Swatch = memo(function Swatch({ look, size, chosen, locked, veil, disc, ink }: { look: PocketLook; size: number; chosen: boolean; locked: boolean; veil: string; disc: string; ink: string }) {
  const cloth = `swatch-${look.fabric}-${look.style}-${look.dark ? 'dark' : 'light'}`;
  return <View pointerEvents="none" accessible={false} style={{ width: size, height: size }}>
    <View style={styles.shadow} />
    <Svg width={size} height={size} viewBox="0 0 72 72">
      <Defs><SampleCloth id={cloth} look={look} /></Defs>
      <Path d={EDGE} fill={look.fabric === 'black-denim' ? '#23262C' : look.face} />
      <Path d={EDGE} fill={`url(#${cloth})`} />
    </Svg>
    {look.fabric === 'banig' && <Mark shown={locked} motion={FABRIC_FADE} size={size}><Path d={EDGE} fill={veil} fillOpacity={0.4} /><Circle cx={36} cy={36} r={16} fill={disc} /><G transform="translate(26 46) scale(0.0208)"><Path d={LOCK} fill={ink} /></G></Mark>}
    <Mark shown={chosen} motion={Motion.selection} size={size}><Circle cx={36} cy={36} r={16} fill="#FFFFFF" /><Path d="M28.5 36.5L34 42L44 31" fill="none" stroke="#1F5535" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" /></Mark>
  </View>;
});

/** The four fabrics. banigLeft: patches still to sew before Banig opens. */
export function FabricPicker({ value, banigLeft, disabled, onChoose, onLocked }: {
  value: PocketFabric; banigLeft: number; disabled: boolean; onChoose: (fabric: PocketFabric) => void; onLocked: () => void;
}) {
  const { colors: C, dark, preferences } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const four = fitColumns({ available: contentWidth, gap: 8, max: 4, minItemWidth: estimateTextWidth('Leather', 14, fontScale) }) === 4;
  const column = columnWidth(contentWidth, 8, four ? 4 : 2), size = Math.min(72, Math.floor(column)), width = four ? size : column;
  return <View accessibilityRole="radiogroup" accessibilityLabel="Pocket fabric" style={[styles.row, !four && styles.wrap]}>
    {POCKET_FABRICS.map(fabric => {
      const look = pocketLook(fabric, preferences.themeStyle, dark), chosen = fabric === value;
      // A Banig that is on the pocket stays usable, whatever the patches say.
      const locked = fabric === 'banig' && banigLeft > 0 && !chosen;
      return <Pressable key={fabric} accessibilityRole="radio" accessibilityState={{ checked: chosen, disabled }} disabled={disabled}
        accessibilityLabel={locked ? `Banig, opens at ${BANIG_PATCHES} sewn patches, ${BANIG_PATCHES - banigLeft} sewn` : look.name}
        onPress={() => { interactionSound(locked ? 'tap' : 'selection'); if (locked) onLocked(); else if (!chosen) onChoose(fabric); }}
        style={({ pressed }) => [styles.choice, { width }, pressed && styles.pressed]}>
        <Swatch look={look} size={size} chosen={chosen} locked={locked} veil={C.background} disc={C.surface} ink={C.text} />
        <Text style={[styles.name, four && styles.wide, { color: C.text }]}>{look.name}</Text>
      </Pressable>;
    })}
  </View>;
}

/** How near Banig is, in stitches. */
export const BanigCard = memo(function BanigCard({ left }: { left: number }) {
  const { colors: C } = useBulsaLook(), ui = useUI();
  const sewn = BANIG_PATCHES - left;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={left ? `Banig opens at ${BANIG_PATCHES} sewn patches` : 'Banig is open'} accessibilityValue={{ min: 0, max: BANIG_PATCHES, now: sewn, text: `${sewn} of ${BANIG_PATCHES}` }}
    style={[ui.card, styles.card]}>
    <View style={styles.cardText}>
      <Text style={[styles.cardTitle, { color: C.text }]}>{left ? `Banig opens at ${BANIG_PATCHES} sewn patches` : 'Banig is open'}</Text>
      <Text style={[styles.cardCount, { color: C.muted }]}>{sewn} of {BANIG_PATCHES}</Text>
    </View>
    <View style={styles.stitches}>
      {Array.from({ length: BANIG_PATCHES }, (_, at) => <View key={at} style={[styles.stitch, { backgroundColor: C.track }]}>
        {/* The new stitch waits until the patch is sewn. */}
        <SewIn sewn={at < sewn} wait={900}><View style={[styles.fill, { backgroundColor: C.progress }]}><View style={styles.shine} /></View></SewIn>
      </View>)}
    </View>
  </View>;
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  wrap: { flexWrap: 'wrap', rowGap: 16 },
  choice: { alignItems: 'center', gap: 8 },
  pressed: { transform: [{ scale: 0.97 }] },
  name: { fontSize: 14, lineHeight: 20, fontWeight: '600', textAlign: 'center' },
  shadow: { position: 'absolute', left: 6, right: 6, top: 6, bottom: 6, boxShadow: '0px 3px 7px rgba(0,0,0,0.3)' },
  // The name may be a little wider than its cloth.
  wide: { marginHorizontal: -8 },
  card: { gap: 12 },
  cardText: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  cardTitle: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  cardCount: { fontSize: 16, lineHeight: 24, fontVariant: ['tabular-nums'] },
  stitches: { flexDirection: 'row', gap: 5 },
  stitch: { flexGrow: 1, flexBasis: 0, height: 8, borderRadius: 4 },
  fill: { height: 8, borderRadius: 4 },
  shine: { position: 'absolute', left: 4, right: 4, top: 1.5, height: 1.5, borderRadius: 0.75, backgroundColor: 'rgba(255,255,255,0.28)' },
});
