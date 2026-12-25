import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BackButton, ReadState, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { Chip } from '../components/bulsa-ui';
import { cardLook } from '../components/overview-parts';
import { QuickAddRow, useRowHeights } from '../components/quick-add-list';
import { QuickAddForm } from '../components/quick-add-popups';
import { UndoMessage } from '../components/undo-message';
import { quickAddsResource, showSaved } from '../hooks/daily-store';
import { useSharedResource } from '../hooks/shared-data';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { afterUndoTime } from '../hooks/use-quick-add';
import { heldOrder, rowTops, steppedOrder } from '../lib/overview';
import { MAX_QUICK_ADDS } from '../lib/quick-adds';
import { feedback } from '../services/feedback';
import { addQuickAdd, removeQuickAdd, reorderQuickAdds, updateQuickAdd, type QuickAddChip, type QuickAddInput } from '../storage/quick-adds';

const messageOf = (cause: unknown) => cause instanceof Error ? cause.message : 'Could not save. Try again.';

/** Add, change, order and remove the quick adds. */
export default function QuickAdds() {
  const ui = useUI(), insets = useSafeAreaInsets();
  const { colors: C } = useBulsaTheme();
  const { data, loading, error, reload } = useSharedResource(quickAddsResource);
  const { stacked, row, heightOf } = useRowHeights();
  const [form, setForm] = useState<{ chip: QuickAddChip | null } | null>(null);
  const [held, setHeld] = useState<string | null>(null);
  /** The order on screen until the saved one is read back. */
  const [order, setOrder] = useState<string[] | null>(null);
  // A removed chip is only out of sight until its Undo is over. Undo then brings back exactly what
  // was there, also a starter chip that still asks for its price.
  const [removed, setRemoved] = useState<QuickAddChip | null>(null);
  const waiting = useRef<{ chip: QuickAddChip; stop: () => void } | null>(null);
  const [problem, setProblem] = useState('');

  const chips = (data ?? []).filter(chip => chip.id !== removed?.id);
  const byId = new Map(chips.map(chip => [chip.id, chip]));
  const ids = [...(order ?? []).filter(id => byId.has(id)), ...chips.map(chip => chip.id).filter(id => !order?.includes(id))];
  const heightFor = (id: string) => heightOf(byId.get(id));
  const { tops, total } = rowTops(ids, heightFor);

  async function finishRemoval() {
    const now = waiting.current;
    if (!now) return;
    waiting.current = null;
    now.stop();
    try { showSaved(quickAddsResource, await removeQuickAdd(now.chip.id)); }
    catch { feedback('error'); setProblem(`${now.chip.name} was not removed. Try again.`); }
    setRemoved(chip => chip === now.chip ? null : chip);
  }
  // Leaving the screen ends the Undo.
  useEffect(() => () => {
    const now = waiting.current;
    waiting.current = null;
    now?.stop();
    if (now) void removeQuickAdd(now.chip.id).then(saved => showSaved(quickAddsResource, saved)).catch(() => {});
  }, []);
  async function remove(chip: QuickAddChip) {
    setProblem('');
    await finishRemoval();
    waiting.current = { chip, stop: afterUndoTime(() => void finishRemoval()) };
    setRemoved(chip);
  }
  function undoRemoval() {
    waiting.current?.stop();
    waiting.current = null;
    setRemoved(null);
  }
  async function saveOrder(next: string[]) {
    if (next.join() === chips.map(chip => chip.id).join()) { setOrder(null); return; }
    setOrder(next);
    setProblem('');
    try {
      await finishRemoval();
      showSaved(quickAddsResource, await reorderQuickAdds(next));
    } catch (cause) { feedback('error'); setProblem(messageOf(cause)); }
    // A newer order is still being saved.
    setOrder(now => now === next ? null : now);
  }
  function hold(id: string, top: number) {
    const next = heldOrder(ids, id, top, heightFor);
    if (held !== id) setHeld(id);
    if (next.join() === ids.join()) return;
    if (held) feedback('selection');
    setOrder(next);
  }
  function step(chip: QuickAddChip, by: 1 | -1) {
    const next = steppedOrder(ids, chip.id, by);
    AccessibilityInfo.announceForAccessibility(`${chip.name} is now ${next.indexOf(chip.id) + 1} of ${next.length}.`);
    void saveOrder(next);
  }
  async function save(input: QuickAddInput) {
    // Its name and its place are free once it is really gone.
    await finishRemoval();
    showSaved(quickAddsResource, await (form?.chip ? updateQuickAdd : addQuickAdd)(input));
    feedback('success');
    setForm(null);
  }
  const full = chips.length >= MAX_QUICK_ADDS;
  return <View style={styles.screen}><BulsaScreen header={<BackButton />}>
    <View>
      <Text accessibilityRole="header" style={ui.title}>Quick add</Text>
      <Text style={[styles.small, { color: C.muted }]}>One tap saves the expense. Drag the dots to reorder.</Text>
    </View>
    {!data ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <>
      {chips.length > 0 && <View style={[cardLook(C), { height: total }]}>
        {/* Always in the saved order, so that a row is moved and never drawn anew. */}
        {chips.map(chip => <QuickAddRow key={chip.id} chip={chip} top={tops.get(chip.id)!} lowest={total - heightOf(chip)} place={`${ids.indexOf(chip.id) + 1} of ${ids.length}`} first={ids[0] === chip.id}
          held={held === chip.id} stacked={stacked} height={heightOf(chip)} rowHeight={row} disabled={held !== null && held !== chip.id}
          onEdit={item => { setProblem(''); setForm({ chip: item }); }} onRemove={item => void remove(item)} onHold={hold} onDrop={() => { setHeld(null); void saveOrder(ids); }} onStep={step} />)}
      </View>}
      {!!problem && <Text accessibilityLiveRegion="polite" style={ui.error}>{problem}</Text>}
      <View style={styles.more}>
        <Chip kind="add" label="New quick add" disabled={full} style={styles.add} onPress={() => { setProblem(''); setForm({ chip: null }); }} />
        <Text style={[styles.small, { color: C.muted }]}>{chips.length} of {MAX_QUICK_ADDS} used{full ? '. Remove one to add another.' : ''}</Text>
      </View>
    </>}
    {form && <QuickAddForm key={form.chip?.id ?? 'new'} chip={form.chip} chips={chips} onClose={() => setForm(null)} onSave={save} />}
  </BulsaScreen>
    <UndoMessage message={removed ? `${removed.name} removed.` : ''} bottom={insets.bottom + 24} onUndo={undoRemoval} />
  </View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  more: { gap: 8 },
  small: { fontSize: 14, lineHeight: 20 },
  add: { minHeight: 52 },
});
