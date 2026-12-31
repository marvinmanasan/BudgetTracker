import { memo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { buttonShadow } from '../constants/raised';
import { CARD_PADDING, SHAPE } from '../constants/shape';
import { amountText, HIDDEN_AMOUNT, HIDDEN_LABEL, useMoneyHidden } from '../hooks/money-privacy';
import { useBulsaLook, useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { formatCentavos, shortPesos } from '../lib/money';
import { estimateTextWidth } from '../lib/responsive';
import { withInteractionSound } from '../services/feedback';
import { BulsaSymbol } from './bulsa-symbol';
import { Chip, IconTile, Icons, walletIdIcon, type SymbolName } from './bulsa-ui';
import { amountEm, MoneyText } from './money-text';
import { Press, useAmountFont } from './overview-parts';

type WalletRowProps = {
  id: string; name: string; balanceCentavos: number; configured: boolean; included: boolean; hidden: boolean; first: boolean;
  /** Its low amount while it is under it. */
  lowCentavos?: number | null;
  /** Only in the list of hidden wallets. */
  onRestore?: (id: string) => void; busy: boolean;
};

const TILE = 44, SIDES = 2 * CARD_PADDING;
const OPEN_LIST: SymbolName = { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' }, CLOSE_LIST: SymbolName = { ios: 'chevron.up', android: 'keyboard_arrow_up', web: 'keyboard_arrow_up' };

/** One wallet. Its props are plain values, so a saved record redraws only the wallet it changed, and hiding money only the amounts. */
export const WalletRow = memo(function WalletRow({ id, name, balanceCentavos, configured, included, hidden, first, lowCentavos = null, onRestore, busy }: WalletRowProps) {
  const router = useSafeRouter();
  const { colors: C, preferences } = useBulsaTheme();
  const secret = useMoneyHidden(), font = useAmountFont();
  const { fontScale, contentWidth } = useResponsive();
  // The Restore chip lines up under the name: the tile (it grows with the font setting) and the gap.
  const indent = Math.ceil(TILE * Math.min(1.5, fontScale)) + 12;
  // Room the tile and the longest word need. Set balance stays on the same line when the rest fits it.
  const nameBasis = indent + 4 + Math.max(...name.split(/\s+/).map(word => estimateTextWidth(word, 16, fontScale, true)));
  // The amount goes under the name when large text leaves no room for both.
  const under = configured && nameBasis + amountEm(secret ? HIDDEN_AMOUNT : formatCentavos(balanceCentavos), font) * 16 * fontScale + 24 > contentWidth - SIDES;
  const amount = configured && <MoneyText centavos={balanceCentavos} hidden={secret} font={font} color={balanceCentavos < 0 && !secret ? C.warning : C.text} maxWidth={under ? contentWidth - SIDES - indent : contentWidth / 2} shift={preferences.themeStyle === 'denim' ? 0 : -1} />;
  const balance = configured ? `${secret ? HIDDEN_LABEL : amountText(balanceCentavos, false)} recorded balance` : 'Starting balance not set';
  const low = lowCentavos === null ? '' : secret ? 'Low' : `Below ${shortPesos(lowCentavos)}`;
  return <>
    {!first && <View style={[styles.divider, { marginLeft: CARD_PADDING + indent, backgroundColor: C.track }]} />}
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open ${name}. ${balance}. ${low ? `${low}. ` : ''}${included ? 'Included in' : 'Excluded from'} Total Budget${hidden ? '. Hidden' : ''}`} accessibilityHint="View activity, adjust balance or manage this wallet."
        onPress={withInteractionSound(() => router.push({ pathname: '/wallets/[id]', params: { id } }), 'open')} style={({ pressed }) => [styles.open, !configured && { flexBasis: nameBasis, minWidth: Math.min(nameBasis, contentWidth - SIDES) }, pressed && styles.pressed]}>
        <IconTile icon={walletIdIcon(id)} size={TILE} />
        <View style={styles.words}>
          <Text style={[styles.name, { color: C.text }]}>{name}</Text>
          {under && amount}
          {!!low && <View style={styles.low}>
            <BulsaSymbol filled name={Icons.low} size={16} tintColor={C.warning} accessible={false} />
            <Text style={[styles.note, styles.lowText, { color: C.warning }]}>{low}</Text>
          </View>}
          {!included && <Text style={[styles.note, { color: C.muted }]}>Not included</Text>}
          {hidden && <Text style={[styles.note, { color: C.muted }]}>Hidden from new entries</Text>}
        </View>
        {!under && amount}
      </Pressable>
      {!configured && <Pressable accessibilityRole="button" accessibilityLabel={`Set Starting Balance For ${name}`} onPress={withInteractionSound(() => router.push({ pathname: '/wallets/[id]', params: { id, setup: 'entry' } }), 'open')}
        style={({ pressed }) => [styles.setup, pressed && styles.pressed]}>
        <Text style={[styles.setupText, { color: C.accent }]}>Set balance</Text>
      </Pressable>}
      {onRestore && <View style={[styles.restore, { paddingLeft: indent }]}>
        <Chip kind="value" icon={Icons.show} label="Restore Wallet" accessibilityLabel={`Restore ${name}`} disabled={busy} onPress={() => onRestore(id)} />
      </View>}
    </View>
  </>;
});

/** The wallets without a balance, in one row until it is opened. */
export function UnusedWallets({ names, open, onPress, children }: { names: readonly string[]; open: boolean; onPress: () => void; children: ReactNode }) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  const box = Math.ceil(TILE * Math.min(1.5, fontScale)), title = `${names.length} wallets not set up`;
  return <>
    <View style={[styles.divider, { marginLeft: CARD_PADDING + box + 12, backgroundColor: C.track }]} />
    <Pressable accessibilityRole="button" accessibilityLabel={`${title}. ${names.join(', ')}`} accessibilityState={{ expanded: open }} onPress={withInteractionSound(onPress, 'toggle')} style={({ pressed }) => [styles.unused, pressed && styles.pressed]}>
      <View style={[styles.dashed, { width: box, height: box, borderRadius: box / 2, borderColor: C.outline }]}><BulsaSymbol name={Icons.plus} size={22} tintColor={C.accent} accessible={false} /></View>
      <View style={styles.words}>
        <Text style={[styles.name, { color: C.text }]}>{title}</Text>
        <Text numberOfLines={open ? undefined : 1} style={[styles.note, { color: C.muted }]}>{names.join(', ')}</Text>
      </View>
      <BulsaSymbol name={open ? CLOSE_LIST : OPEN_LIST} size={24} tintColor={C.muted} accessible={false} />
    </Pressable>
    {open && children}
  </>;
}

/** On the pocket, beside its caption. */
export function AdjustButton({ onPress }: { onPress: () => void }) {
  const { colors: C } = useBulsaLook();
  return <Press accessibilityRole="button" accessibilityLabel="Adjust Total Budget" hitSlop={2} onPress={withInteractionSound(onPress, 'open')}
    style={[styles.adjust, { backgroundColor: C.tag, boxShadow: buttonShadow(C) }]}>
    <BulsaSymbol name={Icons.edit} size={20} tintColor={C.tagIcon} accessible={false} />
    <Text style={[styles.adjustText, { color: C.onTag }]}>Adjust</Text>
  </Press>;
}

const styles = StyleSheet.create({
  // Lies on the row above, so every row stays 64.
  divider: { height: 1, marginTop: -1, marginRight: CARD_PADDING },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, paddingHorizontal: CARD_PADDING },
  open: { flexGrow: 1, flexShrink: 1, flexBasis: 180, minWidth: 0, minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  words: { flex: 1, minWidth: 0 },
  unused: { minHeight: 64, paddingVertical: 10, paddingHorizontal: CARD_PADDING, flexDirection: 'row', alignItems: 'center', gap: 12 },
  dashed: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 16, lineHeight: 24, fontWeight: '600' },
  note: { fontSize: 14, lineHeight: 20 },
  low: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  lowText: { flexShrink: 1, fontWeight: '600' },
  setup: { marginLeft: 'auto', minWidth: 48, minHeight: 48, justifyContent: 'center' },
  setupText: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  restore: { width: '100%', paddingBottom: 12, flexDirection: 'row' },
  pressed: { opacity: 0.7 },
  adjust: { marginLeft: 'auto', minHeight: 44, paddingHorizontal: 16, paddingVertical: 6, borderRadius: SHAPE.pill, flexDirection: 'row', alignItems: 'center', gap: 8 },
  adjustText: { fontSize: 16, lineHeight: 24, fontWeight: '500' },
});
