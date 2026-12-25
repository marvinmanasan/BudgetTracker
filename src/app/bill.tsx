import { useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { BillTile } from '../components/bill-row';
import { BulsaButton } from '../components/bulsa-button';
import { BackButton, ReadState, useUI } from '../components/bulsa-form';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { AmountCard, Chip, IconTile, Icons, walletIdIcon } from '../components/bulsa-ui';
import { CategoryPicker } from '../components/category-picker';
import { ConfirmPopup } from '../components/confirm-popup';
import { RowLine } from '../components/flow-parts';
import { HeaderDeleteButton } from '../components/header-delete-button';
import { PaydayCard, PaydaySwitch } from '../components/payday-rows';
import { showSavedMessage } from '../components/saved-toast';
import { displayText } from '../constants/type';
import { keepBills, useBills } from '../hooks/use-bills';
import { useBulsaLook } from '../hooks/use-bulsa-theme';
import { useCategoryIcons } from '../hooks/use-category-icons';
import { useDiscardGuard } from '../hooks/use-discard-guard';
import { useSaveAction } from '../hooks/use-ledger';
import { useResponsive } from '../hooks/use-responsive';
import { useSafeRouter } from '../hooks/use-safe-router';
import { BILL_NAME_MAX_LENGTH, nextDatesText } from '../lib/bills';
import { groupedInput } from '../lib/editing';
import { newRecordId } from '../lib/form-money';
import { parseAmountToCentavos } from '../lib/money';
import { interactionSound, typingSound, withInteractionSound } from '../services/feedback';
import { addBill, deleteBill, updateBill } from '../storage/bills';
import type { Bill } from '../types/bill';
import type { Wallet } from '../types/wallet';

/** New Bill, or Edit Bill with an id. */
export default function BillScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { saved, view, wallets, today, error, reload } = useBills();
  // Read once: the form is the person's from then on.
  const [first] = useState(id);
  if (!saved || !view) return <BulsaScreen header={<BackButton />}><ReadState loading={!error} error={error} retry={reload} /></BulsaScreen>;
  const bill = first ? saved.bills.find(item => item.id === first && !item.endedOn) : undefined;
  return <BillForm key={first ?? 'new'} editing={!!first} original={bill} wallets={wallets} today={today} />;
}

const DAYS = Array.from({ length: 31 }, (_, at) => at + 1);

