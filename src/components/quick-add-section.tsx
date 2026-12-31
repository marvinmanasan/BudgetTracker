import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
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
import { interactionSound } from '../services/feedback';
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
  const { tap, question, close, setPrice, setChip } = useQuickAdd();
  const { symbolFor } = useCategoryIcons();
  const { contentWidth, fontScale } = useResponsive();
  const edit = () => router.push('/quick-adds');
  // Names wrap between words and prices never do. 12 is the padding.
  const longest = Math.max(0, ...(chips ?? []).flatMap(chip => [estimateTextWidth(longestWord([chip.name]), 15, fontScale, true), estimateTextWidth(shortPesos(chip.amountCentavos), 14, fontScale)]));
  const columns = fitColumns({ available: contentWidth, gap: GAP, minItemWidth: longest + 12, max: 3 });
  const width = columnWidth(contentWidth, GAP, columns);
  return <View style={styles.section}>
    <SectionTop title="Quick add"><EndLink title="Edit" accessibilityLabel="Edit quick adds" chevron={false} onPress={edit} /></SectionTop>
    {!chips ? <ReadState loading={loading} error={error} retry={() => void reload()} />
      : !chips.length ? <Chip kind="add" label="Add a quick add" onPress={edit} style={styles.empty} />
        : <View style={styles.chips}>{chips.map(chip => <QuickChip key={chip.id} chip={chip} width={width} {...quickAddTile(chip.name, chip.category, symbolFor)} onTap={tap} />)}</View>}
    {question?.kind === 'price' && <QuickPricePopup key={question.chip.id} chip={question.chip} walletName={question.walletName} onClose={close} onSave={price => setPrice(question.chip, price)} />}
    {question?.kind === 'category' && <QuickAddForm key={question.chip.id} chip={question.chip} chips={chips ?? []} onClose={close} onSave={setChip} />}
  </View>;
});

const QuickChip = memo(function QuickChip({ chip, width, icon, hue, onTap }: { chip: QuickAddChip; width: number; icon: SymbolName; hue: TileHue; onTap: (chip: QuickAddChip) => void }) {
  const { colors: C } = useBulsaLook();
  const price = shortPesos(chip.amountCentavos);
  const label = chip.needsCategory ? `Choose a category for ${chip.name}` : !chip.confirmed ? `Set the price of ${chip.name}` : `Save ${chip.name}, ${price}`;
  return <Press accessibilityRole="button" accessibilityLabel={label} onPress={() => { onTap(chip); interactionSound('tap'); }}
    style={[cardLook(C), styles.chip, { width }]}>
    <HueTile icon={icon} hue={hue} />
    <Text style={[styles.name, { color: C.text }]}>{chip.name}</Text>
    <Text style={[styles.price, { color: C.muted }]}>{price}</Text>
  </Press>;
});

const styles = StyleSheet.create({
  section: { gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  chip: { paddingHorizontal: 6, paddingTop: 10, paddingBottom: 12, alignItems: 'center', gap: 6, borderRadius: SHAPE.tile },
  name: { fontSize: 15, lineHeight: 19, fontWeight: '600', textAlign: 'center' },
  price: { fontSize: 14, lineHeight: 18, textAlign: 'center', fontVariant: ['tabular-nums'] },
  empty: { minHeight: 52 },
});
