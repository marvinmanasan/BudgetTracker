import { useState } from 'react';
import { Text, View } from 'react-native';
import { CenteredPopup } from './centered-popup';
import { BackButton, Field, useUI } from './bulsa-form';
import { BulsaButton } from './bulsa-button';
import { AmountCard, DateChip, IconTile, Icons } from './bulsa-ui';
import { useSaveAction } from '../hooks/use-ledger';
import { centavosInput } from '../lib/editing';
import { displayDate, parseDisplayDate } from '../lib/display-date';
import { formatCentavos, parseAmountToCentavos } from '../lib/money';
import { recordText } from '../lib/savings-screen';
import { showSaved } from '../hooks/daily-store';
import { savingsResource } from '../hooks/use-savings';
import { deleteSavingsContributionWithState, updateSavingsContributionWithState, type SavingsContribution } from '../storage/savings';

// Edit: amount, date and note, then a before/after review. Delete: one confirmation.
// Every step uses the plain white popup (Savings-Fix draft). The edit step adds its own Back row
// and an icon + title header; review and delete keep Confirm and the way back in the footer.
export function SavingsCorrectionPopup({ record, mode, dateLocked = false, onClose, onSaved }: { record: SavingsContribution; /** An ipon save keeps its date. */ dateLocked?: boolean; mode: 'edit' | 'delete'; onClose: () => void; onSaved: () => void }) {
  const ui = useUI();
  const [original] = useState(() => ({ ...record }));
  const [amount, setAmount] = useState(() => centavosInput(original.amountCentavos));
  const [date, setDate] = useState(() => displayDate(original.date));
  const [note, setNote] = useState(original.note);
  const [validation, setValidation] = useState('');
  const [review, setReview] = useState<SavingsContribution | null>(null);
  const { busy, error, run, clearError } = useSaveAction();
  const deleting = mode === 'delete';
  // An edit or a new review clears the messages about the earlier values.
  function clearMessages() { setValidation(''); clearError(); }
  function prepareReview() {
    clearMessages();
    const amountCentavos = parseAmountToCentavos(amount);
    if (amountCentavos === null) { setValidation('Enter an amount above zero with up to two decimal places.'); return; }
    try {
      const iso = parseDisplayDate(date);
      setReview({ ...original, amountCentavos, date: iso, note });
    } catch (cause) { setValidation((cause as Error).message); }
  }
  async function confirm() {
    if (!deleting && !review) return;
    const saved = await run(async () => {
      if (deleting) showSaved(savingsResource, await deleteSavingsContributionWithState(original));
      else if (review) showSaved(savingsResource, await updateSavingsContributionWithState(review, original));
    });
    if (saved) onSaved();
  }
  // A record of the 52-week ipon names its week everywhere, so the right one is corrected.
  const { week } = recordText(original);
  function details(value: SavingsContribution) {
    return <View style={{ gap: 2 }}>
      <Text style={ui.heading}>{formatCentavos(value.amountCentavos)}</Text>
      <Text style={ui.body}>{week ? `${week} · ` : ''}{displayDate(value.date)}</Text>
      {(!week || !!recordText(value).note) && <Text style={ui.caption}>{value.note || 'No note'}</Text>}
    </View>;
  }
  const footer = deleting || review ? <>
    <BulsaButton destructive={deleting} title={busy ? 'Saving…' : deleting ? 'Delete Record' : 'Confirm Correction'} disabled={busy} onPress={() => void confirm()} />
    {review ? <BulsaButton secondary title="Keep Editing" disabled={busy} onPress={() => setReview(null)} />
      : <BulsaButton secondary title="Keep Record" disabled={busy} onPress={onClose} />}
  </> : <BulsaButton title="Review Correction" onPress={prepareReview} disabled={busy} />;
  const editing = !deleting && !review;
  // The phone's Back on the review returns to the typed values, like Keep Editing.
  return <CenteredPopup busy={busy} onClose={review ? () => setReview(null) : onClose} stepKey={deleting ? 'delete' : review ? 'review' : 'edit'} plain footer={footer}>
    {editing ? <View style={{ gap: 4, marginTop: -12 }}>
      <BackButton disabled={busy} onPress={onClose} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <IconTile icon={Icons.savings} size={48} />
        <Text accessibilityRole="header" style={[ui.heading, { flex: 1, minWidth: 0, fontSize: 22, lineHeight: 30 }]}>{week ? `Edit ${week}` : 'Edit Savings Record'}</Text>
      </View>
    </View> : <Text accessibilityRole="header" style={ui.title}>{deleting ? 'Delete This Savings Record?' : 'Review Savings Correction'}</Text>}
    {deleting ? <>{details(original)}<Text style={ui.body}>{week ? `${week} opens again on your card, so you can punch it again.` : 'Only this record is removed.'} This cannot be undone.</Text></> : review ? <>
      {!!week && <Text style={ui.body}>{week} stays punched.</Text>}
      <Text style={ui.caption}>Before</Text>{details(original)}
      <Text style={ui.caption}>After</Text>{details(review)}
    </> : <>
      <AmountCard label="Amount saved" emphasis value={amount} onChangeText={value => { setAmount(value); clearMessages(); }} editable={!busy} />
      {dateLocked ? <Text style={ui.body}>{date}</Text> : <DateChip label="Date" value={date} disabled={busy} onChange={value => { setDate(value); clearMessages(); }} />}
      <Field label="Note (Optional)" value={note} onChangeText={setNote} multiline editable={!busy} />
    </>}
    {!!validation && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation}</Text>}
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </CenteredPopup>;
}