function BillForm({ editing, original: incoming, wallets, today }: { editing: boolean; original?: Bill; wallets: Wallet[]; today: string }) {
  const ui = useUI(), router = useSafeRouter(), { colors: C } = useBulsaLook(), { symbolFor } = useCategoryIcons();
  const { contentWidth } = useResponsive();
  // Deleting takes the bill out of the list while this screen still closes.
  const [original] = useState(incoming), [id] = useState(() => incoming?.id ?? newRecordId('bill'));
  const [name, setName] = useState(original?.name ?? ''), [amount, setAmount] = useState(original ? groupedInput(original.amountCentavos) : '');
  const [category, setCategory] = useState(original?.category ?? 'Bills'), [walletId, setWalletId] = useState<string | null>(original?.walletId ?? null);
  const [dueDay, setDueDay] = useState(original?.dueDay ?? Number(today.slice(8))), [remind, setRemind] = useState(original?.remind ?? true);
  const [step, setStep] = useState<'form' | 'category' | 'wallet'>('form'), [choicesBusy, setChoicesBusy] = useState(false);
  const [issue, setIssue] = useState<{ field: 'name' | 'amount'; message: string } | null>(null), [deleting, setDeleting] = useState(false);
  const { busy, error, run, clearError } = useSaveAction();
  const [start] = useState(() => JSON.stringify([name, amount, category, walletId, dueDay, remind]));
  const dirty = JSON.stringify([name, amount, category, walletId, dueDay, remind]) !== start;
  const { discardPopup, allowLeave } = useDiscardGuard(dirty, { busy });
  const nameRef = useRef<ComponentRef<typeof TextInput>>(null), amountRef = useRef<ComponentRef<typeof TextInput>>(null), scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const leave = useCallback(() => { if (router.canGoBack()) router.back(); else router.replace('/bills'); }, [router]);

  // Keep the form mounted while its own deletion publishes the updated list and closes the screen.
  if (editing && !incoming && !deleting) return <BulsaScreen header={<BackButton />}><View style={ui.card}><Text style={ui.body}>This bill no longer exists.</Text></View></BulsaScreen>;

  function report(field: 'name' | 'amount', message: string) {
    setIssue({ field, message });
    (field === 'name' ? nameRef : amountRef).current?.focus();
    scroll.current?.scrollTo({ y: 0, animated: false });
  }
  async function save() {
    const centavos = parseAmountToCentavos(amount);
    if (!name.trim()) return report('name', 'Give this bill a name.');
    if (centavos === null) return report('amount', 'Enter an amount above ₱0, with up to two decimal places.');
    setIssue(null);
    const input = { id, name, amountCentavos: centavos, category, walletId, dueDay, remind };
    if (!await run(() => keepBills(() => original ? updateBill(input) : addBill(input)))) return;
    allowLeave();
    showSavedMessage(original ? 'Changes saved.' : `${name.trim()} added. ${nextDatesText(dueDay, today).split(',')[0]}.`);
    leave();
  }
  async function remove() {
    if (!original || !await run(() => keepBills(() => deleteBill(original.id)))) return;
    setDeleting(false); allowLeave();
    showSavedMessage(`${original.name} deleted. Its expenses stay.`);
    leave();
  }

  if (step === 'category') return <BulsaScreen header={<BackButton title="‹ Back to Bill" disabled={choicesBusy} onPress={() => setStep('form')} />}>
    <Text accessibilityRole="header" style={ui.title}>Choose Category</Text>
    <CategoryPicker kind="expense" disabled={false} value={category} retainedValue={original?.category} onBusyChange={setChoicesBusy} onChange={value => { setCategory(value); setStep('form'); }} />
    {discardPopup}
  </BulsaScreen>;

  if (step === 'wallet') {
    const option = (wallet: Wallet | null, first: boolean) => {
      const on = walletId === (wallet?.id ?? null);
      return <Pressable key={wallet?.id ?? 'none'} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={withInteractionSound(() => { setWalletId(wallet?.id ?? null); setStep('form'); }, 'selection')}
        style={({ pressed }) => [styles.wallet, pressed && styles.pressed]}>
        <IconTile icon={wallet ? walletIdIcon(wallet.id) : Icons.wallet} />
        {!first && <RowLine />}
        <Text style={[ui.body, styles.walletName]}>{wallet?.name ?? 'Choose when paying'}</Text>
        {on && <BulsaSymbol name={Icons.check} size={20} tintColor={C.accent} accessible={false} />}
      </Pressable>;
    };
    return <BulsaScreen header={<BackButton title="‹ Back to Bill" onPress={() => setStep('form')} />}>
      <Text accessibilityRole="header" style={ui.title}>Choose Wallet</Text>
      <View accessibilityRole="radiogroup" style={[ui.card, styles.list]}>{option(null, true)}{wallets.filter(wallet => !wallet.hidden || wallet.id === walletId).map(wallet => option(wallet, false))}</View>
      <Text style={ui.caption}>Record Payment starts with this wallet. You can still change it there.</Text>
      {discardPopup}
    </BulsaScreen>;
  }

  const wallet = wallets.find(item => item.id === walletId), cell = Math.floor((contentWidth - 24) / 7);
  return <BulsaScreen scrollRef={scroll} header={<View style={styles.header}>
    <BackButton disabled={busy} onPress={leave} />
    {original && <HeaderDeleteButton accessibilityLabel={`Delete ${original.name}`} accessibilityHint="Opens a confirmation" disabled={busy} onPress={() => { clearError(); setDeleting(true); }} />}
  </View>} footer={<BulsaButton title={busy ? 'Saving…' : 'Save Bill'} disabled={busy} onPress={() => void save()} />}>
    <Text accessibilityRole="header" style={ui.title}>{original ? 'Edit Bill' : 'New Bill'}</Text>
    <View style={[ui.card, styles.name]}>
      <BillTile bill={{ name, category }} />
      <View style={styles.grow}>
        <Text style={ui.caption}>Name</Text>
        {/* The field reaches past its 28 px line on both sides, so it is easy to touch. */}
        <TextInput ref={nameRef} accessibilityLabel="Name" value={name} editable={!busy} maxLength={BILL_NAME_MAX_LENGTH} placeholder="Rent, internet, water" placeholderTextColor={C.muted} autoCapitalize="sentences" returnKeyType="done" hitSlop={12}
          onChangeText={text => { typingSound(name, text); setName(text); if (issue?.field === 'name') setIssue(null); }} style={[styles.input, { color: C.text, borderColor: C.outline }]} />
        {issue?.field === 'name' && <Text accessibilityLiveRegion="polite" style={[styles.issue, { color: C.warning }]}>{issue.message}</Text>}
      </View>
    </View>
    <AmountCard label="Amount" emphasis inputRef={amountRef} value={amount} editable={!busy} issue={issue?.field === 'amount' ? issue.message : undefined}
      onChangeText={text => { setAmount(text); if (issue?.field === 'amount') setIssue(null); }} />
    <View style={styles.section}>
      <Text accessibilityRole="header" style={ui.heading}>Due every month on</Text>
      <View style={[ui.card, styles.calendar]}>
        <View accessibilityRole="radiogroup" accessibilityLabel="Day of the month" style={[styles.days, { width: cell * 7 }]}>{DAYS.map(day => {
          const on = day === dueDay;
          return <Pressable key={day} accessibilityRole="radio" accessibilityLabel={`Day ${day}`} accessibilityState={{ checked: on, disabled: busy }} disabled={busy} hitSlop={2}
            onPress={() => { interactionSound('selection'); setDueDay(day); }} style={({ pressed }) => [styles.day, { width: cell }, pressed && styles.pressed]}>
            <View style={[styles.dayFace, on && { backgroundColor: C.primary }]}>
              <Text maxFontSizeMultiplier={1.5} style={[on ? displayText(C, 16, 24) : styles.dayText, styles.number, { color: on ? C.onPrimary : C.text }]}>{day}</Text>
            </View>
          </Pressable>;
        })}</View>
        <Text accessibilityLiveRegion="polite" style={[ui.caption, styles.next]}>{nextDatesText(dueDay, today)}</Text>
      </View>
    </View>
    <View style={styles.chips}>
      <Chip kind="value" icon={symbolFor(category)} label={category} accessibilityLabel={`Category: ${category}. Change category`} disabled={busy} onPress={() => setStep('category')} />
      <Chip kind="value" icon={wallet ? walletIdIcon(wallet.id) : Icons.wallet} label={wallet?.name ?? 'Any wallet'} accessibilityLabel={`Wallet: ${wallet?.name ?? 'any'}. Change wallet`} disabled={busy} onPress={() => setStep('wallet')} />
    </View>
    <PaydayCard><PaydaySwitch hue="gold" title="Remind me" text="On Overview, 3 days before. No phone notifications." value={remind} disabled={busy} onChange={setRemind} /></PaydayCard>
    {!!error && !deleting && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
    {deleting && original && <ConfirmPopup title={`Delete ${original.name}?`} message="It will not be due again. Expenses that paid it stay in Activity." confirmLabel="Delete Bill" keepLabel="Keep Bill" busy={busy} error={error} onConfirm={() => void remove()} onKeep={() => setDeleting(false)} />}
    {discardPopup}
  </BulsaScreen>;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  name: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  grow: { flex: 1, minWidth: 0 },
  input: { minHeight: 28, padding: 0, paddingVertical: 0, borderBottomWidth: 1, fontSize: 16, fontWeight: '600' },
  issue: { marginTop: 4, fontSize: 14, lineHeight: 20 },
  section: { gap: 16, marginTop: 8 },
  calendar: { padding: 12, gap: 12 },
  days: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'center' },
  day: { height: 44, padding: 2 },
  dayFace: { height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dayText: { fontSize: 16, lineHeight: 24, fontWeight: '500' },
  number: { fontVariant: ['tabular-nums', 'lining-nums'] },
  next: { paddingHorizontal: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  list: { paddingVertical: 0, gap: 0 },
  wallet: { minHeight: 64, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12 },
  walletName: { flex: 1, fontWeight: '600' },
  pressed: { opacity: 0.7 },
});
