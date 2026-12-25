import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, G, Image, Path, Pattern } from 'react-native-svg';
import { pocketLook, type PocketLook } from '../constants/fabrics';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { BANIG_PATCHES } from '../lib/patches';
import { columnWidth, estimateTextWidth, fitColumns } from '../lib/responsive';
import { interactionSound } from '../services/feedback';
import { POCKET_FABRICS, type PocketFabric } from '../types/daily';
import { SewIn } from './stitches';

// A square of cloth cut with zigzag scissors, in a box of 72.
const TEETH = Array.from({ length: 9 }, (_, at) => at * 8), INNER = TEETH.slice(0, -1);
const EDGE = `M0 0${INNER.map(x => `L${x + 4} 4L${x + 8} 0`).join('')}${INNER.map(y => `L68 ${y + 4}L72 ${y + 8}`).join('')}${INNER.map(x => `L${68 - x} 68L${64 - x} 72`).join('')}${INNER.map(y => `L4 ${68 - y}L0 ${64 - y}`).join('')}Z`;
const LOCK = 'M220-80q-24.75 0-42.37-17.63Q160-115.25 160-140v-434q0-24.75 17.63-42.38Q195.25-634 220-634h70v-96q0-78.85 55.61-134.42Q401.21-920 480.11-920q78.89 0 134.39 55.58Q670-808.85 670-730v96h70q24.75 0 42.38 17.62Q800-598.75 800-574v434q0 24.75-17.62 42.37Q764.75-80 740-80H220Zm314.5-222.03Q557-324.06 557-355q0-30-22.67-54.5t-54.5-24.5q-31.83 0-54.33 24.5t-22.5 55q0 30.5 22.67 52.5t54.5 22q31.83 0 54.33-22.03ZM350-634h260v-96q0-54.17-37.88-92.08-37.88-37.92-92-37.92T388-822.08q-38 37.91-38 92.08v96Z';

const Swatch = memo(function Swatch({ look, size, mark, veil }: { look: PocketLook; size: number; mark: 'chosen' | 'locked' | null; veil: string }) {
  const cloth = `swatch-${look.fabric}-${look.style}-${look.dark ? 'dark' : 'light'}`;
  return <View pointerEvents="none" accessible={false} style={{ width: size, height: size }}>
    <View style={styles.shadow} />
    <Svg width={size} height={size} viewBox="0 0 72 72">
      <Defs><Pattern id={cloth} width={look.imageSize} height={look.imageSize} patternUnits="userSpaceOnUse"><Image href={look.image} width={look.imageSize} height={look.imageSize} preserveAspectRatio="none" /></Pattern></Defs>
      <Path d={EDGE} fill={look.face} />
      <Path d={EDGE} fill={`url(#${cloth})`} fillOpacity={look.imageOpacity} />
      {mark === 'locked' && <><Path d={EDGE} fill={veil} fillOpacity={0.4} /><Circle cx={36} cy={36} r={16} fill="#FFFCF7" /><G transform="translate(26 46) scale(0.0208)"><Path d={LOCK} fill="#26150E" /></G></>}
      {mark === 'chosen' && <><Circle cx={36} cy={36} r={16} fill="#FFFFFF" /><Path d="M28.5 36.5L34 42L44 31" fill="none" stroke="#1F5535" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" /></>}
    </Svg>
  </View>;
});

/** The four fabrics. banigLeft: patches still to sew before Banig opens. */
export function FabricPicker({ value, banigLeft, disabled, onChoose, onLocked }: {
  value: PocketFabric; banigLeft: number; disabled: boolean; onChoose: (fabric: PocketFabric) => void; onLocked: () => void;
}) {
  const { colors: C, dark, preferences } = useBulsaTheme();
  const { contentWidth, fontScale } = useResponsive();
  const four = fitColumns({ available: contentWidth, gap: 8, max: 4, minItemWidth: estimateTextWidth('Leather', 14, fontScale) }) === 4;
  const width = columnWidth(contentWidth, 8, four ? 4 : 2), size = Math.min(72, Math.floor(width));
  return <View accessibilityRole="radiogroup" accessibilityLabel="Pocket fabric" style={[styles.row, !four && styles.wrap]}>
    {POCKET_FABRICS.map(fabric => {
      const look = pocketLook(fabric, preferences.themeStyle, dark), chosen = fabric === value;
      // A Banig that is on the pocket stays usable, whatever the patches say.
      const locked = fabric === 'banig' && banigLeft > 0 && !chosen;
      return <Pressable key={fabric} accessibilityRole="radio" accessibilityState={{ checked: chosen, disabled }} disabled={disabled}
        accessibilityLabel={locked ? `Banig, opens at ${BANIG_PATCHES} sewn patches, ${BANIG_PATCHES - banigLeft} sewn` : look.name}
        onPress={() => { interactionSound(locked ? 'tap' : 'selection'); if (locked) onLocked(); else if (!chosen) onChoose(fabric); }}
        style={({ pressed }) => [styles.choice, { width }, pressed && styles.pressed]}>
        <Swatch look={look} size={size} mark={locked ? 'locked' : chosen ? 'chosen' : null} veil={C.background} />
        <Text style={[styles.name, { color: C.text }]}>{look.name}</Text>
      </Pressable>;
    })}
  </View>;
}

/** How near Banig is, in stitches. */
export const BanigCard = memo(function BanigCard({ left }: { left: number }) {
  const { colors: C } = useBulsaTheme();
  const sewn = BANIG_PATCHES - left;
  return <View accessible accessibilityRole="progressbar" accessibilityLabel={left ? `Banig opens at ${BANIG_PATCHES} sewn patches` : 'Banig is open'} accessibilityValue={{ min: 0, max: BANIG_PATCHES, now: sewn, text: `${sewn} of ${BANIG_PATCHES}` }}
    style={[styles.card, { backgroundColor: C.surface, borderColor: C.ring, boxShadow: `0px 8px 16px -4px ${C.shadow}` }]}>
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
  shadow: { position: 'absolute', left: 5, right: 5, top: 5, bottom: 5, boxShadow: '0px 3px 7px rgba(0,0,0,0.35)' },
  card: { borderRadius: 20, borderWidth: 1, padding: 16, gap: 12 },
  cardText: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  cardTitle: { flexShrink: 1, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  cardCount: { fontSize: 16, lineHeight: 24, fontVariant: ['tabular-nums'] },
  stitches: { flexDirection: 'row', gap: 5 },
  stitch: { flexGrow: 1, flexBasis: 0, height: 8, borderRadius: 4 },
  fill: { height: 8, borderRadius: 4 },
  shine: { position: 'absolute', left: 4, right: 4, top: 1.5, height: 1.5, borderRadius: 0.75, backgroundColor: 'rgba(255,255,255,0.28)' },
});
