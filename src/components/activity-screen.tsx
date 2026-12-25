import { interactionSound, typingSound, withInteractionSound } from '../services/feedback';
import { MoneyReview } from '@/components/money-review';
import { previewSelectedDeletion } from '@/lib/selected-deletion';
import { deleteSelectedTransactions } from '@/storage/selected-deletion';
import { CenteredPopup } from '@/components/centered-popup';
import { useBulsaLook } from '@/hooks/use-bulsa-theme';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSafeRouter } from '@/hooks/use-safe-router';
import { createContext, memo, useCallback, useContext, useDeferredValue, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, SectionList, Text, TextInput, View, type SectionListRenderItemInfo } from 'react-native';
import { BulsaScreen } from '@/components/bulsa-screen';
import { BulsaButton } from '@/components/bulsa-button';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import { Chip, IconTile, Icons, walletIcon, type SymbolName } from '@/components/bulsa-ui';
import { BackButton, ReadState, RefreshError, useUI } from '@/components/bulsa-form';
import { ActivityAmount } from '@/components/activity-amount';
import { useLedger, useSaveAction } from '@/hooks/use-ledger';
import { useCategoryIcons } from '@/hooks/use-category-icons';
import { useCurrentDate } from '@/hooks/use-current-date';
import { useResponsive } from '@/hooks/use-responsive';
import { activitySections, filterActivityList, type ActivityFilters, type ActivityRow, type ActivitySection } from '@/lib/activity';
import { ActivityFilterPanel, ADJUSTMENT_ICON, RECORD_TYPES } from '@/components/activity-filters';
import { ActivityDoors } from '@/components/activity-doors';
import { ActivityCategoryBreakdown } from '@/components/activity-category-breakdown';
import { useTransactionUndo } from '@/hooks/use-transaction-undo';
import { UndoNotice } from '@/components/undo-notice';
import { raised } from '@/components/flow-parts';

