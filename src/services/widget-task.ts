import { AppRegistry } from 'react-native';
import { ledgerResource } from '../hooks/ledger-store';
import { refreshAllSharedData } from '../hooks/shared-store';
import { newRecordId } from '../lib/form-money';
import { sharedBalances } from '../lib/ledger';
import { quickAddMessage, quickAddTap } from '../lib/quick-adds';
import { localDate } from '../lib/validation';
import { getChoices } from '../storage/choices';
import { getPreferences } from '../storage/preferences';
import { getQuickAdds } from '../storage/quick-adds';
import { deleteTransactionWithLedger, saveTransaction } from '../storage/transactions';
import { getLedger } from '../storage/wallets';
import type { Transaction } from '../types/transaction';
import { showWidgetMessage } from './widget';

const DOUBLE_TAP_MS = 1500;
let last = { value: '', at: 0 };

/** One tap on the home screen widget, without a screen. It decides and saves like a tap in Bulsa. */
export async function runWidgetTap({ action, value }: { action: string; value: string }, now = Date.now()): Promise<void> {
  if (value === last.value && now - last.at >= 0 && now - last.at < DOUBLE_TAP_MS) return;
  last = { value, at: now };
  try {
    if (action === 'undo') {
      const record = JSON.parse(value) as Transaction;
      await deleteTransactionWithLedger(record.id, 'bulsa.db', record);
      await showWidgetMessage(`${record.note ?? record.category} was taken back.`);
    } else if (action === 'add') await add(value);
    // Bulsa may be open behind the home screen: show the new records there too.
    if (ledgerResource.get().data) await refreshAllSharedData();
  } catch (cause) {
    last.at = 0;
    await showWidgetMessage(action === 'undo' ? 'Could not undo. You can delete it in Activity.' : `Not saved. ${cause instanceof Error ? cause.message : 'Open Bulsa and try again.'}`);
  }
}

async function add(id: string) {
  const preferences = await getPreferences(), chip = (await getQuickAdds()).find(item => item.id === id);
  // The widget may be older than the settings.
  if (preferences.appLock || !chip) return showWidgetMessage('Open Bulsa first.');
  const [ledger, choices] = await Promise.all([getLedger(), getChoices('expense')]);
  const step = quickAddTap({ chip, recordId: newRecordId('quick'), today: localDate(), wallets: sharedBalances(ledger).wallets, lastExpenseWalletId: preferences.lastExpenseWalletId, choices });
  if (step.kind !== 'save') return showWidgetMessage(step.kind === 'open-form' && step.reason === 'not-enough' ? `Not enough money for ${chip.name}. Nothing was saved.` : `Open Bulsa to finish ${chip.name}.`);
  await saveTransaction(step.record);
  await showWidgetMessage(quickAddMessage({ record: step.record, name: chip.name, walletName: step.walletName, passed: [] }), JSON.stringify(step.record));
}

AppRegistry.registerHeadlessTask('BulsaWidget', () => runWidgetTap);
