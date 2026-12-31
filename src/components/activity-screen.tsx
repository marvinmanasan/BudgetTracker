import { interactionSound, typingSound, withInteractionSound } from '../services/feedback';
import { MoneyReview } from '@/components/money-review';
import { previewSelectedDeletion } from '@/lib/selected-deletion';
import { deleteSelectedTransactions } from '@/storage/selected-deletion';
import { CenteredPopup } from '@/components/centered-popup';
import { useBulsaLook } from '@/hooks/use-bulsa-theme';
import { useFocusEffect, useLocalSearchParams, useNavigation } from 'expo-router';
import { useSafeRouter } from '@/hooks/use-safe-router';
import { createContext, memo, useCallback, useContext, useDeferredValue, useEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import { BackHandler, Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View, type SectionListRenderItemInfo, type ViewStyle } from 'react-native';
import { BulsaScreen, PAGE_TOP, UNDER_BACK } from '@/components/bulsa-screen';
import { BulsaButton } from '@/components/bulsa-button';
import { BulsaSymbol } from '@/components/bulsa-symbol';
import { Chip, IconTile, Icons, SegmentedControl, walletIcon, type Segment, type SymbolName } from '@/components/bulsa-ui';
import { ReadState, RefreshError, useUI } from '@/components/bulsa-form';
import { SheetTop } from '@/components/bottom-sheet';
import { ScreenTop } from '@/components/screen-top';
import { RecordRow } from '@/components/activity-row';
import { useLedger, useSaveAction } from '@/hooks/use-ledger';
import { useCategoryIcons } from '@/hooks/use-category-icons';
import { useCurrentDate } from '@/hooks/use-current-date';
import { useResponsive } from '@/hooks/use-responsive';
import { activitySections, filterActivityList, type ActivityFilters, type ActivityRow, type ActivitySection } from '@/lib/activity';
import { ActivityFilterPanel, RECORD_TYPES } from '@/components/activity-filters';
import { ActivityCalendar } from '@/components/activity-calendar';
import { ActivityDoors } from '@/components/activity-doors';
import { PeriodSummary, type SummaryPeriod } from '@/components/period-summary';
import { briefRange } from '@/components/budget-period-card';
import { ActivityCategoryBreakdown } from '@/components/activity-category-breakdown';
import { useTransactionUndo } from '@/hooks/use-transaction-undo';
import { UndoNotice } from '@/components/undo-notice';
import { cardLook } from '@/components/overview-parts';
import { SHAPE } from '@/constants/shape';
import { displayText } from '@/constants/type';
import { TAB_BAR_AIR, useTabBarSpace } from '@/hooks/use-tab-bar-space';
import { formatCentavos } from '@/lib/money';
import { displayDate, monthName } from '@/lib/display-date';

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
// "Today · Dec 10" for today, "Dec 4" for other days this year, "Dec 4, 2025" for older years.
function sectionLabel(date: string, today: string) {
  const short = `${SHORT_MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8, 10))}`;
  if (date === today) return `Today · ${short}`;
  return date.slice(0, 4) === today.slice(0, 4) ? short : `${short}, ${date.slice(0, 4)}`;
}
// Expenses among a day's listed records; with filters on, only the matching ones are listed and counted.
function daySpent(rows: ActivityRow[]) {
  return rows.reduce((sum, row) => row.type === 'expense' ? sum + Math.abs(row.amount) : sum, 0);
}

type ActivityView = 'list' | 'summary' | 'calendar';
const VIEWS: Segment<ActivityView>[] = [{ value: 'list', label: 'List' }, { value: 'summary', label: 'Summary' }, { value: 'calendar', label: 'Calendar' }];
const selectable = (item: ActivityRow) => item.type === 'expense' || item.type === 'income';

// Summary and Calendar stay built beside the list, out of sight. Building a view again at each switch
// dropped frames; now a switch only changes which one shows. Transparent and not `display: none`,
// because the list would measure itself as empty and build its rows again.
// The box around it lets touches through while it is hidden: a scroll view itself still takes them.
function ViewBox({ visible, children }: { visible: boolean; children: ReactNode }) {
  return <View pointerEvents={visible ? 'box-none' : 'none'} accessibilityElementsHidden={!visible} importantForAccessibility={visible ? 'auto' : 'no-hide-descendants'}
    style={[StyleSheet.absoluteFill, !visible && styles.unseen]}>{children}</View>;
}
/** What a hidden view holds waits with its changes until it is shown. */
const Held = memo(function Held({ children }: { visible: boolean; children: ReactNode }) { return children; }, (before, after) => !before.visible && !after.visible);
/** Summary or Calendar. It is built in a quiet moment after Activity opens, or at once when it is chosen. */
function ViewPage({ visible, wait, top, content, children, ref }: { visible: boolean; wait: number; top: ReactNode; content: ViewStyle; children: ReactNode; ref: Ref<ComponentRef<typeof ScrollView>> }) {
  const [built, setBuilt] = useState(false);
  useEffect(() => {
    let idle: number | undefined;
    const timer = setTimeout(() => { idle = requestIdleCallback(() => setBuilt(true)); }, wait);
    return () => { clearTimeout(timer); if (idle !== undefined) cancelIdleCallback(idle); };
  }, [wait]);
  // It ends above the tab bar.
  const space = useTabBarSpace();
  if (!visible && !built) return null;
  return <ViewBox visible={visible}><ScrollView ref={ref} style={styles.page} contentContainerStyle={[content, { paddingBottom: Number(content.paddingBottom) + space - TAB_BAR_AIR }]} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
    {top}
    <Held visible={visible}>{children}</Held>
  </ScrollView></ViewBox>;
}

// The parts that know the tab bar are small, so the list itself never draws again for it.
/** What the tab bar covers of the list, without its air. */
const BarRoom = () => <View style={{ height: Math.max(0, useTabBarSpace() - TAB_BAR_AIR) }} />;
/** The place of the undo message: 12 above the tab bar, or above the bottom of a screen without one. */
function UndoPlace({ aboveButtons, children }: { aboveButtons: boolean; children: ReactNode }) {
  const { screenPadding } = useResponsive(), covered = Math.max(0, useTabBarSpace() - TAB_BAR_AIR);
  return <View pointerEvents="box-none" style={{ position: 'absolute', left: screenPadding, right: screenPadding, bottom: 12 + (aboveButtons ? 0 : covered) }}>{children}</View>;
}
function TabTitle({ title }: { title: string }) {
  const ui = useUI(), { colors: C } = useBulsaLook();
  return <Text accessibilityRole="header" style={[ui.title, displayText(C, 32, 40)]}>{title}</Text>;
}

const RowGap = () => <View style={{ height: 8 }} />;

// Icon + label button used for Filters, Select and the selection bar. tone: soft (secondary), danger (delete), text (link).
function ActionButton({ title, icon, badge = 0, onPress, disabled = false, tone = 'soft', grow = false, accessibilityLabel }: {
  title: string; icon?: SymbolName; badge?: number; onPress: () => void; disabled?: boolean; tone?: 'soft' | 'danger' | 'text'; grow?: boolean; accessibilityLabel?: string;
}) {
  const { colors: C } = useBulsaLook();
  const { fontScale } = useResponsive();
  const color = tone === 'danger' ? C.warning : C.accent, ink = tone === 'soft' ? C.text : color;
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => ({
      // Equal halves when both fit; at large font sizes each button takes its own line instead of splitting words.
      ...(grow ? { flexGrow: 1, flexBasis: 140 * Math.max(1, fontScale) } : null),
      ...(tone === 'soft' ? cardLook(C) : { backgroundColor: tone === 'danger' ? C.button : 'transparent' }),
      minHeight: 48, paddingHorizontal: tone === 'text' ? 8 : 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: SHAPE.pill,
      borderWidth: tone === 'danger' ? 1.5 : 0, borderColor: color,
      opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
    })}>
    {icon && <BulsaSymbol name={icon} size={20} tintColor={color} accessible={false} />}
    <Text style={{ fontSize: 15, lineHeight: 20, fontWeight: '600', color: ink, flexShrink: 1 }}>{title}</Text>
    {badge > 0 && <View style={{ minWidth: 22, minHeight: 22, paddingHorizontal: 6, borderRadius: 999, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: 12, fontWeight: '700', color: C.onAccent }}>{badge}</Text>
    </View>}
  </Pressable>;
}