import { formatCentavos } from '@/lib/money';
import { stackRecordRow } from '@/lib/responsive';
import { displayDate, monthName } from '@/lib/display-date';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "Today · Dec 10" for today, "Dec 4" for other days this year, "Dec 4, 2025" for older years.
function sectionLabel(date: string, today: string) {
  const short = `${SHORT_MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;
  if (date === today) return `Today · ${short}`;
  return date.slice(0, 4) === today.slice(0, 4) ? short : `${short}, ${date.slice(0, 4)}`;
}
// Expense and income rows show the wallet (the icon and colour already say the type); others keep their detail.
function rowDetail(item: ActivityRow) {
  return item.type === 'expense' || item.type === 'income' ? item.fields.find(field => field.label === 'Wallet')?.value ?? item.detail : item.detail;
}
// Expenses among a day's listed records; with filters on, only the matching ones are listed and counted.
function daySpent(rows: ActivityRow[]) {
  return rows.reduce((sum, row) => row.type === 'expense' ? sum + Math.abs(row.amount) : sum, 0);
}

// One record. Memoized, with props that stay the same while others are selected or searched for,
// so a tap redraws the tapped row and not every row on the screen.
const RecordRow = memo(function RecordRow({ item, first, last, selecting, selected, blocked, symbolFor, onOpen, onToggle }: {
  item: ActivityRow; first: boolean; last: boolean; selecting: boolean; selected: boolean; blocked: boolean;
  symbolFor: (name: string) => SymbolName; onOpen: (key: string) => void; onToggle: (key: string) => void;
}) {
  const { colors: C } = useBulsaLook();
  const eligible = item.type === 'expense' || item.type === 'income';
  const icon = eligible ? symbolFor(item.title) : item.type === 'transfer' ? Icons.transfer : item.type === 'opening' ? Icons.wallet : ADJUSTMENT_ICON;
  // Normal: one card per day with dividers. Select mode: separate cards, selected = 2px accent.
  // The edge is drawn with borders on each row: a shadow per row would slow long lists down.
  const frame = selecting
    ? { borderRadius: 16, borderWidth: selected ? 2 : 1, borderColor: selected ? C.accent : C.ring, backgroundColor: selected ? C.selected : C.surface, paddingHorizontal: selected ? 11 : 12 }
    : { backgroundColor: C.surface, borderColor: C.ring, borderLeftWidth: 1, borderRightWidth: 1, borderTopWidth: first ? 1 : 0, borderBottomWidth: last ? 1 : 0, paddingHorizontal: 15, paddingTop: first ? 4 : 0, paddingBottom: last ? 4 : 0, borderTopLeftRadius: first ? 20 : 0, borderTopRightRadius: first ? 20 : 0, borderBottomLeftRadius: last ? 20 : 0, borderBottomRightRadius: last ? 20 : 0 };
  const { width, fontScale } = useResponsive();
  const stack = stackRecordRow(width, fontScale, selecting);
  const lead = <>
    {selecting && (eligible
      ? <View style={{ width: 24, height: 24, borderRadius: 12, borderWidth: selected ? 0 : 2, borderColor: C.muted, backgroundColor: selected ? C.accent : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{selected && <BulsaSymbol name={Icons.check} size={16} tintColor={C.onAccent} accessible={false} />}</View>
      : <View style={{ width: 24 }} />)}
    <IconTile icon={icon} />
  </>;
  // The line between two records starts under the text, past the icon tile and its gap.
  const inset = 15 + (stack ? 0 : Math.ceil(40 * Math.min(1.5, fontScale)) + 12);
  return <View style={frame}>{!selecting && !first && <View style={{ position: 'absolute', top: 0, left: inset, right: 15, height: 1, backgroundColor: C.track }} />}<Pressable
    accessibilityRole={selecting && eligible ? 'checkbox' : 'button'}
    accessibilityLabel={`${item.title}, ${item.detail}, ${item.timeLabel}, ${formatCentavos(item.amount)}`}
    accessibilityState={{ checked: selecting && eligible ? selected : undefined, disabled: blocked || (selecting && !eligible) }}
    accessibilityHint={selecting ? (eligible ? 'Select or deselect this record' : 'Only expenses and income can be selected') : 'Opens record details. Touch and hold expenses or income to select.'}
    disabled={blocked || (selecting && !eligible)}
    onLongPress={eligible ? () => onToggle(item.key) : undefined}
    onPress={() => { if (selecting) onToggle(item.key); else onOpen(item.key); }}
    style={({ pressed }) => ({ minHeight: 64, paddingVertical: selecting && selected ? 9 : 10, flexDirection: stack ? 'column' : 'row', alignItems: stack ? 'stretch' : 'center', gap: stack ? 4 : 12, opacity: pressed || (selecting && !eligible) ? 0.65 : 1 })}
  >
    {stack ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      {lead}
      <View style={{ flex: 1, minWidth: 0, alignItems: 'flex-end' }}><ActivityAmount item={item} plain={selected} wide /></View>
    </View> : lead}
    <View style={stack ? undefined : { flex: 1, minWidth: 0 }}>
      <Text style={{ fontSize: 16, lineHeight: 24, fontWeight: '600', color: C.text }}>{item.title}</Text>
      <Text style={{ fontSize: 14, lineHeight: 20, color: selected ? C.text : C.muted }}>{rowDetail(item)} · <Text>{item.timeLabel.replace(/^Saved at /, '')}</Text></Text>
    </View>
    {!stack && <ActivityAmount item={item} plain={selected} />}
  </Pressable></View>;
});

const RowGap = () => <View style={{ height: 8 }} />;

// Icon + label button used for Filters, Select and the selection bar. tone: soft (secondary), danger (delete), text (link).
function ActionButton({ title, icon, badge = 0, onPress, disabled = false, tone = 'soft', grow = false, accessibilityLabel }: {
  title: string; icon?: SymbolName; badge?: number; onPress: () => void; disabled?: boolean; tone?: 'soft' | 'danger' | 'text'; grow?: boolean; accessibilityLabel?: string;
}) {
  const { colors: C } = useBulsaLook();
  const { fontScale } = useResponsive();
  const color = tone === 'danger' ? C.warning : C.accent;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({
      // Equal halves when both fit; at large font sizes each button takes its own line instead of splitting words.
      ...(grow ? { flexGrow: 1, flexBasis: 140 * Math.max(1, fontScale) } : null),
      ...(tone === 'soft' ? raised(C) : { backgroundColor: tone === 'danger' ? C.surface : 'transparent' }),
      minHeight: 48, paddingHorizontal: tone === 'text' ? 8 : 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16,
      borderWidth: tone === 'danger' ? 1.5 : 0, borderColor: color,
      opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
    })}>
    {icon && <BulsaSymbol name={icon} size={20} tintColor={color} accessible={false} />}
    <Text style={{ fontSize: 16, fontWeight: '600', color, flexShrink: 1 }}>{title}</Text>
    {badge > 0 && <View style={{ minWidth: 22, minHeight: 22, paddingHorizontal: 6, borderRadius: 999, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: C.onAccent }}>{badge}</Text>
    </View>}
  </Pressable>;
}

// What is typed in Search. Only the field reads it, so a letter redraws the field and nothing else.
const SearchContext = createContext<{ query: string; setQuery: (value: string) => void }>({ query: '', setQuery() {} });

function SearchField({ onEdit }: { onEdit: () => void }) {
  const { colors: C } = useBulsaLook();
  const { query, setQuery } = useContext(SearchContext);
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingLeft: 15, paddingRight: 1, backgroundColor: C.surface, borderWidth: 1, borderColor: C.ring, borderRadius: 16 }}>
    <BulsaSymbol name={Icons.search} size={20} tintColor={C.muted} accessible={false} />
    <TextInput accessibilityLabel="Search activity" value={query} onFocus={() => onEdit()} onChangeText={value => { typingSound(query, value); onEdit(); setQuery(value); }}
      placeholder="Search" placeholderTextColor={C.muted} autoCorrect={false} returnKeyType="search"
      style={{ flex: 1, minWidth: 0, minHeight: 46, paddingVertical: 8, fontSize: 16, color: C.text }} />
    {!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={withInteractionSound(() => { onEdit(); setQuery(''); })}
      style={({ pressed }) => ({ width: 48, minHeight: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
      <BulsaSymbol name={Icons.close} size={18} tintColor={C.muted} accessible={false} />
    </Pressable>}
  </View>;
}

// The Activity list. The Activity tab shows it as a tab; "View Wallet Activity" opens it as
// its own screen (standalone) with a Back button, so Back returns to the wallet.
export function ActivityScreen({ standalone = false }: { standalone?: boolean }) {
  const [query, setQuery] = useState('');
  // The field shows each letter at once; the list follows when the phone has time, so typing never waits for it.
  const listQuery = useDeferredValue(query);
  const search = useMemo(() => ({ query, setQuery }), [query]);
  return <SearchContext.Provider value={search}>
    <ActivityContent standalone={standalone} listQuery={listQuery} setQuery={setQuery} />
  </SearchContext.Provider>;
}

const ActivityContent = memo(function ActivityContent({ standalone, listQuery, setQuery }: { standalone: boolean; listQuery: string; setQuery: (value: string) => void }) {
  const router = useSafeRouter();
  const navigation = useNavigation<{ setParams: (params: { wallet?: string; message?: string }) => void }>();
  const ui = useUI();
  const { colors: C } = useBulsaLook();
  const { screenPadding } = useResponsive();
  const { symbolFor } = useCategoryIcons();
  const { message, wallet } = useLocalSearchParams<{ message?: string; wallet?: string }>();
  const { data, loading, error, staleError, reload } = useLedger();
  const [filters, setFilters] = useState<ActivityFilters>({});
  const today = useCurrentDate();
  const [month, setMonth] = useState('');
  // The month added by tapping a category in the Spending card ('' when the user picked the month).
  const [cardMonth, setCardMonth] = useState('');
  const [expanded, setExpanded] = useState(false);
  const monthKey = month || undefined;
  const undo = useTransactionUndo();
  const list = useRef<SectionList<ActivityRow, ActivitySection>>(null);
  const [notice, setNotice] = useState('');
  const clearNotice = useCallback(() => setNotice(''), []);
  const [undoHeight, setUndoHeight] = useState<number | null>(null);
  // A message passed to this screen is shown once. The user's search, filters, month and
  // wallet are never cleared by it.
  useFocusEffect(useCallback(() => {
    if (!message) return;
    list.current?.getScrollResponder()?.scrollTo({ y: 0, animated: false });
    setNotice(undo.record || undo.error ? '' : message);
    navigation.setParams({ message: undefined });
  }, [message, navigation, undo.record, undo.error]));
  const saveAction = useSaveAction();
  const [selecting, setSelecting] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteReview, setDeleteReview] = useState<ReturnType<typeof previewSelectedDeletion> | null>(null);
  const [selectionError, setSelectionError] = useState('');
  const blocked = saveAction.busy || undo.busy;
  const finishSelection = useCallback(() => { if (blocked) return; setSelecting(false); setSelectedIds([]); setDeleteReview(null); setSelectionError(''); }, [blocked]);
  // Leaving resets these. Keep the same empty list when nothing is selected, so a plain tab switch
  // changes no state and the (frozen) screen does not redraw when it comes back.
  useFocusEffect(useCallback(() => () => { setNotice(''); setExpanded(false); setSelecting(false); setSelectedIds(ids => ids.length ? [] : ids); setDeleteReview(null); setSelectionError(''); }, []));
  useFocusEffect(useCallback(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (blocked) return true;
      if (selecting) { finishSelection(); return true; }
      return false;
    });
    return () => listener.remove();
  }, [blocked, selecting, finishSelection]));

  const [draftFilters, setDraftFilters] = useState<ActivityFilters>({});
  const [draftMonth, setDraftMonth] = useState('');
  const [clearWallet, setClearWallet] = useState(false);
  function openFilters() { setNotice(''); setDraftFilters({ ...filters }); setDraftMonth(month); setClearWallet(false); setExpanded(true); }
  const records = useMemo(() => data ? activitySections(data, wallet) : [], [data, wallet]);
  const sections = useMemo(() => filterActivityList(records, { ...filters, query: listQuery, month: monthKey }), [records, filters, listQuery, monthKey]);
  // Live count for "Show N results": the draft filters over the same list (all wallets when the wallet scope is cleared).
  const draftCount = useMemo(() => {
    if (!expanded || !data) return 0;
    const scope = clearWallet && wallet ? activitySections(data) : records;
    return filterActivityList(scope, { ...draftFilters, query: listQuery, month: draftMonth || undefined }).reduce((sum, section) => sum + section.data.length, 0);
  }, [expanded, data, clearWallet, wallet, records, draftFilters, listQuery, draftMonth]);

  const matchingIds = useMemo(() => sections.flatMap(section => section.data.filter(item => item.type === 'expense' || item.type === 'income').map(item => item.key.slice('transaction-'.length))), [sections]);
  const matchingSet = useMemo(() => new Set(matchingIds), [matchingIds]);
  const chosenIds = useMemo(() => selectedIds.filter(id => matchingSet.has(id)), [selectedIds, matchingSet]);
  const chosenSet = useMemo(() => new Set(chosenIds), [chosenIds]);
  // Only listed records can be touched, and chosenIds leaves out what a filter hides. Not asking for
  // the list here keeps this the same after a save, so the rows on screen do not redraw.
  const toggleSelection = useCallback((key: string) => {
    const id = key.slice('transaction-'.length);
    if (blocked) return;
    interactionSound('selection');
    setNotice(''); setSelecting(true); setSelectionError('');
    setSelectedIds(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]);
  }, [blocked]);
  const openRecord = useCallback((key: string) => {
    setNotice('');
    interactionSound('open');
    router.push({ pathname: '/activity-record', params: { record: key } });
  }, [router]);
  const renderRow = useCallback(({ item, index, section }: SectionListRenderItemInfo<ActivityRow, ActivitySection>) =>
    <RecordRow item={item} first={index === 0} last={index === section.data.length - 1} selecting={selecting} selected={item.key.startsWith('transaction-') && chosenSet.has(item.key.slice('transaction-'.length))}
      blocked={blocked} symbolFor={symbolFor} onOpen={openRecord} onToggle={toggleSelection} />, [selecting, chosenSet, blocked, symbolFor, openRecord, toggleSelection]);
  function prepareDeletion() {
    if (blocked || !data || error) return;
    const pending = undo.snapshot();
    if (pending.busy || pending.record) { setSelectionError('Undo or dismiss the previous deletion first.'); return; }
    // One or many: the same review popup, so Keep returns to this list with the selection kept.
    try { setDeleteReview(previewSelectedDeletion(data, chosenIds)); setSelectionError(''); }
    catch (cause) { setSelectionError(cause instanceof Error ? cause.message : 'Select your records again.'); }
  }
  async function confirmSelectedDeletion() {
    if (!deleteReview) return;
    const approved = deleteReview;
    const saved = await saveAction.run(async () => {
      const pending = undo.snapshot();
      if (pending.busy || pending.record) throw new Error('Undo or dismiss the previous deletion first.');
      await deleteSelectedTransactions(approved.ids, approved.signature);
    });
    if (saved) { setDeleteReview(null); setSelectedIds([]); setSelecting(false); setNotice(approved.ids.length === 1 ? '1 transaction deleted.' : `${approved.ids.length} transactions deleted.`); await reload(true); }
  }
  // Keep (or the phone's Back) closes the review only: select mode and the selection stay.
  const keepRecords = () => { if (!blocked) setDeleteReview(null); };
  const selectionBar = <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 48 }}>
    <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={[ui.heading, { flexShrink: 1 }]}>{chosenIds.length} selected</Text>
    <ActionButton tone="text" title="Done" disabled={blocked} onPress={finishSelection} />
  </View>;
  const selectionActions = <View style={{ gap: 8 }}>
    {!!selectionError && <Text accessibilityLiveRegion="polite" style={ui.error}>{selectionError}</Text>}
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
      <ActionButton tone="text" title="Select all" disabled={blocked || !matchingIds.length} onPress={() => setSelectedIds([...matchingIds])} />
      <View style={{ flexGrow: 1 }} />
      {chosenIds.length === 1 && <ActionButton title="Edit" icon={Icons.edit} disabled={blocked || !!error} onPress={() => router.push({ pathname: '/edit-entry', params: { id: chosenIds[0] } })} />}
      <ActionButton tone="danger" title={`Delete ${chosenIds.length}`} icon={Icons.trash} disabled={blocked || !!undo.record || !chosenIds.length || !!error} onPress={prepareDeletion} />
    </View>
  </View>;
  const expenseCategories = useMemo(() => [...new Set(data?.transactions.filter(t => t.type === 'expense').map(t => t.category))].sort(), [data]);
  const incomeSources = useMemo(() => [...new Set(data?.transactions.filter(t => t.type === 'income').map(t => t.category))].sort(), [data]);
  const payments = useMemo(() => [...new Set(data?.transactions.map(t => t.paymentMethod))].sort(), [data]);
  const filtering = !!(wallet || listQuery.trim() || month || filters.type || filters.category || filters.payment);
  function clear() { setNotice(''); setFilters({}); setQuery(''); setMonth(''); navigation.setParams({ wallet: undefined }); }
  const walletName = data?.wallets.find(w => w.id === wallet)?.name ?? 'Unknown Wallet';
  const typeOption = RECORD_TYPES.find(option => option.value === filters.type);
  // Applied filters as value chips; × removes just that one.
  const activeFilters: { key: string; label: string; icon: SymbolName; remove: () => void }[] = [];
  if (wallet) activeFilters.push({ key: 'wallet', label: walletName, icon: walletIcon(walletName), remove: () => navigation.setParams({ wallet: undefined }) });
  if (month) activeFilters.push({ key: 'month', label: monthName(month), icon: Icons.calendar, remove: () => setMonth('') });
  if (typeOption) activeFilters.push({ key: 'type', label: typeOption.label, icon: typeOption.icon, remove: () => setFilters(previous => ({ ...previous, type: undefined })) });
  if (filters.category) activeFilters.push({ key: 'category', label: filters.category, icon: symbolFor(filters.category), remove: () => setFilters(previous => ({ ...previous, category: undefined })) });
  if (filters.payment) activeFilters.push({ key: 'payment', label: filters.payment, icon: walletIcon(filters.payment), remove: () => setFilters(previous => ({ ...previous, payment: undefined })) });
  const header = selecting ? <View style={{ paddingBottom: 4 }}><SearchField onEdit={clearNotice} /></View> : <View style={{ gap: 16 }}>
    <Text accessibilityRole="header" style={ui.title}>Activity</Text>
    <SearchField onEdit={clearNotice} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <ActionButton grow title="Filters" icon={Icons.filter} badge={activeFilters.length} accessibilityLabel={activeFilters.length ? `Filters, ${activeFilters.length} active` : 'Filters'} onPress={openFilters} />
      <ActionButton grow title="Select" icon={Icons.select} disabled={!matchingIds.length || blocked} onPress={() => { setNotice(''); setSelecting(true); setSelectedIds([]); }} />
    </View>
    {!!notice && !undo.record && !undo.error && <Text style={ui.caption} accessibilityLiveRegion="polite">{notice}</Text>}
    {data && <ActivityCategoryBreakdown data={data} month={month} walletId={wallet} selected={filters.type === 'income' ? undefined : filters.category}
      onSelect={(category, shownMonth) => {
        setNotice('');
        // The same filters as the Filters popup, so the chips above the card show and undo them.
        if (category) {
          setFilters(previous => ({ ...previous, type: 'expense', category }));
          // The card counts one month, so the list shows that month too.
          if (!month) { setMonth(shownMonth); setCardMonth(shownMonth); }
        } else {
          setFilters(previous => ({ ...previous, type: undefined, category: undefined }));
          // Tapping again undoes only what the first tap added; a month the user picked stays.
          if (month && month === cardMonth) setMonth('');
          setCardMonth('');
        }
      }} />}
    {data && !standalone && <ActivityDoors data={data} />}
    {/* Below the cards, next to the list they filter: tapping a category never moves the card under the finger. */}
    {activeFilters.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {activeFilters.map(chip => <Chip key={chip.key} kind="value" icon={chip.icon} label={chip.label} trailingClose accessibilityLabel={`Remove filter ${chip.label}`} onPress={() => { setNotice(''); chip.remove(); }} />)}
    </View>}
  </View>;
  const showUndo = !!(undo.record || undo.error);
  // The undo snackbar floats over the list; pad by its measured height so the last row stays reachable (96 until measured).
  const listBottom = showUndo ? (undoHeight === null ? 96 : undoHeight + 24) : 32;
  // The list reaches the edges of the screen, like every other page: records run on under the tab bar's line and cards keep their edges.
  const listTop = selecting || staleError ? 16 : standalone ? 12 : 24;
  return <BulsaScreen scrollable={false} header={standalone ? <BackButton disabled={blocked} /> : undefined} footer={selecting ? selectionActions : undefined}>
    {selecting && selectionBar}
    <RefreshError error={staleError} retry={() => void reload()} />
    {(!data && loading) || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <SectionList
      style={{ flex: 1, marginHorizontal: -screenPadding, marginTop: -listTop, marginBottom: -32 }}
      ref={list}
      ListHeaderComponent={header}
      keyboardShouldPersistTaps="handled"
      sections={sections}
      extraData={renderRow}
      // Five screens of rows are kept ready each way. The usual ten made the first look at a long history slow.
      windowSize={11}
      keyExtractor={item => item.key}
      stickySectionHeadersEnabled={false}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: screenPadding, paddingTop: listTop, paddingBottom: listBottom }}
      ItemSeparatorComponent={selecting ? RowGap : undefined}
      renderSectionHeader={({ section }) => {
        const spent = daySpent(section.data);
        return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, paddingTop: 16, paddingBottom: 8 }}>
          <Text accessibilityRole="header" style={{ fontSize: 14, lineHeight: 20, fontWeight: '600', color: C.muted }}>{sectionLabel(section.date, today)}</Text>
          {spent > 0 && <Text style={{ fontSize: 14, lineHeight: 20, color: C.muted }}>{formatCentavos(spent)} spent</Text>}
        </View>;
      }}
      ListEmptyComponent={<View style={[ui.card, { marginTop: 16, gap: 16, alignItems: 'center' }]}>
        <IconTile icon={filtering ? Icons.search : Icons.history} />
        <Text style={[ui.heading, { textAlign: 'center' }]}>{filtering ? 'No matching records' : 'No records yet'}</Text>
        <View style={{ alignSelf: 'stretch' }}><BulsaButton title={filtering ? 'Clear Filters' : 'Add Expense'} onPress={filtering ? clear : () => router.push('/entry')} /></View>
      </View>}
      renderItem={renderRow}
    />}
    {expanded && <CenteredPopup dismissOnBackdropPress onClose={() => setExpanded(false)}
      footer={<BulsaButton title={`Show ${draftCount} ${draftCount === 1 ? 'result' : 'results'}`} onPress={() => { setFilters(draftFilters); setMonth(draftMonth); setCardMonth(''); if (clearWallet) navigation.setParams({ wallet: undefined }); setExpanded(false); }} />}>
        <ActivityFilterPanel filters={draftFilters} month={draftMonth} monthError="" expenseCategories={expenseCategories} incomeSources={incomeSources} payments={payments} onChange={setDraftFilters} onMonth={setDraftMonth} onClear={() => { setDraftFilters({}); setDraftMonth(''); setClearWallet(true); }} />
        {wallet && !clearWallet && <View style={{ flexDirection: 'row' }}><Chip kind="value" icon={walletIcon(walletName)} label={walletName} trailingClose accessibilityLabel={`Remove filter ${walletName}`} onPress={() => setClearWallet(true)} /></View>}
    </CenteredPopup>}
    {deleteReview && <CenteredPopup plain onClose={keepRecords} busy={blocked} footer={<>
      <ActionButton tone="danger" icon={Icons.trash} title={saveAction.busy ? 'Deleting…' : deleteReview.ids.length === 1 ? 'Delete Record' : `Delete ${deleteReview.ids.length} Records`} disabled={blocked || !!undo.record} onPress={() => void confirmSelectedDeletion()} />
      <BulsaButton secondary title="Refresh review" disabled={blocked} onPress={() => { setDeleteReview(null); void reload(true); }} />
      <BulsaButton secondary title={deleteReview.ids.length === 1 ? 'Keep Record' : 'Keep Records'} disabled={blocked} onPress={keepRecords} />
    </>}>
      <Text accessibilityRole="header" style={ui.title}>{deleteReview.ids.length === 1 ? 'Delete 1 record?' : `Delete ${deleteReview.ids.length} records?`}</Text>
      <View style={{ borderWidth: 1, borderColor: C.track, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 4 }}>
        {deleteReview.records.map((record, index) => {
          const walletLabel = data?.wallets.find(w => w.id === record.walletId)?.name ?? 'Cash';
          const payment = record.paymentMethod && record.paymentMethod !== 'Not specified' && record.paymentMethod !== walletLabel ? ` · ${record.paymentMethod}` : '';
          return <View key={record.id} style={{ paddingVertical: 10, gap: 2, borderTopWidth: index ? 1 : 0, borderColor: C.track }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={[ui.body, { flex: 1, minWidth: 0, fontWeight: '600' }]}>{record.category}</Text>
              <Text style={[ui.body, { fontWeight: '600' }]}>{formatCentavos(record.amountCentavos)}</Text>
            </View>
            <Text style={ui.caption}>{record.type === 'expense' ? 'Expense' : 'Income'} · {displayDate(record.date)} · {walletLabel}{payment}</Text>
            {!!record.note && <Text style={ui.caption}>{record.note}</Text>}
          </View>;
        })}
      </View>
      <MoneyReview before={deleteReview.before} after={deleteReview.after} walletIds={deleteReview.walletIds} />
      <Text style={ui.error}>This can’t be undone. Other records stay saved.</Text>
      {!!saveAction.error && <Text accessibilityLiveRegion="polite" style={ui.error}>{saveAction.error}</Text>}
    </CenteredPopup>}
    <View pointerEvents="box-none" onLayout={event => { const height = event.nativeEvent.layout.height; if (height > 0) setUndoHeight(height); }}
      style={{ position: 'absolute', left: screenPadding, right: screenPadding, bottom: 12 }}>
      <UndoNotice onRestored={() => void reload(true)} />
    </View>
  </BulsaScreen>;
});
