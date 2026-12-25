import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { quickAddsResource } from '../hooks/daily-store';
import { HIDDEN_AMOUNT, useMoneyHidden } from '../hooks/money-privacy';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { categoryPlanResource } from '../hooks/use-category-plan';
import { useCurrentDate } from '../hooks/use-current-date';
import { useQuickAdd } from '../hooks/use-quick-add';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import type { SymbolName } from '../lib/category-icons';
import type { TileHue } from '../constants/bulsa';
import { Motion } from '../constants/motion';
import { shortPesos } from '../lib/quick-adds';
import { columnWidth, estimateTextWidth, fitColumns } from '../lib/responsive';
import { interactionSound } from '../services/feedback';
import type { QuickAddChip } from '../storage/quick-adds';
import { ReadState } from './bulsa-form';
import { Chip } from './bulsa-ui';
import { cardLook, EndLink, HueTile, quickAddTile, SectionTop } from './overview-parts';
import { QuickAddForm, QuickPricePopup } from './quick-add-popups';

const GAP = 12;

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
  // The tile (32, growing to 48), the gap and the padding, beside the longest name or price.
  const texts = (chips ?? []).flatMap(chip => [chip.name, shortPesos(chip.amountCentavos)]);
  const longest = Math.max(0, ...texts.map(text => estimateTextWidth(text, 14, fontScale, true)));
  const columns = fitColumns({ available: contentWidth, gap: GAP, minItemWidth: Math.min(longest, 160 * fontScale) + 32 * Math.min(1.5, fontScale) + 24, max: 3 });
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
  const { colors: C } = useBulsaTheme();
  const hidden = useMoneyHidden();
  const price = shortPesos(chip.amountCentavos);
  const label = chip.needsCategory ? `Choose a category for ${chip.name}` : !chip.confirmed ? `Set the price of ${chip.name}` : hidden ? `Save ${chip.name}` : `Save ${chip.name}, ${price}`;
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { onTap(chip); interactionSound('tap'); }}
    style={({ pressed }) => [cardLook(C), styles.chip, { width }, pressed && Motion.pressWide.look]}>
    <HueTile icon={icon} hue={hue} size={32} />
    <View style={styles.words}>
      <Text numberOfLines={2} style={[styles.name, { color: C.text }]}>{chip.name}</Text>
      <Text style={[styles.price, { color: C.muted }]}>{hidden ? HIDDEN_AMOUNT : price}</Text>
    </View>
  </Pressable>;
});

const styles = StyleSheet.create({
  section: { gap: 16, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  chip: { minHeight: 60, paddingHorizontal: 8, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16 },
  words: { flex: 1, minWidth: 0 },
  name: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  price: { fontSize: 14, lineHeight: 20, fontVariant: ['tabular-nums'] },
  empty: { minHeight: 52 },
});