// Filters and Select, beside Search. The number of filters in use stands on the corner.
function RoundTool({ icon, label, badge = 0, disabled = false, onPress }: { icon: SymbolName; label: string; badge?: number; disabled?: boolean; onPress: () => void }) {
  const { colors: C } = useBulsaLook(), { fontScale } = useResponsive();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={withInteractionSound(onPress)}
    style={({ pressed }) => [cardLook(C), { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.45 : pressed ? 0.75 : 1 }]}>
    {/* The symbol grows with the text by itself, and must stay inside the circle. */}
    <BulsaSymbol name={icon} size={Math.round(22 * Math.min(1, 1.3 / fontScale))} tintColor={C.accent} accessible={false} />
    {badge > 0 && <View style={{ position: 'absolute', top: -4, right: -4, minWidth: 20, minHeight: 20, paddingHorizontal: 5, borderRadius: 999, backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }}>
      <Text maxFontSizeMultiplier={1.3} style={{ fontSize: 13, lineHeight: 18, fontWeight: '700', color: C.onAccent }}>{badge}</Text>
    </View>}
  </Pressable>;
}

// What is typed in Search. Only the field reads it, so a letter redraws the field and nothing else.
const SearchContext = createContext<{ query: string; setQuery: (value: string) => void }>({ query: '', setQuery() {} });

