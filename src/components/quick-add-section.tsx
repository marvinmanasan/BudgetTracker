import { memo, useEffect, useRef } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { quickAddsResource } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { categoryPlanResource } from '../hooks/use-category-plan';
import { useCurrentDate } from '../hooks/use-current-date';
import { useQuickAdd } from '../hooks/use-quick-add';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { SymbolName } from '../lib/category-icons';
import type { TileHue } from '../constants/bulsa';
import { SHAPE } from '../constants/shape';
import { shortPesos } from '../lib/quick-adds';
import { columnWidth, estimateTextWidth, fitColumns, longestWord } from '../lib/responsive';
import { whenRecordsShown } from '../services/app-lock';
import { interactionSound } from '../services/feedback';
import { takeWidgetChip } from '../services/widget';
import type { QuickAddChip } from '../storage/quick-adds';
import { ReadState } from './bulsa-form';
import { Chip } from './bulsa-ui';
import { cardLook, EndLink, HueTile, Press, quickAddTile, SectionTop } from './overview-parts';
import { QuickAddForm, QuickPricePopup } from './quick-add-popups';

const GAP = 10;

/** The chips that save an expense in one tap. */
export const QuickAddSection = memo(function QuickAddSection() {
  const router = useSafeRouter();
  const { data: chips, loading, error, reload } = useSharedResource(quickAddsResource);
  // Read before the first tap, so the message can say which limit was passed.
  useSharedResource(categoryPlanResource(useCurrentDate().slice(0, 7)));
  const { tap, hold, question, close, setPrice, saveOnce, setChip } = useQuickAdd();
  const { symbolFor } = useCategoryIcons();
  const { contentWidth, fontScale } = useResponsive();
  // A chip of the home screen widget that needs an answer, or App Lock, opens Bulsa and asks here.
  const latest = useRef({ chips, hold });
  useEffect(() => { latest.current = { chips, hold }; });
  const ready = !!chips;
  useEffect(() => {
    if (!ready) return;
    const look = () => void takeWidgetChip().then(async id => {
      if (!id) return;
      await whenRecordsShown();
      const chip = latest.current.chips?.find(item => item.id === id);
      if (chip) latest.current.hold(chip);
    });
    look();
    const watch = AppState.addEventListener('change', state => { if (state === 'active') look(); });
    return () => watch.remove();
  }, [ready]);
  const edit = () => router.push('/quick-adds');
  // Names wrap between words and prices never do. 12 is the padding.
  const longest = Math.max(0, ...(chips ?? []).flatMap(chip => [estimateTextWidth(longestWord([chip.name]), 15, fontScale, true), estimateTextWidth(shortPesos(chip.amountCentavos), 14, fontScale)]));
  const columns = fitColumns({ available: contentWidth, gap: GAP, minItemWidth: longest + 12, max: 3 });
  const width = columnWidth(contentWidth, GAP, columns);
  return <View style={styles.section}>
    <SectionTop title="Quick add"><EndLink title="Edit" accessibilityLabel="Edit quick adds" chevron={false} onPress={edit} /></SectionTop>
    {!chips ? <ReadState loading={loading} error={error} retry={() => void reload()} />
      : !chips.length ? <Chip kind="add" label="Add a quick add" onPress={edit} style={styles.empty} />
        : <View style={styles.chips}>{chips.map(chip => <QuickChip key={chip.id} chip={chip} width={width} {...quickAddTile(chip.name, chip.category, symbolFor)} onTap={tap} onHold={hold} />)}</View>}
    {question?.kind === 'price' && <QuickPricePopup key={question.chip.id} chip={question.chip} walletName={question.walletName} onClose={close} onSave={price => setPrice(question.chip, price)} />}
    {question?.kind === 'once' && <QuickPricePopup once key={question.chip.id} chip={question.chip} walletName={question.walletName} onClose={close} onSave={price => saveOnce(question.chip, price)} />}
    {question?.kind === 'category' && <QuickAddForm key={question.chip.id} chip={question.chip} chips={chips ?? []} onClose={close} onSave={setChip} />}
  </View>;
});

const QuickChip = memo(function QuickChip({ chip, width, icon, hue, onTap, onHold }: { chip: QuickAddChip; width: number; icon: SymbolName; hue: TileHue; onTap: (chip: QuickAddChip) => void; onHold: (chip: QuickAddChip) => void }) {
  const { colors: C } = useBulsaLook();
  const price = shortPesos(chip.amountCentavos);
  const label = chip.needsCategory ? `Choose a category for ${chip.name}` : !chip.confirmed ? `Set the price of ${chip.name}` : `Save ${chip.name}, ${price}`;
  return <Press accessibilityRole="button" accessibilityLabel={label} accessibilityHint={chip.confirmed && !chip.needsCategory ? 'Hold to use another price once.' : undefined} onLongPress={() => { onHold(chip); interactionSound('open'); }} onPress={() => { onTap(chip); interactionSound('tap'); }}
    style={[cardLook(C), styles.chip, { width }]}>
    <HueTile icon={icon} hue={hue} size={36} />
    <View>
      <Text style={[styles.name, { color: C.text }]}>{chip.name}</Text>
      <Text style={[styles.price, { color: C.muted }]}>{price}</Text>
    </View>
  </Press>;
});

const styles = StyleSheet.create({
  section: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  chip: { paddingHorizontal: 6, paddingTop: 9, paddingBottom: 9, alignItems: 'center', gap: 5, borderRadius: SHAPE.tile },
  name: { fontSize: 15, lineHeight: 19, fontWeight: '600', textAlign: 'center' },
  price: { fontSize: 14, lineHeight: 18, textAlign: 'center', fontVariant: ['tabular-nums'] },
  empty: { minHeight: 52 },
});
