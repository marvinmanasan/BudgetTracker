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
import { deleteSavingsContribution, updateSavingsContribution, type SavingsContribution } from '../storage/savings';

// Edit: amount, date and note, then a before/after review. Delete: one confirmation.
// Every step uses the plain white popup (Savings-Fix draft). The edit step adds its own Back row
// and an icon + title header; review and delete keep Confirm and the way back in the footer.
export function SavingsCorrectionPopup({ record, mode, onClose, onSaved }: { record: SavingsContribution; mode: 'edit' | 'delete'; onClose: () => void; onSaved: () => void }) {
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
    const saved = await run(() => {
      if (deleting) return deleteSavingsContribution(original);
      if (review) return updateSavingsContribution(review, original);
      return Promise.resolve(false);
    });
    if (saved) onSaved();
  }
  function details(value: SavingsContribution) {
    return <View style={{ gap: 2 }}>
      <Text style={ui.heading}>{formatCentavos(value.amountCentavos)}</Text>
      <Text style={ui.body}>{displayDate(value.date)}</Text>
      <Text style={ui.caption}>{value.note || 'No note'}</Text>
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
        <Text accessibilityRole="header" style={[ui.heading, { flex: 1, minWidth: 0, fontSize: 22, lineHeight: 30 }]}>Edit Savings Record</Text>
      </View>
    </View> : <Text accessibilityRole="header" style={ui.title}>{deleting ? 'Delete This Savings Record?' : 'Review Savings Correction'}</Text>}
    {deleting ? <>{details(original)}<Text style={ui.body}>Only this record is removed. This cannot be undone.</Text></> : review ? <>
      <Text style={ui.caption}>Before</Text>{details(original)}
      <Text style={ui.caption}>After</Text>{details(review)}
    </> : <>
      <AmountCard label="Amount saved" emphasis value={amount} onChangeText={value => { setAmount(value); clearMessages(); }} editable={!busy} />
      <DateChip label="Date" value={date} disabled={busy} onChange={value => { setDate(value); clearMessages(); }} />
      <Field label="Note (Optional)" value={note} onChangeText={setNote} multiline editable={!busy} />
    </>}
    {!!validation && <Text accessibilityLiveRegion="polite" style={ui.error}>{validation}</Text>}
    {!!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>}
  </CenteredPopup>;
}
