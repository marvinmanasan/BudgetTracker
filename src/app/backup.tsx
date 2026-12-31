import { useCallback, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { BackHandler, Platform, Text, View, type ScrollView } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Field, useUI } from '../components/bulsa-form';
import { BulsaButton } from '../components/bulsa-button';
import { BulsaScreen } from '../components/bulsa-screen';
import { BulsaSymbol } from '../components/bulsa-symbol';
import { ChangeAmounts, friendlyDate, IconTile, Icons, type SymbolName } from '../components/bulsa-ui';
import { CenteredPopup } from '../components/centered-popup';
import { Divider } from '../components/flow-parts';
import { ScreenTop } from '../components/screen-top';
import { useBulsaTheme } from '../hooks/use-bulsa-theme';
import { useSafeRouter } from '../hooks/use-safe-router';
import { useTransactionUndo } from '../hooks/use-transaction-undo';
import { refreshAllSharedData } from '../hooks/shared-store';
import { snoozeDate } from '../lib/backup-reminder';
import { displayDate } from '../lib/display-date';
import { localDate } from '../lib/validation';
import { backupCounts, type FinancialBackup } from '../lib/backup';
import { ledgerToCsv } from '../lib/csv';
import { pickFinancialBackup, saveFinancialBackup, saveSpreadsheet, savesToFolder, shareFinancialBackup } from '../services/backup-files';
import { whenRecordsShown } from '../services/app-lock';
import { deleteOldSafetyCopies, findRestoreSafetyCopy, KEPT_SAFETY_COPIES, readRestoreSafetyCopy, saveRestoreSafetyCopy } from '../services/restore-safety';
import { getLedger } from '../storage/wallets';
import { createFinancialBackup, financialSignature, restoreFinancialBackup } from '../storage/backup';

const labels = { spending_limits: 'Spending Limits', budget_periods: 'Custom Spending Plans', wallets: 'Wallets', transactions: 'Income and Expenses', balance_changes: 'Starting Balances and Adjustments', transfers: 'Transfers', monthly_limits: 'Monthly Limits', category_allocations: 'Category Allocations', savings_goals: 'Savings Goals', savings_contributions: 'Savings Records', custom_choices: 'Custom Categories and Income Sources', quick_adds: 'Quick Add Buttons', no_spend_days: 'No-Spend Days', earned_patches: 'Patches', payday: 'Payday Schedule', bills: 'Bills', bill_months: 'Bill Months', low_amounts: 'Low Wallet Amounts', day_amounts: 'Daily Amounts' };
type Preview = { incoming: FinancialBackup; current: FinancialBackup; signature: string };
// Icons for the Backup and Restore drafts (2026-12 redesign). Local because only this screen uses them.
const sym = (ios: string, android: string): SymbolName => ({ ios, android, web: android });
const BackupIcons = {
  shield: sym('checkmark.shield', 'verified_user'),
  lock: sym('lock', 'lock'),
  share: sym('square.and.arrow.up', 'share'),
  restore: sym('square.and.arrow.up.on.square', 'upload'),
  download: sym('square.and.arrow.down', 'download'),
  folder: sym('folder', 'folder'),
  table: sym('tablecells', 'table_view'),
};

