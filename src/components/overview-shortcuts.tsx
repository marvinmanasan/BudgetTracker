import type { Href } from 'expo-router';
import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { TileHue } from '../constants/bulsa';
import { patchesResource, noSpendResource } from '../hooks/daily-store';
import { HIDDEN_AMOUNT, useMoneyHidden } from '../hooks/money-privacy';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCurrentDate } from '../hooks/use-current-date';
import { usePayday } from '../hooks/use-payday';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useSavings } from '../hooks/use-savings';
import type { SymbolName } from '../lib/category-icons';
import { wrapMonths } from '../lib/month-wrap';
import { alkansyaLine, patchesLine, wrapLine } from '../lib/overview';
import { withInteractionSound } from '../services/feedback';
import type { Ledger } from '../types/wallet';
import { BulsaSymbol } from './bulsa-symbol';
import { Icons } from './bulsa-ui';
import { cardLook, DailyIcons, HueTile } from './overview-parts';

// Four doors to the daily extras. Each row reads its own records, so one that changes redraws alone.

function Row({ icon, hue, title, status, spoken, route, first = false }: { icon: SymbolName; hue: TileHue; title: string; status: string; spoken?: string; route: string; first?: boolean }) {
  const router = useSafeRouter();
  const { colors: C } = useBulsaTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={[title, spoken ?? status].filter(Boolean).join('. ')} onPress={withInteractionSound(() => router.push(route as Href), 'open')}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <HueTile icon={icon} hue={hue} />
    <View style={styles.words}>
      <Text style={[styles.title, { color: C.text }]}>{title}</Text>
      <Text style={[styles.status, { color: C.muted }]}>{status}</Text>
    </View>
    <BulsaSymbol name={Icons.chevron} size={20} tintColor={C.muted} accessible={false} style={styles.chevron} />
    {!first && <View style={[styles.line, { backgroundColor: C.track }]} />}
  </Pressable>;
}

const WrapRow = memo(function WrapRow({ data }: { data: Ledger }) {
  const today = useCurrentDate(), { lastWrapOpened } = useBulsaTheme().preferences;
  const contributions = useSavings().data?.contributions, { data: noSpendDays } = useSharedResource(noSpendResource);
  const months = useMemo(() => wrapMonths({ data, contributions: contributions ?? [], noSpendDays: noSpendDays ?? [], today }), [data, contributions, noSpendDays, today]);
  return <Row first icon={DailyIcons.wrap} hue="gold" {...wrapLine(months, today, lastWrapOpened ?? null)} route="/month-wrap" />;
});

const SahodRow = memo(function SahodRow() {
  const hidden = useMoneyHidden(), { plan, loaded, view } = usePayday(), sahod = view?.until;
  // On a low day the whole card is at the top instead.
  if (sahod?.showFirst) return null;
  const row = { icon: DailyIcons.payday, hue: 'orange', title: 'Until sahod' } as const;
  if (!plan) return <Row {...row} status={loaded ? 'Set your payday' : ''} route="/payday-setup" />;
  if (!sahod) return <Row {...row} status="" route="/payday" />;
  if (sahod.state === 'past') return <Row {...row} status={sahod.countText} route="/payday-setup" />;
  if (sahod.state === 'today') return <Row {...row} status={sahod.countText} route="/payday" />;
  return <Row {...row} status={hidden ? `${HIDDEN_AMOUNT} a day` : sahod.perDayText} spoken={hidden ? 'Amount hidden' : undefined} route="/payday" />;
});

const AlkansyaRow = memo(function AlkansyaRow() {
  const { data } = useSavings();
  return <Row icon={DailyIcons.alkansya} hue="green" title="Alkansya" status={data ? alkansyaLine(data) : ''} route="/savings" />;
});

const PatchesRow = memo(function PatchesRow() {
  const { data } = useSharedResource(patchesResource);
  return <Row icon={DailyIcons.patches} hue="plum" title="Patches" status={data ? patchesLine(data) : ''} route="/patches" />;
});

export const OverviewShortcuts = memo(function OverviewShortcuts({ data }: { data: Ledger }) {
  const { colors: C } = useBulsaTheme();
  return <View style={[cardLook(C), styles.card]}>
    <WrapRow data={data} /><SahodRow /><AlkansyaRow /><PatchesRow />
  </View>;
});

const styles = StyleSheet.create({
  card: { paddingHorizontal: 16 },
  row: { minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  pressed: { opacity: 0.7 },
  // The status goes under the title when both do not fit on one line.
  words: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12 },
  title: { flexGrow: 1, fontSize: 16, lineHeight: 24, fontWeight: '600' },
  status: { fontSize: 14, lineHeight: 20 },
  chevron: { marginRight: -7 },
  line: { position: 'absolute', top: 0, left: 52, right: 0, height: 1 },
});