function SearchField({ onEdit }: { onEdit: () => void }) {
  const { colors: C } = useBulsaLook();
  const { query, setQuery } = useContext(SearchContext);
  return <View style={[cardLook(C), { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingLeft: 18, borderRadius: SHAPE.pill }]}>
    <BulsaSymbol name={Icons.search} size={20} tintColor={C.muted} accessible={false} />
    <TextInput accessibilityLabel="Search activity" value={query} onFocus={() => onEdit()} onChangeText={value => { typingSound(query, value); onEdit(); setQuery(value); }}
      placeholder="Search" placeholderTextColor={C.muted} autoCorrect={false} returnKeyType="search"
      style={{ flex: 1, minWidth: 0, minHeight: 48, paddingVertical: 8, fontSize: 16, color: C.text }} />
    {!!query && <Pressable accessibilityRole="button" accessibilityLabel="Clear search" onPress={withInteractionSound(() => { onEdit(); setQuery(''); })}
      style={({ pressed }) => ({ width: 48, minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}>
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
  const { screenPadding, fontScale } = useResponsive(), half = { flexGrow: 1, flexBasis: 135 * Math.max(1, fontScale) };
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
  const [view, setView] = useState<ActivityView>('list');
  // Kept here, so Summary still shows the same dates after a look at the list.
  const [summary, setSummary] = useState<SummaryPeriod>({ period: 'month', chosen: null });
  // The tapped choice slides at once; the page under it follows when it is ready.
  const shown = useDeferredValue(view);
  const list = useRef<SectionList<ActivityRow, ActivitySection>>(null);
  const summaryPage = useRef<ComponentRef<typeof ScrollView>>(null), calendarPage = useRef<ComponentRef<typeof ScrollView>>(null);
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
  // Each view starts at its top, not where the one before it was left.
  const show = useCallback((next: ActivityView) => {
    setNotice(''); setView(next);
    for (const page of [list.current?.getScrollResponder(), summaryPage.current, calendarPage.current]) page?.scrollTo({ y: 0, animated: false });
  }, []);
  // A category in Summary lists its records of the same days. A whole month uses the month filter, which has its own arrows.
  const listCategory = useCallback((category: string, from: string, to: string) => {
    const whole = summary.period === 'month';
    setQuery(''); setCardMonth(''); setMonth(whole ? from.slice(0, 7) : '');
    setFilters({ type: 'expense', category, ...(!whole && { from, to }) });
    show('list');
  }, [summary.period, setQuery, show]);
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

  // The normal list only needs the first selectable row. Collect every ID once selection starts.
  const canSelect = useMemo(() => sections.some(section => section.data.some(selectable)), [sections]);
  const matchingIds = useMemo(() => selecting ? sections.flatMap(section => section.data.filter(selectable).map(item => item.key.slice('transaction-'.length))) : [], [sections, selecting]);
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
  // The list and calendar do not need the filter panel's choices.
  const { expenseCategories, incomeSources, payments } = useMemo(() => {
    const expenses = new Set<string>(), incomes = new Set<string>(), methods = new Set<string>();
    if (expanded && data) for (const item of data.transactions) {
      (item.type === 'expense' ? expenses : incomes).add(item.category);
      methods.add(item.paymentMethod);
    }
    return { expenseCategories: [...expenses].sort(), incomeSources: [...incomes].sort(), payments: [...methods].sort() };
  }, [expanded, data]);
  const searching = !!listQuery.trim();
  const filtering = !!(wallet || searching || month || filters.from || filters.type || filters.category || filters.payment);
  function clear() { setNotice(''); setFilters({}); setQuery(''); setMonth(''); navigation.setParams({ wallet: undefined }); }
  const walletName = data?.wallets.find(w => w.id === wallet)?.name ?? 'Unknown Wallet';
  const typeOption = RECORD_TYPES.find(option => option.value === filters.type);
  // Applied filters as value chips; × removes just that one.
  const activeFilters: { key: string; label: string; icon: SymbolName; remove: () => void }[] = [];
  if (wallet) activeFilters.push({ key: 'wallet', label: walletName, icon: walletIcon(walletName), remove: () => navigation.setParams({ wallet: undefined }) });
  if (month) activeFilters.push({ key: 'month', label: monthName(month), icon: Icons.calendar, remove: () => setMonth('') });
  const { from, to } = filters;
  if (from && to) activeFilters.push({ key: 'dates', label: briefRange(from, to, today), icon: Icons.calendar, remove: () => setFilters(previous => ({ ...previous, from: undefined, to: undefined })) });
  if (typeOption) activeFilters.push({ key: 'type', label: typeOption.label, icon: typeOption.icon, remove: () => setFilters(previous => ({ ...previous, type: undefined })) });
  if (filters.category) activeFilters.push({ key: 'category', label: filters.category, icon: symbolFor(filters.category), remove: () => setFilters(previous => ({ ...previous, category: undefined })) });
  if (filters.payment) activeFilters.push({ key: 'payment', label: filters.payment, icon: walletIcon(filters.payment), remove: () => setFilters(previous => ({ ...previous, payment: undefined })) });
  // A wallet's own list has its title beside Back.
  const top = !standalone && <>
    <TabTitle title="Activity" />
    <SegmentedControl label="Show activity as" options={VIEWS} value={view} onChange={show} />
  </>;
  const header = selecting ? <View style={{ paddingBottom: 4 }}><SearchField onEdit={clearNotice} /></View> : <View style={{ gap: 16 }}>
    {top}
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <View style={{ flex: 1, minWidth: 0 }}><SearchField onEdit={clearNotice} /></View>
      <RoundTool label={activeFilters.length ? `Filters, ${activeFilters.length} active` : 'Filters'} icon={Icons.filter} badge={activeFilters.length} onPress={openFilters} />
      <RoundTool label="Select" icon={Icons.select} disabled={!canSelect || blocked} onPress={() => { setNotice(''); setSelecting(true); setSelectedIds([]); }} />
    </View>
    {!!notice && !undo.record && !undo.error && <Text style={ui.caption} accessibilityLiveRegion="polite">{notice}</Text>}
    {/* One wallet has no Summary, so its spending stays here. While searching, the results come right under the search box. */}
    {data && standalone && !searching && <ActivityCategoryBreakdown data={data} month={month} walletId={wallet} selected={filters.type === 'income' ? undefined : filters.category}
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
    {/* Below the cards, next to the list they filter: tapping a category never moves the card under the finger. */}
    {activeFilters.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {activeFilters.map(chip => <Chip key={chip.key} kind="value" icon={chip.icon} label={chip.label} trailingClose accessibilityLabel={`Remove filter ${chip.label}`} onPress={() => { setNotice(''); chip.remove(); }} />)}
    </View>}
  </View>;
  const showUndo = !!(undo.record || undo.error);
  // The undo snackbar floats over the list; pad by its measured height so the last row stays reachable (96 until measured).
  const listBottom = showUndo ? (undoHeight === null ? 96 : undoHeight + 24) : standalone || selecting ? 32 : TAB_BAR_AIR;
  // The list reaches the edges of the screen, like every other page: records run on under the tab bar and cards keep their edges.
  const listTop = selecting || staleError ? 16 : standalone ? UNDER_BACK : PAGE_TOP;
  const pageContent: ViewStyle = { paddingHorizontal: screenPadding, paddingTop: listTop, paddingBottom: listBottom, gap: 16 };
  return <BulsaScreen scrollable={false} header={standalone ? <ScreenTop title="Activity" disabled={blocked} /> : undefined} footer={selecting ? selectionActions : undefined}>
    {selecting && selectionBar}
    <RefreshError error={staleError} retry={() => void reload()} />
    {(!data && loading) || error ? <ReadState loading={loading} error={error} retry={() => void reload()} /> : <View style={{ flex: 1, marginHorizontal: -screenPadding, marginTop: -listTop, marginBottom: -32 }}>
    <ViewBox visible={shown === 'list'}><SectionList
      style={styles.page}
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
      ListFooterComponent={selecting ? undefined : BarRoom}
      ItemSeparatorComponent={selecting ? RowGap : undefined}
      renderSectionHeader={({ section }) => {
        const spent = daySpent(section.data);
        return <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12, paddingTop: 16, paddingBottom: 8 }}>
          <Text accessibilityRole="header" style={{ fontSize: 15, lineHeight: 20, fontWeight: '600', color: C.text }}>{sectionLabel(section.date, today)}</Text>
          {spent > 0 && <Text style={{ fontSize: 14, lineHeight: 20, color: C.muted }}>{formatCentavos(spent)} spent</Text>}
        </View>;
      }}
      ListEmptyComponent={<View style={[ui.card, { marginTop: 16, gap: 16, alignItems: 'center' }]}>
        <IconTile icon={filtering ? Icons.search : Icons.history} />
        <Text style={[ui.heading, { textAlign: 'center' }]}>{filtering ? 'No matching records' : 'No records yet'}</Text>
        <View style={{ alignSelf: 'stretch' }}><BulsaButton title={filtering ? 'Clear Filters' : 'Add Expense'} onPress={filtering ? clear : () => router.push('/entry')} /></View>
      </View>}
      renderItem={renderRow}
    /></ViewBox>
    {data && !standalone && !selecting && <>
      <ViewPage ref={summaryPage} visible={shown === 'summary'} wait={600} top={top} content={pageContent}>
        <PeriodSummary data={data} value={summary} onChange={setSummary} onCategory={listCategory} /><ActivityDoors data={data} />
      </ViewPage>
      <ViewPage ref={calendarPage} visible={shown === 'calendar'} wait={1000} top={top} content={pageContent}>
        <ActivityCalendar sections={records} onOpen={openRecord} />
      </ViewPage>
    </>}
    </View>}
    {expanded && <CenteredPopup plain dismissOnBackdropPress onClose={() => setExpanded(false)}
      footer={<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <View style={half}><BulsaButton secondary title="Clear all" onPress={() => { setDraftFilters({}); setDraftMonth(''); setClearWallet(true); }} /></View>
        <View style={half}><BulsaButton title={`Show ${draftCount} ${draftCount === 1 ? 'result' : 'results'}`} onPress={() => { setFilters(draftFilters); setMonth(draftMonth); setCardMonth(''); if (clearWallet) navigation.setParams({ wallet: undefined }); setExpanded(false); }} /></View>
      </View>}>
        <SheetTop title="Filters" onClose={() => setExpanded(false)} />
        <ActivityFilterPanel filters={draftFilters} month={draftMonth} monthError="" expenseCategories={expenseCategories} incomeSources={incomeSources} payments={payments} onChange={setDraftFilters} onMonth={next => { setDraftMonth(next); setDraftFilters(previous => ({ ...previous, from: undefined, to: undefined })); }} />
        {wallet && !clearWallet && <View style={{ flexDirection: 'row' }}><Chip kind="value" icon={walletIcon(walletName)} label={walletName} trailingClose accessibilityLabel={`Remove filter ${walletName}`} onPress={() => setClearWallet(true)} /></View>}
    </CenteredPopup>}
    {deleteReview && <CenteredPopup plain onClose={keepRecords} busy={blocked} footer={<>
      <ActionButton tone="danger" icon={Icons.trash} title={saveAction.busy ? 'Deleting…' : deleteReview.ids.length === 1 ? 'Delete Record' : `Delete ${deleteReview.ids.length} Records`} disabled={blocked || !!undo.record} onPress={() => void confirmSelectedDeletion()} />
      <BulsaButton secondary title="Refresh review" disabled={blocked} onPress={() => { setDeleteReview(null); void reload(true); }} />
      <BulsaButton secondary title={deleteReview.ids.length === 1 ? 'Keep Record' : 'Keep Records'} disabled={blocked} onPress={keepRecords} />
    </>}>
      <Text accessibilityRole="header" style={ui.title}>{deleteReview.ids.length === 1 ? 'Delete 1 record?' : `Delete ${deleteReview.ids.length} records?`}</Text>
      <View style={{ backgroundColor: C.soft, borderRadius: SHAPE.card, paddingHorizontal: 18, paddingVertical: 4 }}>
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
    <UndoPlace aboveButtons={selecting}>
      <View pointerEvents="box-none" onLayout={event => { const height = event.nativeEvent.layout.height; if (height > 0) setUndoHeight(height); }}>
        <UndoNotice onRestored={() => void reload(true)} />
      </View>
    </UndoPlace>
  </BulsaScreen>;
});

const styles = StyleSheet.create({ page: { flex: 1 }, unseen: { opacity: 0 } });
