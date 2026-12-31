import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { PocketLook } from '../constants/fabrics';
import type { ThemeStyle } from '../lib/preferences';
import type { Share, ShareTone } from '../lib/wallet-shares';

// Stronger than the bills, because a thin bar shows less color.
const CLOTH = { savings: '#F1CA58', ewallet: '#BE98E4' };
export const BAR_COLORS: Record<ThemeStyle, Record<Exclude<ShareTone, 'other'>, string>> = {
  capiz: { cash: '#F5BEA8', savings: '#F3D67E', ewallet: '#A2DEC5' },
  stitched: { cash: '#82AEE5', ...CLOTH }, denim: { cash: '#9CC5F8', ...CLOTH },
};
const END = 5, INNER = 2;

/** How the money is spread over the wallets. Hidden amounts: names only, because a share tells something about money too. */
export const WalletBar = memo(function WalletBar({ shares, hidden, look }: { shares: Share[]; hidden: boolean; look: PocketLook }) {
  const colorOf = (tone: ShareTone) => tone === 'other' ? look.muted : BAR_COLORS[look.style][tone];
  // The pale colors need a dark groove on the two fabrics that are not dark themselves.
  const groove = look.fabric === 'canvas' || look.fabric === 'banig';
  return <View accessible accessibilityRole={hidden ? 'text' : 'image'} accessibilityLabel={shares.map(({ name, percent }) => hidden ? name : `${name} ${percent} percent`).join(', ')} style={styles.part}>
    {hidden ? <View style={styles.plain} /> : <View style={[styles.bar, groove && styles.groove]}>
      {shares.map(({ id, percent, tone }, at) => {
        const left = at ? INNER : END, right = at < shares.length - 1 ? INNER : END;
        return <View key={id} style={{ flexGrow: percent, flexBasis: 0, minWidth: 4, backgroundColor: colorOf(tone), borderTopLeftRadius: left, borderBottomLeftRadius: left, borderTopRightRadius: right, borderBottomRightRadius: right }} />;
      })}
    </View>}
    <View style={styles.names}>
      {shares.map(({ id, name, tone }) => <View key={id} style={styles.name}>
        <View style={[styles.dot, { backgroundColor: colorOf(tone) }, groove && styles.ringed]} />
        <Text style={[styles.text, { color: look.muted }]}>{name}</Text>
      </View>)}
    </View>
  </View>;
});

const styles = StyleSheet.create({
  part: { gap: 8, paddingTop: 16, paddingBottom: 4 },
  bar: { height: 10, flexDirection: 'row', gap: 3 },
  // Lies around the bar, so the bar keeps its place.
  groove: { height: 16, margin: -3, padding: 3, borderRadius: 8, backgroundColor: 'rgba(0,0,0,0.5)' },
  plain: { height: 10, borderRadius: END, backgroundColor: 'rgba(255,255,255,0.26)' },
  names: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 4 },
  name: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  ringed: { width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(0,0,0,0.5)' },
  text: { flexShrink: 1, fontSize: 13, lineHeight: 18, fontWeight: '500' },
});
