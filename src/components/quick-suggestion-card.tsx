import { memo, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CARD_PADDING, SHAPE } from '../constants/shape';
import { quickAddsResource, showSaved } from '../hooks/daily-store';
import { amountText, useMoneyHidden } from '../hooks/money-privacy';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { choicesResource } from '../hooks/use-choices';
import { useCurrentDate } from '../hooks/use-current-date';
import { PRESET_CHOICES } from '../lib/choices';
import { newRecordId } from '../lib/form-money';
import { shiftLimitDate } from '../lib/spending-limits';
import { MAX_SUGGESTIONS_SEEN, quickSuggestion } from '../lib/quick-suggestion';
import { feedback } from '../services/feedback';
import { addQuickAdd } from '../storage/quick-adds';
import type { Transaction } from '../types/transaction';
import { cardLook, EndLink } from './overview-parts';

const DAYS = 60;

/** Offers a quick add for an expense that keeps coming back. Shown only while there is one to offer. */
export const QuickSuggestionCard = memo(function QuickSuggestionCard({ transactions }: { transactions: readonly Transaction[] }) {
  const { colors: C, preferences: { quickSuggestionsSeen }, save } = useBulsaTheme();
  const { data: chips } = useSharedResource(quickAddsResource), { data: custom } = useSharedResource(choicesResource('expense'));
  const today = useCurrentDate(), hidden = useMoneyHidden();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const offer = useMemo(() => chips && custom ? quickSuggestion({
    transactions, chips, seen: quickSuggestionsSeen ?? [], from: shiftLimitDate(today, -DAYS),
    categories: new Set([...PRESET_CHOICES.expense, ...custom.map(item => item.name)]),
  }) : null, [transactions, chips, custom, quickSuggestionsSeen, today]);
  if (!offer) return null;
  const { key, name, category, amountCentavos } = offer;
  const run = async (work: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true); setError('');
    try { await work(); } catch (cause) { feedback('error'); setError(cause instanceof Error ? cause.message : 'Could not save. Try again.'); } finally { setBusy(false); }
  };
  const add = () => run(async () => { showSaved(quickAddsResource, await addQuickAdd({ id: newRecordId('quick'), name, category, amountCentavos })); feedback('success'); });
  const close = () => run(async () => { if (!await save({ quickSuggestionsSeen: [...(quickSuggestionsSeen ?? []), key].slice(-MAX_SUGGESTIONS_SEEN) })) throw new Error('Could not save. Try again.'); });
  return <View style={[cardLook(C), styles.card]}>
    <Text style={[styles.words, { color: C.text }]}>Add <Text style={styles.strong}>{name} {amountText(amountCentavos, hidden)}</Text> to Quick add?</Text>
    <View style={styles.links}>
      <EndLink title="Not now" accessibilityLabel={`Do not add ${name} to Quick add`} chevron={false} onPress={() => void close()} />
      <EndLink title="Add" accessibilityLabel={`Add ${name} to Quick add`} chevron={false} onPress={() => void add()} />
    </View>
    {!!error && <Text accessibilityLiveRegion="polite" style={[styles.error, { color: C.warning }]}>{error}</Text>}
  </View>;
});

const styles = StyleSheet.create({
  card: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', justifyContent: 'space-between', columnGap: 12, minHeight: 52, paddingLeft: CARD_PADDING, paddingRight: 12, paddingVertical: 2, borderRadius: SHAPE.tile },
  words: { flexShrink: 1, flexGrow: 1, flexBasis: 180, fontSize: 15, lineHeight: 20, paddingVertical: 8 },
  strong: { fontWeight: '600' },
  links: { flexDirection: 'row', marginLeft: 'auto', gap: 4 },
  error: { width: '100%', fontSize: 14, lineHeight: 20, paddingBottom: 8 },
});