export default function BackupScreen() {
  const router = useSafeRouter();
  const ui = useUI();
  const { colors: C, preferences: { lastBackupDate }, save: savePreferences } = useBulsaTheme();
  const undo = useTransactionUndo();
  const lock = useRef(false);
  // Results and errors sit at the end of the screen, so it scrolls to a new one.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const showResult = () => scroll.current?.scrollToEnd({ animated: true });
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [confirmation, setConfirmation] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [safetyCopy, setSafetyCopy] = useState<{ uri: string; createdAt: string } | null>(null);
  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => lock.current);
    let active = true;
    if (Platform.OS !== 'web') void findRestoreSafetyCopy().then(copy => { if (active) setSafetyCopy(copy); }).catch(() => { if (active) setError('Could not read the previous-records safety copy.'); });
    return () => { active = false; subscription.remove(); };
  }, []));

  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setMessage(''); setError('');
    try { await work(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not complete this backup action.'); }
    finally { lock.current = false; setBusy(false); }
  }
  const cancelRestore = () => { setPreview(null); setConfirmation(''); };
  const pendingUndo = !!undo.record || undo.busy;
  // Icon + text line used for the card's notes and the review popup's warnings.
  const note = (icon: SymbolName, text: string, strong = false, tone?: string) => <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12 }}>
    <BulsaSymbol name={icon} size={18} tintColor={tone ?? C.accent} accessible={false} style={{ marginTop: 2 }} />
    <Text style={[strong ? ui.body : ui.caption, { flex: 1, minWidth: 0 }, strong && { fontSize: 16, lineHeight: 24 }]}>{text}</Text>
  </View>;
  const cardHeader = (icon: SymbolName, title: string, caption?: ReactNode) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
    <IconTile icon={icon} />
    <View style={{ flex: 1, minWidth: 0 }}>
      <Text accessibilityRole="header" style={[ui.body, { fontWeight: '600' }]}>{title}</Text>
      {caption}
    </View>
  </View>;
  const divider = <Divider />;
  const errorText = !!error && <Text accessibilityLiveRegion="polite" style={ui.error}>{error}</Text>;

  return <BulsaScreen scrollRef={scroll} header={<ScreenTop title="Backup and Restore" disabled={busy} />}>
    <Text style={ui.caption}>Save a financial backup before changing phones or clearing app data.</Text>
    <View style={[ui.card, { gap: 14 }]}>
      {cardHeader(lastBackupDate ? { ...Icons.select, hue: 'green' } : { ...Icons.low, hue: 'orange' }, 'Last backup', <Text style={ui.caption}>{lastBackupDate ? friendlyDate(displayDate(lastBackupDate)) : 'None saved yet'}</Text>)}
      <View style={{ gap: 10 }}>
        {Platform.OS === 'android' && <BulsaButton title="Save Backup to Device" icon={BackupIcons.download} disabled={busy} onPress={() => void run(async () => {
          if (await saveFinancialBackup(await createFinancialBackup())) {
            void savePreferences({ lastBackupDate: localDate() });
            setMessage('Backup saved to the file you chose.');
          }
        })} />}
        <BulsaButton secondary title="Share Backup" icon={BackupIcons.share} disabled={busy || Platform.OS === 'web'} onPress={() => void run(async () => {
          await shareFinancialBackup(await createFinancialBackup());
          // Android does not say if the share was finished, so this only delays the reminder.
          void savePreferences({ backupReminderAfter: snoozeDate(localDate()) });
          setMessage('Share sheet closed. Check your chosen destination to confirm the backup was saved.');
        })} />
      </View>
      {Platform.OS === 'android' && savesToFolder && note(BackupIcons.folder, 'Choose or create a folder inside Downloads, then tap Use This Folder.')}
    </View>
    <View style={[ui.card, { gap: 14 }]}>
      {cardHeader(BackupIcons.shield, 'Financial Records Only')}
      <Text style={ui.body}>Includes all wallets, income, expenses, starting balances, adjustments, transfers, monthly limits, custom spending plans, category allocations, savings goals and deadlines, savings records, custom expense categories and income source lists. Also your bills, low wallet amounts, quick add buttons, no-spend days, patches and payday schedule.</Text>
      {divider}
      {note(Icons.hide, 'Display name, appearance and introduction status are not included. Your display settings stay as they are.')}
      {note(BackupIcons.lock, 'The JSON file is readable and unencrypted. Save it somewhere private. Bulsa does not upload it; the destination you choose may use cloud storage. Keep a copy outside Bulsa.')}
      {note(BackupIcons.share, 'Sharing uses a temporary copy. Backups support up to 10 MB and 50,000 financial rows.')}
    </View>
    <View style={{ gap: 10 }}>
      <Text accessibilityRole="header" style={ui.heading}>Restore</Text>
      <View style={[ui.card, { gap: 14 }]}>
        <Text style={ui.caption}>This replaces all financial records on this phone. Bulsa saves a safety copy first.</Text>
        {pendingUndo && <>
          <Text style={ui.body}>Finish or dismiss the pending Undo before restoring a backup.</Text>
          <BulsaButton secondary title="Dismiss Undo" disabled={busy || undo.busy} onPress={undo.dismiss} />
        </>}
        <BulsaButton secondary title="Choose Backup to Restore" disabled={busy || pendingUndo || Platform.OS === 'web'} onPress={() => void run(async () => {
          setPreview(null); setConfirmation('');
          const incoming = await pickFinancialBackup();
          if (!incoming) return;
          const current = await createFinancialBackup();
          // The file picker leaves Bulsa, so App Lock may be up: the review must not open over it.
          await whenRecordsShown();
          setPreview({ incoming, current, signature: financialSignature(current) });
        })} />
      </View>
    </View>
    {Platform.OS === 'android' && <View style={{ gap: 10 }}>
      <Text accessibilityRole="header" style={ui.heading}>Spreadsheet</Text>
      <View style={[ui.card, { gap: 14 }]}>
        <Text style={ui.caption}>Saves your records as a CSV file for Excel or Google Sheets. It is readable by anyone who has it, and Bulsa cannot restore from it.</Text>
        <BulsaButton secondary title="Export to Spreadsheet" icon={BackupIcons.table} disabled={busy} onPress={() => void run(async () => {
          if (await saveSpreadsheet(ledgerToCsv(await getLedger()))) setMessage('Spreadsheet saved to the file you chose.');
        })} />
      </View>
    </View>}
    {Platform.OS === 'web' && <Text style={ui.caption}>Export and restore are available in the Android app.</Text>}
    {safetyCopy && <View style={[ui.card, { gap: 14 }]}>
      {cardHeader({ ...Icons.history, hue: 'blue' }, 'Recovery Copy', <Text style={ui.caption}>Copy Created · {displayDate(safetyCopy.createdAt.slice(0, 10))} · {safetyCopy.createdAt.slice(11, 19)} UTC</Text>)}
      <Text style={ui.body}>Saved before a restore attempt. Export the selected copy to keep it or restore those records. Bulsa keeps the newest {KEPT_SAFETY_COPIES}.</Text>
      <BulsaButton secondary title="Export Previous Records" disabled={busy} onPress={() => void run(async () => { await shareFinancialBackup(await readRestoreSafetyCopy(safetyCopy.uri)); setMessage('Share sheet closed. Check your chosen destination to confirm the previous records were saved.'); })} />
      {/* Side by side when they fit; each takes the full width on a narrow phone or large text. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        <View style={{ flexGrow: 1, flexBasis: 140, minWidth: 0 }}>
          <BulsaButton secondary title="Older Recovery Copy" disabled={busy} onPress={() => void run(async () => {
            const older = await findRestoreSafetyCopy(safetyCopy.uri);
            if (!older) { setMessage('There are no earlier recovery copies.'); return; }
            setSafetyCopy(older);
            setMessage('An older recovery copy is selected. Export Previous Records exports this copy.');
          })} />
        </View>
        <View style={{ flexGrow: 1, flexBasis: 140, minWidth: 0 }}>
          <BulsaButton secondary title="Newest Recovery Copy" disabled={busy} onPress={() => void run(async () => {
            const latest = await findRestoreSafetyCopy();
            setSafetyCopy(latest);
            setMessage(latest ? 'The newest recovery copy is selected.' : 'There are no recovery copies.');
          })} />
        </View>
      </View>
    </View>}
    {preview && <CenteredPopup plain onClose={cancelRestore} busy={busy} footer={<>
      <BulsaButton destructive title="Replace Financial Records" disabled={busy || pendingUndo || confirmation !== 'RESTORE'} onPress={() => void run(async () => {
        if (confirmation !== 'RESTORE') return;
        const savedCopy = await saveRestoreSafetyCopy(preview.current);
        setSafetyCopy({ uri: savedCopy, createdAt: preview.current.createdAt });
        await restoreFinancialBackup(preview.incoming, preview.signature, () => { const state = undo.snapshot(); return !state.record && !state.busy; });
        // Only after the restore worked, so failed attempts never push out an older copy.
        // The restore is already saved, so a problem here must not look like a failed restore.
        try { await deleteOldSafetyCopies(); } catch { /* Tried again after the next restore. */ }
        // Every record changed: refresh every screen's shared copy.
        await refreshAllSharedData();
        setPreview(null); setConfirmation('');
        setMessage('Financial records restored.');
      })} />
      <BulsaButton secondary title="Cancel Restore" disabled={busy} onPress={cancelRestore} />
    </>}>
      <View style={{ alignItems: 'center', gap: 8 }}>
        <IconTile icon={BackupIcons.restore} size={56} tone="warning" />
        <Text accessibilityRole="header" style={[ui.heading, { textAlign: 'center' }]}>Review Replacement</Text>
        <Text style={[ui.caption, { textAlign: 'center' }]}>Backup Created · {displayDate(preview.incoming.createdAt.slice(0, 10))} · {preview.incoming.createdAt.slice(11, 19)} UTC</Text>
      </View>
      <View style={{ gap: 12 }}>
        {note(Icons.transfer, 'This replaces all current financial records. It does not merge them.', true, C.warning)}
        {note(BackupIcons.shield, 'A safety copy of your current records will be saved on this device before replacement. If that fails, nothing will be replaced.', true)}
        {note(Icons.history, `After a restore, Bulsa keeps the newest ${KEPT_SAFETY_COPIES} safety copies and deletes older ones.`, true)}
        {note(BackupIcons.download, 'Export a separate copy before uninstalling Bulsa.', true)}
      </View>
      <Text style={ui.caption}>Older backups contain no spending limits, custom spending plans, savings deadlines, no-spend days, patches, payday, bills or low wallet amounts, and only the starting quick add buttons. The counts below show the replacement.</Text>
      <View style={{ borderTopWidth: 1, borderColor: C.track }}>
        {backupCounts(preview.incoming).map(({ table, count }) => <View key={table} style={{ minHeight: 48, paddingVertical: 8, justifyContent: 'center', borderBottomWidth: 1, borderColor: C.track }}>
          <Text style={[ui.body, { fontSize: 16, lineHeight: 24, fontWeight: '500' }]}>{labels[table]}</Text>
          <ChangeAmounts fontSize={16} align="start" before={`${preview.current.tables[table].length} current`} after={`${count} from backup`} />
        </View>)}
      </View>
      <Field label="Type RESTORE to Confirm" value={confirmation} onChangeText={setConfirmation} editable={!busy} autoCapitalize="characters" autoCorrect={false} />
      {errorText}
    </CenteredPopup>}
    {!preview && !!error && <View onLayout={showResult}>{errorText}</View>}
    {!!message && <View onLayout={showResult} accessibilityLiveRegion="polite" style={[ui.card, { flexDirection: 'row', alignItems: 'flex-start', gap: 8 }]}>
      <BulsaSymbol name={Icons.check} size={18} tintColor={C.income} accessible={false} style={{ marginTop: 2 }} />
      <Text style={[ui.body, { flex: 1, minWidth: 0, fontSize: 16, lineHeight: 24 }]}>{message}</Text>
    </View>}
    {/* Closes Backup and Settings and shows Overview in the existing tab bar, so Back from Home exits. */}
    {message === 'Financial records restored.' && <BulsaButton title="Return Home" onPress={() => router.goToTab('/')} />}
  </BulsaScreen>;
}
